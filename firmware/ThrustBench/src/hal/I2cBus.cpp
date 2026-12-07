#include "I2cBus.h"

#include <Wire.h>

namespace tb {
namespace i2c {

namespace {
bool g_began = false;
}

void begin(uint32_t hz) {
  if (!g_began) {
    Wire.begin();
    g_began = true;
  }
  Wire.setClock(hz);
  // Bounds a stuck-slave (clock stretching forever) to about one millisecond
  // instead of hanging the main loop; the bus is reset on timeout so the
  // next transaction gets a clean start. Requires Arduino Wire >= 1.8.3.
  Wire.setWireTimeout(1000, true);
}

bool readRegister(uint8_t addr, uint8_t reg, uint8_t* out, uint8_t len) {
  if (len == 0 || len > 8) {
    return false;
  }
  Wire.beginTransmission(addr);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) {
    return false;  // NACK (address or register) or bus timeout
  }
  if (Wire.requestFrom(addr, len) != len) {
    return false;
  }
  for (uint8_t i = 0; i < len; ++i) {
    out[i] = static_cast<uint8_t>(Wire.read());
  }
  return true;
}

bool writeRegister(uint8_t addr, uint8_t reg, const uint8_t* value, uint8_t len) {
  if (len > 4) {
    return false;
  }
  Wire.beginTransmission(addr);
  Wire.write(reg);
  Wire.write(value, len);
  return Wire.endTransmission(true) == 0;
}

bool probe(uint8_t addr) {
  Wire.beginTransmission(addr);
  return Wire.endTransmission(true) == 0;
}

}  // namespace i2c
}  // namespace tb
