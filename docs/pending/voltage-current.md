# Voltage and current (Holybro PM03D over I2C)

**Goal.** Battery voltage and current for electrical power, g/W, motor and ESC efficiency, battery sag, and the
firmware over-current trip. Target version: 1.3. The analog plan (divider on A0, hall sensor on A1) is dropped.

**Hardware.** PM03D in the power path (battery → disconnect → fuse → PM03D pads → ESC). Its CLIK-Mate cable goes to
J7: SCL (pin 3), SDA (pin 4), GND (pins 5, 6). Pins 1 and 2 (5.2 V) stay unconnected. Bus shared with the MPU6050
(0x68/0x69). Up to 6S.

**Chip.** Holybro's 6S digital power modules use a TI INA226; high-voltage versions use an INA228. Do not assume:

- Scan 0x40 to 0x4F at start-up and on every arming attempt while not found (parameter `PmI2cAddr`, 0 = auto).
- Identify by register: INA226 manufacturer id (0xFE) = 0x5449 and die id (0xFF) = 0x2260; INA228 manufacturer id
  (0x3E) = 0x5449 and device id (0x3F) upper 12 bits = 0x228. Report the chip in the Info/Channel descriptor name.
- Shunt value: parameter `PmShuntMicroOhm`. Start from the value PX4 and ArduPilot use for Holybro digital modules
  and confirm it against their drivers before relying on it; calibration against a clamp meter overrides it anyway.

**Firmware.** `sensors/PowerMonitorSensor.{h,cpp}` implementing `Sensor`:

- Two channels: voltage (sensor code 0x20) and current (0x21). Stream raw register counts (bus voltage, shunt
  voltage) at 50 to 100 Hz; the PC applies offset and scale like the load cells, so the existing parameter and
  calibration paths work. Nominal scales from the register LSBs and the shunt.
- Never block: one register read per `poll()` call, a short timeout on the bus, and recovery (bus reset) after a
  stuck SDA. If the chip stops answering, stop emitting samples, flag `pm_present = false` in Status and keep
  scanning; while armed this feeds the "power module lost" trip (`safety-cutoffs-buzzer.md`).
- Configure averaging and conversion time on the chip for about 1 ms per sample.

**PC.**

- Catalogue entries for voltage (V) and current (A) already exist in `defaults.json`; check units and names.
- Derived values in the throttle curve, comparison and export: electrical power `P_e = V·I`, g/W, motor and ESC
  efficiency `Q·ω / (V·I)` when RPM exists.
- Safety limits in Settings: `max_current_a` and `min_voltage_v` (PC layer), shown in the arm dialog.

**Acceptance.** Within 1 % of a bench multimeter (voltage, three points) and of a clamp meter (current, mid and high
range). Unplugging the battery while disarmed does not raise alarms; while armed it triggers "power module lost".
