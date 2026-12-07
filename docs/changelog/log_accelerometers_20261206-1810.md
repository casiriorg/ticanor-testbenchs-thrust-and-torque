# MPU6050 accelerometers

- Firmware: `sensors/Mpu6050Sensor`. `Mpu6050Unit` owns one chip (0x68 on J5,
  0x69 on J6), configured once (wake, +-8 g range, a modest DLPF) and then
  read in a single 6-byte burst per unit, rate-limited to about 1 kHz;
  `Mpu6050AxisChannel` adapts one axis to a channel, three per unit (ids 7
  to 12). New global fields `Accel1Enabled`/`Accel2Enabled` (22, 23; unit 1
  on by default, unit 2 off) gate whether a unit is probed and polled at
  all.
- Deviation from `docs/pending/mpu6050-vibration.md` (now implemented and
  removed): it specified draining the chip's FIFO to guarantee a fixed
  1 kHz rate. This polls the output registers directly once per main loop
  pass instead, which is far simpler and safer to get right without
  hardware-in-the-loop testing; the achieved rate follows the loop rather
  than being pinned exactly. The core's spectrum analysis already resamples
  before an FFT (uneven timestamps are expected), so this does not break
  anything downstream, but it should be revisited with real timing
  measurements per `docs/pending/hardware-validation.md`.
- A missing or disabled unit is not omitted from `GetChannel` (every sensor
  in this firmware is enumerated at compile time); its channels simply stay
  unavailable, the same way the PM03D's absence is signalled instead of
  hiding its channels.
- `firmware/host_sim` simulates both chip addresses (gravity on Z plus a
  touch of throttle-linked vibration). Found a real bug while wiring this
  in: the first probe of a unit was delayed by up to 2 s because "never
  attempted" and "attempted at time 0" shared the same sentinel value, and
  a second one where polling both units on every loop pass with no rate
  limit flooded the simulated link enough to make unrelated commands in
  `firmware_sim` time out.
