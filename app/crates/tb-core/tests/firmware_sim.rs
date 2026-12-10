//! Runs the desktop core against the REAL firmware code, built for the PC by
//! `firmware/host_sim/build.sh`. This is the test that proves both sides of
//! the wire protocol agree.
//!
//! Skipped unless the TB_HOST_SIM environment variable points to the binary:
//!
//! ```text
//! firmware/host_sim/build.sh /tmp/tb_host_sim
//! TB_HOST_SIM=/tmp/tb_host_sim cargo test -p tb-core --test firmware_sim
//! ```

use std::io::{self, Read, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};

use tb_core::device::{start_session, SessionEvent, SessionHandle};
use tb_core::domain::{ActuatorState, DeviceStatus};
use tb_core::error::DeviceError;
use tb_core::protocol::ids::{channel_field, global_field, SCOPE_GLOBAL};
use tb_core::transport::Transport;
use tb_core::Error;

/// Talks to a child process over its stdin/stdout.
struct ProcessTransport {
    child: Child,
    stdin: ChildStdin,
    rx: Receiver<Vec<u8>>,
    pending: Vec<u8>,
}

impl ProcessTransport {
    fn spawn(binary: &str, eeprom: Option<&std::path::Path>, extra_env: &[(&str, &str)]) -> Self {
        let mut command = Command::new(binary);
        command.stdin(Stdio::piped()).stdout(Stdio::piped());
        if let Some(path) = eeprom {
            command.env("TB_EEPROM_FILE", path);
        }
        for (key, value) in extra_env {
            command.env(key, value);
        }
        let mut child = command.spawn().expect("start host firmware");
        let stdin = child.stdin.take().unwrap();
        let mut stdout = child.stdout.take().unwrap();
        let (tx, rx) = channel();
        std::thread::spawn(move || {
            let mut buf = [0u8; 256];
            while let Ok(n) = stdout.read(&mut buf) {
                if n == 0 || tx.send(buf[..n].to_vec()).is_err() {
                    break;
                }
            }
        });
        Self { child, stdin, rx, pending: Vec::new() }
    }
}

impl Transport for ProcessTransport {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        if self.pending.is_empty() {
            match self.rx.recv_timeout(Duration::from_millis(5)) {
                Ok(chunk) => self.pending = chunk,
                Err(RecvTimeoutError::Timeout) => return Ok(0),
                Err(RecvTimeoutError::Disconnected) => return Err(io::ErrorKind::BrokenPipe.into()),
            }
        }
        let n = buf.len().min(self.pending.len());
        buf[..n].copy_from_slice(&self.pending[..n]);
        self.pending.drain(..n);
        Ok(n)
    }

    fn write_all(&mut self, data: &[u8]) -> io::Result<()> {
        self.stdin.write_all(data)?;
        self.stdin.flush()
    }

    fn label(&self) -> String {
        "host firmware".into()
    }
}

impl Drop for ProcessTransport {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn binary() -> Option<String> {
    let path = std::env::var("TB_HOST_SIM").ok()?;
    std::path::Path::new(&path).exists().then_some(path)
}

fn wait_status(events: &Receiver<SessionEvent>, want: impl Fn(&DeviceStatus) -> bool) -> DeviceStatus {
    let deadline = Instant::now() + Duration::from_secs(4);
    while Instant::now() < deadline {
        if let Ok(SessionEvent::Status(status)) = events.recv_timeout(Duration::from_millis(200)) {
            if want(&status) {
                return status;
            }
        }
    }
    panic!("status condition not reached");
}

/// Mean engineering value on `channel` over the next `seconds`; `None` if nothing arrived.
fn mean_channel(events: &Receiver<SessionEvent>, channel: u8, seconds: f64) -> Option<f64> {
    let end = Instant::now() + Duration::from_secs_f64(seconds);
    let (mut sum, mut n) = (0.0, 0usize);
    while Instant::now() < end {
        if let Ok(SessionEvent::Samples(batch)) = events.recv_timeout(Duration::from_millis(100)) {
            for s in batch.iter().filter(|s| s.channel == channel) {
                sum += s.value;
                n += 1;
            }
        }
    }
    (n > 0).then_some(sum / n as f64)
}

/// Mean thrust (channel 1) over the next `seconds`.
fn mean_thrust(events: &Receiver<SessionEvent>, seconds: f64) -> f64 {
    let end = Instant::now() + Duration::from_secs_f64(seconds);
    let (mut sum, mut n) = (0.0, 0usize);
    while Instant::now() < end {
        if let Ok(SessionEvent::Samples(batch)) = events.recv_timeout(Duration::from_millis(100)) {
            for s in batch.iter().filter(|s| s.channel == 1) {
                sum += s.value;
                n += 1;
            }
        }
    }
    assert!(n > 10, "only {n} thrust samples");
    sum / n as f64
}

fn connect(binary: &str, eeprom: Option<&std::path::Path>) -> (SessionHandle, crossbeam_channel::Receiver<SessionEvent>) {
    connect_with_env(binary, eeprom, &[])
}

fn connect_with_env(
    binary: &str,
    eeprom: Option<&std::path::Path>,
    extra_env: &[(&str, &str)],
) -> (SessionHandle, crossbeam_channel::Receiver<SessionEvent>) {
    let (session, events) = start_session(Box::new(ProcessTransport::spawn(binary, eeprom, extra_env)));
    session.handshake().expect("handshake with host firmware");
    (session, events)
}

// crossbeam and std receivers share the methods used above.
fn as_std(events: crossbeam_channel::Receiver<SessionEvent>) -> Receiver<SessionEvent> {
    let (tx, rx) = channel();
    std::thread::spawn(move || {
        for event in events.iter() {
            if tx.send(event).is_err() {
                break;
            }
        }
    });
    rx
}

#[test]
fn real_firmware_handshake_stream_and_actuator_safety() {
    let Some(binary) = binary() else {
        eprintln!("TB_HOST_SIM not set: skipping the firmware integration test");
        return;
    };
    let (session, events) = connect(&binary, None);
    let events = as_std(events);

    let channels = session.channels();
    let names: Vec<&str> = channels.iter().map(|c| c.name.as_str()).collect();
    assert_eq!(
        names,
        ["thrust", "torque", "V-226", "I-226", "rpm", "ir_level", "acc1_x", "acc1_y", "acc1_z", "acc2_x", "acc2_y", "acc2_z", "throttle", "thrott2"]
    );
    // Accelerometer 1 (J5) is enabled by default and should answer; unit 2 (J6) is not.
    assert!(channels.iter().find(|c| c.name == "acc1_z").unwrap().enabled);
    assert!(!channels.iter().find(|c| c.name == "acc2_z").unwrap().enabled);
    assert_eq!(channels[0].rate_hz, 80);
    assert!((channels[0].scale - 21_898.2).abs() < 1.0, "nominal scale {}", channels[0].scale);
    assert!(!channels[0].calibrated);

    // Tare the way the application does: write the raw mean as the offset.
    session.set_param(1, channel_field::OFFSET, 84_210i32.to_le_bytes()).unwrap();
    session.refresh_channels(channels.len() as u8).unwrap();
    // Discard samples converted before the new offset was in place.
    std::thread::sleep(Duration::from_millis(100));
    while events.try_recv().is_ok() {}
    let idle = mean_thrust(&events, 0.5);
    assert!(idle.abs() < 0.05, "idle thrust after tare: {idle} N");

    // Throttle is refused until armed, then drives the simulated motor.
    assert!(matches!(session.set_throttle(0, 0.3), Err(Error::Rejected(DeviceError::NotAllowed))));
    session.arm().unwrap();
    session.set_throttle(0, 0.5).unwrap();
    wait_status(&events, |s| s.actuator == ActuatorState::Armed && (s.throttle - 0.5).abs() < 0.01);
    let running = mean_thrust(&events, 0.6);
    assert!((running - 7.5).abs() < 0.6, "thrust at 50 %: {running} N (model: 30 N x 0.5^2)");

    // RPM channel: the simulated pickup fires at 8000 RPM x motor level (0.5 here).
    // Drop whatever is buffered from the ramp-up first, including the bogus
    // first-ever period (measured from power-on, not from the previous pulse).
    while events.try_recv().is_ok() {}
    let rpm = mean_channel(&events, 5, 0.5).expect("no RPM samples");
    // A wide sanity band, not an accuracy check: this simulates the
    // interrupt by polling from micros(), so under CPU contention (this test
    // binary runs alongside others) a slow check can merge several true
    // pulses into one long one, which only ever biases the reading down,
    // never up. The real 1 % accuracy requirement is checked on the
    // physical bench (docs/pending/hardware-validation.md).
    assert!(rpm > 1500.0 && rpm < 6000.0, "RPM at 50 % throttle: {rpm} (model: 8000 x 0.5)");

    // Accelerometer 1, Z axis: about 1 g at rest (the simulated vibration averages out).
    let az = mean_channel(&events, 9, 0.5).expect("no accelerometer samples");
    assert!((az - 9.80665).abs() < 1.0, "accel Z: {az} m/s^2 (model: ~1 g)");

    // Above the firmware ceiling (60 % by default) the command is clamped.
    session.set_throttle(0, 1.0).unwrap();
    let status = wait_status(&events, |s| s.throttle > 0.5999);
    assert!(status.throttle <= 0.6 + 1e-9);
    assert_eq!(status.pulse_us, 1600);

    // Safety settings cannot change under a running motor.
    assert!(matches!(
        session.set_param(SCOPE_GLOBAL, global_field::THROTTLE_MAX, 10_000u32.to_le_bytes()),
        Err(Error::Rejected(DeviceError::NotAllowed))
    ));
    assert!(matches!(session.save_config(), Err(Error::Rejected(DeviceError::NotAllowed))));

    // Emergency stop is immediate and latched.
    session.estop();
    let status = wait_status(&events, |s| s.actuator == ActuatorState::EStop);
    assert_eq!(status.throttle, 0.0);
    assert_eq!(status.pulse_us, 1000);
    assert!(session.arm().is_err());
    session.clear_estop().unwrap();
    session.arm().unwrap();

    // ESC2 is independent of ESC1 and shares the same ceiling.
    session.set_throttle(1, 1.0).unwrap();
    let status = wait_status(&events, |s| s.throttle2 > 0.5999);
    assert!(status.throttle2 <= 0.6 + 1e-9, "ESC2 throttle {} above the ceiling", status.throttle2);
    assert_eq!(status.pulse_us2, 1600);
    assert!(status.throttle < 1e-9, "ESC1 must stay at zero while only ESC2 was commanded");

    // The simulated PM03D (INA226) answers and reports a plausible voltage.
    let status = wait_status(&events, |_| true);
    assert!(status.pm_present, "the simulated PM03D should be found during the scan");
    assert!((20_000..24_000).contains(&status.last_voltage_mv), "voltage {} mV", status.last_voltage_mv);
    session.disarm().unwrap();

    // Over-current trip: the simulated current rises with throttle (2 A idle
    // up to ~32 A); a low ceiling here is comfortably exceeded at 50 %.
    session.set_param(SCOPE_GLOBAL, global_field::CURRENT_MAX_MA, 4_000u32.to_le_bytes()).unwrap();
    session.arm().unwrap();
    session.set_throttle(0, 0.5).unwrap();
    let status = wait_status(&events, |s| s.actuator == ActuatorState::EStop);
    assert_eq!(status.estop_cause, Some(tb_core::domain::EstopCause::OverCurrent));
    assert_eq!(status.throttle, 0.0);
    session.clear_estop().unwrap();

    assert_eq!(session.stats().frames_lost, 0);
    assert_eq!(session.stats().decode_errors, 0);
    session.close();
}

#[test]
fn real_firmware_persists_calibration_in_eeprom() {
    let Some(binary) = binary() else {
        return;
    };
    let dir = tempfile::tempdir().unwrap();
    let eeprom = dir.path().join("eeprom.bin");

    let (session, _events) = connect(&binary, Some(&eeprom));
    let uid = session.get_param(SCOPE_GLOBAL, global_field::DEVICE_UID).unwrap();
    session.set_param(2, channel_field::SCALE, 123_456.0f32.to_le_bytes()).unwrap();
    session.set_param(2, channel_field::CAL_TIME, 1_800_000_000u32.to_le_bytes()).unwrap();
    session.set_param(SCOPE_GLOBAL, global_field::WATCHDOG_MS, 500u32.to_le_bytes()).unwrap();
    // Out-of-range values are refused and leave the setting untouched.
    assert!(matches!(
        session.set_param(SCOPE_GLOBAL, global_field::WATCHDOG_MS, 5u32.to_le_bytes()),
        Err(Error::Rejected(DeviceError::BadValue))
    ));
    session.save_config().unwrap();
    session.close();
    std::thread::sleep(Duration::from_millis(200));

    // "Power cycle": a new process reads the same EEPROM image.
    let (session, _events) = connect(&binary, Some(&eeprom));
    let torque = &session.channels()[1];
    assert_eq!(torque.scale, 123_456.0);
    assert!(torque.calibrated);
    assert_eq!(u32::from_le_bytes(session.get_param(SCOPE_GLOBAL, global_field::WATCHDOG_MS).unwrap()), 500);
    assert_eq!(session.get_param(SCOPE_GLOBAL, global_field::DEVICE_UID).unwrap(), uid);
    session.close();
}

#[test]
fn real_firmware_stop_loop_sense_latches_and_blocks_arming() {
    let Some(binary) = binary() else {
        return;
    };
    // Pin 11 is free on the reference board; TB_SIM_ESTOP_LEVEL fixes what
    // digitalRead() on it returns for this process's lifetime.
    let (session, events) = connect_with_env(&binary, None, &[("TB_SIM_ESTOP_LEVEL", "1")]);
    let events = as_std(events);
    session.set_param(SCOPE_GLOBAL, global_field::ESTOP_SENSE_PIN, 11u32.to_le_bytes()).unwrap();
    session.set_param(SCOPE_GLOBAL, global_field::ESTOP_SENSE_ACTIVE, 1u32.to_le_bytes()).unwrap();

    let status = wait_status(&events, |s| s.estop_loop_open);
    assert_eq!(status.actuator, ActuatorState::EStop);
    assert_eq!(status.estop_cause, Some(tb_core::domain::EstopCause::StopLoop));
    assert!(session.arm().is_err(), "arming must be refused while the stop loop reads open");
    assert!(session.clear_estop().is_err(), "clearing must be refused while the loop is still open");
    session.close();
}
