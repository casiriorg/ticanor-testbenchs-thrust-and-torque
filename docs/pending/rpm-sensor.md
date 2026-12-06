# RPM sensor

**Goal.** Shaft speed, for thrust and torque coefficients and for order analysis.

**Hardware.** Reflective infrared module (TCRT5000 or similar) on J9, aimed at a reflective mark on the motor bell:
digital output to D2 (INT0), analog output to A3. Shield it from ambient light. Connected in the reference build.
Target version: 1.3.

**Firmware.** `sensors/RpmSensor`: an interrupt stores the timestamp of each pulse; `poll()` reports the period of
the last revolution (or the mean over 50 ms) as RPM × 10. Parameters: pulses per revolution, minimum valid period
(debounce). Sensor code 0x30. Optionally report the analog level of A3 as a diagnostic channel at a low rate (sensor
code 0x31, "IR signal"), shown in Device to help set the module's threshold; it is not recorded by default.

**PC.** Show RPM; add columns to the throttle curve: RPM, Ct and Cq (needs air density from temperature and altitude
in the test set-up), mechanical power = torque × angular speed.

**Acceptance.** Reading matches a handheld tachometer within 1 % from 1000 to 10000 RPM.
