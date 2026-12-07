# Voltage and current from the PM03D power module

- Firmware: `hal/I2cBus` (bounded register read/write/probe over `Wire`, with a
  short bus timeout) and `sensors/PowerMonitorSensor`. `PowerMonitor` scans
  0x40 to 0x4F (or a fixed `PmI2cAddr`), identifies an INA226 or INA228 by
  manufacturer/device id, then alternates bus-voltage and shunt-voltage reads
  at about 50 Hz each, one bounded I2C transaction per main loop pass. Two
  new calibrated channels, voltage (id 3) and current (id 4), stream raw
  counts the same way the load cells do.
- `PmShuntMicroOhm` defaults to 500 (the Holybro digital power module's
  value, derived from its documented 164 A max current sensing against the
  INA226's fixed +-81.92 mV shunt range; confirm against a clamp meter).
  Nominal scale assumes INA226 LSBs; an INA228 board still identifies itself
  and streams raw counts correctly, but needs a real calibration sooner since
  its LSBs differ.
- `app/crates/tb-core`: mirrors the two channels, the new global fields
  (`PmI2cAddr`, `PmShuntMicroOhm`), and `pm_present`/`last_voltage_mv`/
  `last_current_ma` in `DeviceStatus`.
- Protocol bumped to version 2 (Status grew incompatibly): see
  `log_protocol-v2_20261206-1400.md`.
