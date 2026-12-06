# MPU6050 accelerometers

**Goal.** Measure vibration at the motor mount and at the frame to compare propeller balance and detect resonances.
The load cells cannot do this: 80 SPS limits them to 40 Hz and rotors spin at 60-130 Hz.

**State.** One GY-521 (MPU6050) is mounted on the motor adapter (D), behind the motor, and connected to J5 (A4/A5).
Target version: 1.3. The bus is shared with the PM03D power module (INA22x at 0x40 to 0x4F), so the driver must
share the I2C code and never hold the bus for long.

**Hardware.** Up to two MPU6050 on I2C (A4/A5): motor unit on J5 at 0x68, optional frame unit on J6 at 0x69 (AD0
high), 400 kHz (100 kHz if the PM03D lead is long), bolted rigidly.

**Firmware.**
- `sensors/Mpu6050Sensor.{h,cpp}` implementing `Sensor`; three channels per unit (codes 0x10-0x12).
- Use the chip's FIFO at 1 kHz and read it in bursts from `poll()`; never block on I2C. The `Wire` library is
  blocking, so either use short burst reads (<1 ms) or a non-blocking TWI driver shared with the power monitor.
- A missing unit (not answering at start-up) is simply not reported as a channel; a unit that stops answering is
  flagged in Status, without affecting the load cells.
- Send several samples per Data frame (the frame format already allows `n` samples) to cut overhead.
- Budget: 2 units × 3 axes × 1 kHz ≈ 20 kB/s at 500 kBd capacity of 50 kB/s. Measure `loop_max_us` and `tx_dropped`.
  If the Nano cannot keep up, drop to one unit or 500 Hz, or move to an RP2040/ESP32 (the protocol is unchanged).
- Parameters: range (±2/4/8/16 g), DLPF setting, enable per unit.

**PC.** Sensor catalogue entries exist. Add: spectrum up to 500 Hz, amplitude at 1× and 2× RPM (needs rpm-sensor),
comparison of 1× amplitude between recordings normalised by RPM².

**Acceptance.** A known imbalance (tape on one blade) raises the 1× peak measurably and repeatably.
