// Minimal stand-in for the Arduino Wire (I2C) library, enough of its API to
// build firmware/ThrustBench/src/hal/I2cBus.cpp on a PC. Real register
// reads/writes are dispatched to a simulated bus in HostBoard.cpp so the
// firmware's scanning, identification and safety logic can be exercised by
// firmware_sim without real hardware.
#pragma once

#include <stddef.h>
#include <stdint.h>

class TwoWire {
 public:
  void begin() {}
  void setClock(uint32_t) {}
  void setWireTimeout(uint32_t, bool) {}

  void beginTransmission(uint8_t address) {
    address_ = address;
    txLen_ = 0;
  }

  size_t write(uint8_t b) {
    if (txLen_ < sizeof(txBuf_)) {
      txBuf_[txLen_++] = b;
    }
    return 1;
  }

  size_t write(const uint8_t* data, size_t len) {
    for (size_t i = 0; i < len; ++i) {
      write(data[i]);
    }
    return len;
  }

  // Returns 0 on success, non-zero (NACK-equivalent) otherwise, like the
  // real library.
  uint8_t endTransmission(bool stopBit = true);

  uint8_t requestFrom(uint8_t address, uint8_t len, bool stopBit = true);

  int available() const { return static_cast<int>(rxLen_ - rxPos_); }

  int read() { return rxPos_ < rxLen_ ? rxBuf_[rxPos_++] : -1; }

 private:
  uint8_t address_ = 0;
  uint8_t txBuf_[8] = {0};
  uint8_t txLen_ = 0;
  uint8_t rxBuf_[8] = {0};
  uint8_t rxLen_ = 0;
  uint8_t rxPos_ = 0;
  uint8_t pendingReg_ = 0;
};

extern TwoWire Wire;
