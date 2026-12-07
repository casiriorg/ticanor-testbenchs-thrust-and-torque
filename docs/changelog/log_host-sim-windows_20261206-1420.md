# firmware/host_sim builds and runs natively on Windows

`firmware_sim.rs` needs a C++ toolchain, which this project never had on a
bare Windows/MinGW setup (only on Linux, macOS or WSL): `host_sim` used
`M_PI` (not defined by MinGW) and POSIX `fcntl()`/`O_NONBLOCK` for a
non-blocking stdin read, neither available there. Fixed with a local `kPi`
constant and a `PeekNamedPipe`-based non-blocking read under `_WIN32`, and
set stdin/stdout to binary mode (the CRT's default text mode corrupts this
binary protocol's 0x0A bytes into 0x0D 0x0A). Also added a minimal `Wire.h`
stub, in the same spirit as the existing `Arduino.h`/`EEPROM.h` ones, so the
real I2C-based sensor drivers build and run in the simulator.
