#include "PowerMonitorSensor.h"

#include <Arduino.h>
#include <stdio.h>
#include <string.h>

#include "../config/Defaults.h"
#include "../hal/I2cBus.h"

namespace tb {
namespace {

constexpr uint8_t kIna226Mfr = 0xFE;
constexpr uint8_t kIna226Die = 0xFF;
constexpr uint8_t kIna226BusV = 0x02;
constexpr uint8_t kIna226ShuntV = 0x01;
constexpr uint16_t kIna226MfrId = 0x5449;

constexpr uint8_t kIna228Mfr = 0x3E;
constexpr uint8_t kIna228Dev = 0x3F;
constexpr uint8_t kIna228Config = 0x00;
constexpr uint8_t kIna228BusV = 0x05;
constexpr uint8_t kIna228ShuntV = 0x04;
constexpr uint16_t kIna228MfrId = 0x5449;
constexpr uint16_t kIna228AdcRangeBit = 0x0010;  // CONFIG bit 4 (TI SLYS021A)

// TI datasheet LSBs, used to turn the INA226-shaped compiled defaults into the
// right nominal scale when an INA228 is identified instead (see
// PowerMonitor::applyNominalScale). Current counts/A = R_shunt(ohm) / LSB(V).
constexpr float kIna228VoltageCountsPerVolt = 5120.0f;      // 1 / 195.3125 uV (SLYS021A)
constexpr float kIna228ShuntLsbVoltsRange0 = 312.5e-9f;     // ADCRANGE=0, +-163.84 mV
constexpr float kIna228ShuntLsbVoltsRange1 = 78.125e-9f;    // ADCRANGE=1, +-40.96 mV

uint16_t be16(const uint8_t* b) { return static_cast<uint16_t>((b[0] << 8) | b[1]); }

int32_t be24Signed(const uint8_t* b) {
  int32_t v = (static_cast<int32_t>(b[0]) << 16) | (static_cast<int32_t>(b[1]) << 8) | b[2];
  if (v & 0x800000L) {
    v -= 0x1000000L;  // sign-extend 24 bits
  }
  return v;
}

}  // namespace

void PowerMonitor::begin() { i2c::begin(100000); }

void PowerMonitor::applyConfig(const GlobalConfig& config) {
  config_ = &config;
  if (state_ != State::Ready) {
    startScan();
  }
}

void PowerMonitor::rescanIfMissing() {
  if (state_ != State::Ready) {
    startScan();
  }
}

void PowerMonitor::startScan() {
  const uint8_t fixed = config_ != nullptr ? config_->pmI2cAddr : 0;
  scanAddr_ = fixed != 0 ? fixed : 0x40;
  chip_ = PmChip::Unknown;
  state_ = State::ProbeAddress;
}

void PowerMonitor::nextAddress() {
  const uint8_t fixed = config_ != nullptr ? config_->pmI2cAddr : 0;
  if (fixed != 0 || scanAddr_ >= 0x4F) {
    state_ = State::NotFound;
    return;
  }
  ++scanAddr_;
  state_ = State::ProbeAddress;
}

void PowerMonitor::poll(uint32_t nowMs) {
  uint8_t buf[3];
  switch (state_) {
    case State::ProbeAddress:
      if (i2c::probe(scanAddr_)) {
        foundAddr_ = scanAddr_;
        // Probe the INA228 first: its id registers (0x3E/0x3F) are
        // unambiguous, since the INA226's register map stops at 0x07.
        // The INA226's own id registers (0xFE/0xFF) are undefined on an
        // INA228 and can alias a false match, so that order must not
        // be swapped.
        state_ = State::IdentifyIna228Mfr;
      } else {
        nextAddress();
      }
      return;

    case State::IdentifyIna228Mfr:
      if (i2c::readRegister(foundAddr_, kIna228Mfr, buf, 2) && be16(buf) == kIna228MfrId) {
        state_ = State::IdentifyIna228Die;
      } else {
        state_ = State::IdentifyIna226Mfr;
      }
      return;

    case State::IdentifyIna228Die:
      // Device id upper 12 bits must read 0x228: unlike the INA226 die id
      // below, this one is load-bearing (it is what tells an INA228 apart
      // from a manufacturer-id-only false match), so a mismatch here falls
      // back to the INA226 identification instead of accepting the chip.
      if (i2c::readRegister(foundAddr_, kIna228Dev, buf, 2) && (be16(buf) >> 4) == 0x228) {
        state_ = State::ReadIna228Config;
      } else {
        state_ = State::IdentifyIna226Mfr;
      }
      return;

    case State::ReadIna228Config:
      // ADCRANGE (CONFIG bit 4) picks the shunt-voltage LSB; read once so
      // applyNominalScale() can derive the right counts/A for this chip.
      ina228AdcRange1_ = i2c::readRegister(foundAddr_, kIna228Config, buf, 2) && (be16(buf) & kIna228AdcRangeBit) != 0;
      chip_ = PmChip::Ina228;
      state_ = State::Ready;
      lastReadMs_ = nowMs;
      readVoltageNext_ = true;
      return;

    case State::IdentifyIna226Mfr:
      if (i2c::readRegister(foundAddr_, kIna226Mfr, buf, 2) && be16(buf) == kIna226MfrId) {
        state_ = State::IdentifyIna226Die;
      } else {
        nextAddress();  // not a recognised PM03D chip at this address
      }
      return;

    case State::IdentifyIna226Die:
      // Die id upper 12 bits must read 0x226; some second-sourced parts
      // report a different revision in the low nibble, so only that nibble
      // is ignored.
      if (i2c::readRegister(foundAddr_, kIna226Die, buf, 2) && (be16(buf) >> 4) == 0x226) {
        chip_ = PmChip::Ina226;
        state_ = State::Ready;
        lastReadMs_ = nowMs;
        readVoltageNext_ = true;
      } else {
        nextAddress();
      }
      return;

    case State::Ready: {
      if (nowMs - lastReadMs_ < 10) {
        return;  // alternating reads land near 50 Hz per channel
      }
      lastReadMs_ = nowMs;
      const bool ina228 = chip_ == PmChip::Ina228;
      bool ok;
      if (readVoltageNext_) {
        ok = ina228 ? i2c::readRegister(foundAddr_, kIna228BusV, buf, 3)
                    : i2c::readRegister(foundAddr_, kIna226BusV, buf, 2);
        if (ok) {
          voltageRaw_ = ina228 ? (be24Signed(buf) >> 4) : static_cast<int16_t>(be16(buf));
          voltageReady_ = true;
        }
      } else {
        ok = ina228 ? i2c::readRegister(foundAddr_, kIna228ShuntV, buf, 3)
                    : i2c::readRegister(foundAddr_, kIna226ShuntV, buf, 2);
        if (ok) {
          currentRaw_ = ina228 ? (be24Signed(buf) >> 4) : static_cast<int16_t>(be16(buf));
          currentReady_ = true;
        }
      }
      if (!ok) {
        state_ = State::NotFound;  // the module stopped answering
        return;
      }
      readVoltageNext_ = !readVoltageNext_;
      return;
    }

    case State::NotFound:
      return;
  }
}

void PowerMonitor::applyNominalScale(ChannelConfig& voltageCfg, ChannelConfig& currentCfg) const {
  if (chip_ != PmChip::Ina228) {
    return;
  }
  if (voltageCfg.calTime == 0) {
    voltageCfg.scale = kIna228VoltageCountsPerVolt;
  }
  if (currentCfg.calTime == 0) {
    const float shuntOhm = static_cast<float>(config_ != nullptr ? config_->pmShuntMicroOhm : defaults::kPmShuntMicroOhm) * 1e-6f;
    currentCfg.scale = shuntOhm / (ina228AdcRange1_ ? kIna228ShuntLsbVoltsRange1 : kIna228ShuntLsbVoltsRange0);
  }
}

bool PowerMonitorChannel::poll(Sample& out) {
  const bool ready = isCurrent_ ? monitor_.takeCurrentReady() : monitor_.takeVoltageReady();
  if (!ready || !config_.enabled) {
    return false;
  }
  out.timeUs = micros();
  out.channel = id_;
  out.value = isCurrent_ ? monitor_.currentRaw() : monitor_.voltageRaw();
  return true;
}

void PowerMonitorChannel::describe(ChannelInfo& info) const {
  info.id = id_;
  info.sensorType = static_cast<uint8_t>(isCurrent_ ? proto::SensorType::Current : proto::SensorType::Voltage);
  info.unit = static_cast<uint8_t>(isCurrent_ ? proto::Unit::Ampere : proto::Unit::Volt);
  info.flags = static_cast<uint8_t>((config_.enabled ? proto::kChanEnabled : 0) |
                                    (config_.invert ? proto::kChanInvert : 0) |
                                    (config_.calTime != 0 ? proto::kChanCalibrated : 0));
  info.rateHz = 50;
  info.gain = 0;
  info.offset = config_.offset;
  info.scale = config_.scale;
  info.calTime = config_.calTime;

  char name[proto::kChannelNameLen + 1];
  switch (monitor_.chip()) {
    case PmChip::Ina226: snprintf(name, sizeof(name), "%s-226", isCurrent_ ? "I" : "V"); break;
    case PmChip::Ina228: snprintf(name, sizeof(name), "%s-228", isCurrent_ ? "I" : "V"); break;
    default:
      strncpy(name, isCurrent_ ? "current" : "voltage", sizeof(name) - 1);
      name[sizeof(name) - 1] = '\0';
  }
  setChannelName(info, name);
}

}  // namespace tb
