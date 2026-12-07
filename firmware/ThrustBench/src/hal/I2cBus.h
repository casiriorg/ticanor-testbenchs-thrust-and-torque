// Thin, bounded wrapper around the shared I2C bus (A4/A5), used by every
// device on it (PM03D power module, MPU6050 accelerometers). Keeps each
// transaction short and recovers from a stuck bus instead of hanging the
// main loop: a locked-up slave must never stop the sensors or the actuator
// watchdog from running.
#pragma once

#include <stdint.h>

namespace tb {
namespace i2c {

// Starts the bus at `hz` (100000 or 400000) with a short per-transaction
// timeout. Safe to call more than once (e.g. once per device driver).
void begin(uint32_t hz);

// Reads `len` bytes (at most 8) from `reg` on device `addr` into `out`.
// Returns false on a NACK, a bus timeout or a bad address/length; `out` is
// left untouched on failure. One call is one bounded transaction: it never
// retries and never blocks longer than the configured bus timeout.
bool readRegister(uint8_t addr, uint8_t reg, uint8_t* out, uint8_t len);

// Writes `len` bytes (at most 4) to `reg` on device `addr`. Returns false on
// a NACK or a bus timeout.
bool writeRegister(uint8_t addr, uint8_t reg, const uint8_t* value, uint8_t len);

// True if something on the bus acknowledges its address (no register access).
bool probe(uint8_t addr);

}  // namespace i2c
}  // namespace tb
