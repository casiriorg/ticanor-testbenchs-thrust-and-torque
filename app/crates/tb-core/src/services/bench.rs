//! The bench service: one object that owns the whole runtime state and that
//! the UI layer drives through plain method calls.
//!
//! A background thread (the "tick", 50 Hz) finds and connects to the board,
//! pumps samples, applies the safety rules, feeds the recorder and runs
//! throttle profiles. The UI never touches the device directly.
//!
//! Locking: all state sits behind one mutex that is held only for short,
//! non-blocking work. The two slow operations are kept outside it:
//! connecting (several seconds while the board boots) and emergency stop,
//! which uses its own handle so it can never wait for anything else.

use std::collections::{BTreeMap, VecDeque};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

use crossbeam_channel::Receiver;
use serde::Serialize;

use crate::actuators::{ManualDriver, NanoPwmDriver, ThrottleDriver};
use crate::analysis::stats::{mean, std_dev};
use crate::calibration::{self, reference_value, CalFit, CalPoint, CheckPointResult, ReferenceKind};
use crate::config::{defaults, AppSettings, SettingsStore};
use crate::device::{start_session, LinkStats, SessionEvent, SessionHandle};
use crate::domain::{ActuatorState, ChannelDescriptor, DeviceInfo, DeviceStatus, DriverKind, Sample};
use crate::error::{Error, Result};
use crate::profile::Profile;
use crate::protocol::ids::{self, capability, channel_field, sensor};
use crate::recording::recorder::{Recorder, RecordingOptions, RecordingState, SessionMeta};
use crate::recording::TestSetup;
use crate::safety::{ArmPreconditions, SafetySupervisor, Trip};
use crate::transport::serial::{list_ports, PortCandidate, PortRole, SerialTransport};
use crate::transport::sim::{SimDevice, SimOptions};
use crate::transport::Transport;

const TICK: Duration = Duration::from_millis(20);
const SCAN_PERIOD: Duration = Duration::from_millis(1500);
const SNAPSHOT_PERIOD: Duration = Duration::from_millis(200);
/// Re-send the setpoint at least this often while armed.
const SETPOINT_REFRESH: Duration = Duration::from_millis(100);
const MAX_ALARMS: usize = 30;
/// Channel carrying the commanded throttle.
const THROTTLE_CHANNEL: u8 = 16;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum ConnectionState {
    /// Automatic search is off and nothing is connected.
    Idle,
    Searching,
    Connecting { port: String },
    Connected { port: String },
    Lost { reason: String },
}

/// How urgently an `Alarm` needs the operator's attention.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum AlarmLevel {
    Info,
    Warning,
    Critical,
}

/// Something the operator must know about. `code` selects the translated
/// text in the UI; `message` is the English fallback with details.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Alarm {
    pub id: u64,
    pub level: AlarmLevel,
    pub code: String,
    pub message: String,
    pub time: String,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct DriverOption {
    pub kind: DriverKind,
    pub available: bool,
    /// Port or reason, for display.
    pub detail: String,
    pub experimental: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct RecordingStatus {
    pub id: String,
    pub path: String,
    pub elapsed_s: f64,
    pub rows: u64,
    pub dropped_rows: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ProfileStatus {
    pub name: String,
    pub elapsed_s: f64,
    pub total_s: f64,
    pub segment_index: usize,
    pub segment_kind: String,
    pub measuring: bool,
}

/// Everything the UI needs to draw its state. Sent on change and at 5 Hz.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct BenchSnapshot {
    pub connection: ConnectionState,
    pub simulated: bool,
    pub device: Option<DeviceInfo>,
    pub channels: Vec<ChannelDescriptor>,
    pub status: Option<DeviceStatus>,
    pub link: LinkStats,
    /// `None` until the operator chooses how the ESC is controlled.
    pub driver: Option<DriverKind>,
    pub driver_options: Vec<DriverOption>,
    pub actuator: Option<ActuatorState>,
    /// Throttle currently requested by the operator or the profile, 0..1.
    pub setpoint: f64,
    /// ESC2's own setpoint, 0..1 (0 when not in use).
    pub setpoint2: f64,
    pub recording: Option<RecordingStatus>,
    pub profile: Option<ProfileStatus>,
    /// Seconds since the last tare, if any was done this session.
    pub tare_age_s: Option<f64>,
    /// Last one-point check per channel id, this session.
    pub last_checks: BTreeMap<u8, CheckPointResult>,
    pub alarms: Vec<Alarm>,
}

/// Pushed to the `EventSink` on every change of note.
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", content = "payload", rename_all = "snake_case")]
pub enum BenchEvent {
    /// Full state, on change and at 5 Hz.
    Snapshot(Box<BenchSnapshot>),
    /// A batch of converted samples, for the live charts.
    Samples(Vec<Sample>),
    Alarm(Alarm),
}

/// Where the service publishes events (the Tauri layer forwards them to the
/// window; tests collect them).
pub trait EventSink: Send + Sync {
    fn emit(&self, event: BenchEvent);
}

/// Live average of one channel's raw counts over a short capture window,
/// used while setting up a calibration point before any reference value is
/// known.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct RawCapture {
    pub mean: f64,
    pub std: f64,
    pub samples: usize,
}

struct Capture {
    channel: u8,
    values: Vec<f64>,
    /// The sibling thrust/torque channel, captured over the same window for
    /// the cross-talk fit. Best effort: stays empty if that channel is not
    /// streaming.
    other_channel: Option<u8>,
    other_values: Vec<f64>,
}

struct Connection {
    session: SessionHandle,
    events: Receiver<SessionEvent>,
    simulated: bool,
    device: DeviceInfo,
    /// Added to device time so recordings stay continuous across reconnects.
    time_offset: f64,
}

struct Inner {
    settings: AppSettings,
    settings_store: SettingsStore,
    default_data_dir: PathBuf,
    app_version: String,
    supervisor: SafetySupervisor,
    connection: Option<Connection>,
    connection_state: ConnectionState,
    want_simulator: bool,
    /// Port chosen by hand; overrides automatic discovery.
    manual_port: Option<String>,
    last_scan: Option<Instant>,
    status: Option<DeviceStatus>,
    driver: Option<Box<dyn ThrottleDriver>>,
    /// Remembered across reconnects so the operator is not asked again.
    driver_kind: Option<DriverKind>,
    driver_options: Vec<DriverOption>,
    setpoint: f64,
    last_sent_setpoint: Option<(f64, Instant)>,
    setpoint2: f64,
    last_sent_setpoint2: Option<(f64, Instant)>,
    last_checks: BTreeMap<u8, CheckPointResult>,
    recorder: Option<Recorder>,
    profile: Option<(Profile, Instant)>,
    /// `(segment_index, measuring)` as of the last tick, to emit
    /// `segment_start`/`measure_start`/`measure_end` only on change.
    profile_last_tick: Option<(usize, bool)>,
    /// Set once per profile run the first time the supervisor has to clip
    /// its setpoint, so `profile_rate_limited` is logged only once.
    profile_rate_limited: bool,
    capture: Option<Capture>,
    latest_t: f64,
    lost_at: Option<Instant>,
    tare_at: Option<Instant>,
    alarms: VecDeque<Alarm>,
    alarm_seq: u64,
    dirty: bool,
    /// State the board was just commanded into. Its status report arrives
    /// only every 100 ms; until then this stands in, so a command issued
    /// right after arming is not judged against stale information.
    assumed: Option<(ActuatorState, Instant)>,
    /// Set while a guided ESC calibration is in progress: `supervise()` then
    /// delivers `setpoint` as is, skipping the configured ceiling and rise
    /// limit. Calibration is always done with the propeller removed (no load,
    /// no risk) and must reach the device's true 0 % and 100 % to teach the
    /// ESC its real range, not whatever ceiling is configured for ordinary
    /// tests. Always cleared by `disarm`/`cut_throttle`, so it cannot outlive
    /// the armed session that set it.
    calibrating_esc: bool,
}

/// How long a commanded state is trusted before the board confirms it.
const ASSUMED_STATE_WINDOW: Duration = Duration::from_millis(400);

impl Inner {
    fn actuator_state(&self) -> Option<ActuatorState> {
        if let Some(state) = self.driver.as_ref().and_then(|d| d.state()) {
            return Some(state);
        }
        let reported = self.status.as_ref().map(|s| s.actuator)?;
        match self.assumed {
            Some((state, at)) if at.elapsed() < ASSUMED_STATE_WINDOW => Some(state),
            _ => Some(reported),
        }
    }

    fn assume(&mut self, state: ActuatorState) {
        self.assumed = Some((state, Instant::now()));
        self.dirty = true;
    }

    fn is_armed(&self) -> bool {
        self.driver.as_ref().is_some_and(|d| d.can_command()) && self.actuator_state() == Some(ActuatorState::Armed)
    }

    fn alarm(&mut self, level: AlarmLevel, code: &str, message: impl Into<String>) -> Alarm {
        self.alarm_seq += 1;
        let alarm = Alarm {
            id: self.alarm_seq,
            level,
            code: code.to_string(),
            message: message.into(),
            time: chrono::Local::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, false),
        };
        self.alarms.push_back(alarm.clone());
        while self.alarms.len() > MAX_ALARMS {
            self.alarms.pop_front();
        }
        if let Some(recorder) = self.recorder.as_mut() {
            recorder.mark_event(code, &alarm.message);
        }
        self.dirty = true;
        alarm
    }

    /// Brings the throttle to zero and forgets any pending command. Used by
    /// every automatic cut-off; `disarm` decides whether to also disarm.
    fn cut_throttle(&mut self, disarm: bool) {
        self.setpoint = 0.0;
        self.setpoint2 = 0.0;
        self.calibrating_esc = false;
        if self.profile.take().is_some() {
            if let Some(recorder) = self.recorder.as_mut() {
                recorder.mark_event("profile_abort", "Profile aborted: throttle cut");
            }
        }
        self.profile_last_tick = None;
        self.profile_rate_limited = false;
        self.last_sent_setpoint = None;
        self.last_sent_setpoint2 = None;
        self.supervisor.on_zeroed();
        if let Some(driver) = self.driver.as_mut() {
            let result = if disarm {
                driver.disarm()
            } else {
                driver.set_throttle(0, 0.0).and_then(|()| driver.set_throttle(1, 0.0))
            };
            if result.is_err() {
                // The polite way failed: use the one that cannot fail.
                driver.estop();
                self.assume(ActuatorState::EStop);
            } else if disarm {
                self.assume(ActuatorState::Disarmed);
            }
        }
        self.dirty = true;
    }

    fn data_dir(&self) -> PathBuf {
        self.settings.data_dir.as_ref().map(PathBuf::from).unwrap_or_else(|| self.default_data_dir.clone())
    }

    fn snapshot(&self) -> BenchSnapshot {
        BenchSnapshot {
            connection: self.connection_state.clone(),
            simulated: self.connection.as_ref().is_some_and(|c| c.simulated),
            device: self.connection.as_ref().map(|c| c.device.clone()),
            channels: self.connection.as_ref().map(|c| c.session.channels()).unwrap_or_default(),
            status: self.status.clone(),
            link: self.connection.as_ref().map(|c| c.session.stats()).unwrap_or_default(),
            driver: self.driver.as_ref().map(|d| d.kind()),
            driver_options: self.driver_options.clone(),
            actuator: self.actuator_state(),
            setpoint: self.setpoint,
            setpoint2: self.setpoint2,
            recording: self.recorder.as_ref().map(|r| RecordingStatus {
                id: r.id().to_string(),
                path: r.dir().to_string_lossy().into_owned(),
                elapsed_s: r.elapsed(),
                rows: r.rows(),
                dropped_rows: r.dropped_rows(),
            }),
            profile: self.profile.as_ref().map(|(p, started)| {
                let tick = p.eval(started.elapsed().as_secs_f64());
                ProfileStatus {
                    name: p.name.clone(),
                    elapsed_s: started.elapsed().as_secs_f64(),
                    total_s: p.total_duration(),
                    segment_index: tick.map(|t| t.segment_index).unwrap_or_default(),
                    segment_kind: tick.map(|t| t.segment_kind.to_string()).unwrap_or_default(),
                    measuring: tick.is_some_and(|t| t.measuring),
                }
            }),
            tare_age_s: self.tare_at.map(|t| t.elapsed().as_secs_f64()),
            last_checks: self.last_checks.clone(),
            alarms: self.alarms.iter().cloned().collect(),
        }
    }

    fn build_driver(&mut self, kind: DriverKind) -> Result<Box<dyn ThrottleDriver>> {
        let connection = self.connection.as_ref().ok_or(Error::NotConnected)?;
        match kind {
            DriverKind::NanoPwm => {
                if connection.device.capabilities & capability::PWM_ACTUATOR == 0 {
                    return Err(Error::Invalid("this firmware has no PWM output".into()));
                }
                Ok(Box::new(NanoPwmDriver::new(connection.session.clone())))
            }
            DriverKind::Manual => Ok(Box::new(ManualDriver)),
        }
    }
}

/// Appends one line to `<dir>/checks.csv`, creating the file and its header
/// if needed. Used when a one-point check runs with nothing recording.
fn append_check_log(dir: &std::path::Path, result: &CheckPointResult) -> std::io::Result<()> {
    use std::io::Write;
    std::fs::create_dir_all(dir)?;
    let path = dir.join("checks.csv");
    let is_new = !path.exists();
    let mut file = std::fs::OpenOptions::new().create(true).append(true).open(path)?;
    if is_new {
        writeln!(file, "time,channel,mass_g,geometry,reference,reading,difference,difference_pct,tolerance_pct,pass,cal_time")?;
    }
    writeln!(
        file,
        "{},{},{},{},{},{},{},{},{},{},{}",
        result.time,
        result.channel,
        result.mass_g,
        result.geometry,
        result.reference,
        result.reading,
        result.difference,
        result.difference_pct,
        result.tolerance_pct,
        result.pass,
        result.cal_time
    )
}

fn driver_options(device: &DeviceInfo) -> Vec<DriverOption> {
    let has_pwm = device.capabilities & capability::PWM_ACTUATOR != 0;
    vec![
        DriverOption {
            kind: DriverKind::NanoPwm,
            available: has_pwm,
            detail: if has_pwm { "D9".into() } else { "not supported by this firmware".into() },
            experimental: false,
        },
        DriverOption { kind: DriverKind::Manual, available: true, detail: String::new(), experimental: false },
    ]
}

pub struct Bench {
    inner: Arc<Mutex<Inner>>,
    /// Separate from `inner` on purpose: see the module documentation.
    estop_session: Arc<Mutex<Option<SessionHandle>>>,
    sink: Arc<dyn EventSink>,
    stop: Arc<AtomicBool>,
    worker: Mutex<Option<JoinHandle<()>>>,
}

pub struct BenchConfig {
    /// Folder for `settings.json`.
    pub config_dir: PathBuf,
    /// Recordings folder used when the settings do not name one.
    pub default_data_dir: PathBuf,
    pub app_version: String,
}

impl Bench {
    /// Loads settings, then spawns the tick thread and returns immediately;
    /// the thread finds and connects to the board on its own if
    /// `auto_connect` is set. The one entry point the UI/Tauri layer uses
    /// (see the module doc).
    pub fn start(config: BenchConfig, sink: Arc<dyn EventSink>) -> Arc<Self> {
        let settings_store = SettingsStore::new(&config.config_dir);
        let (settings, problem) = settings_store.load();
        let mut inner = Inner {
            supervisor: SafetySupervisor::new(settings.safety.clone()),
            connection_state: if settings.auto_connect { ConnectionState::Searching } else { ConnectionState::Idle },
            settings,
            settings_store,
            default_data_dir: config.default_data_dir,
            app_version: config.app_version,
            connection: None,
            want_simulator: false,
            manual_port: None,
            last_scan: None,
            status: None,
            driver: None,
            driver_kind: None,
            driver_options: Vec::new(),
            setpoint: 0.0,
            last_sent_setpoint: None,
            setpoint2: 0.0,
            last_sent_setpoint2: None,
            last_checks: BTreeMap::new(),
            recorder: None,
            profile: None,
            profile_last_tick: None,
            profile_rate_limited: false,
            capture: None,
            latest_t: 0.0,
            lost_at: None,
            tare_at: None,
            alarms: VecDeque::new(),
            alarm_seq: 0,
            dirty: true,
            assumed: None,
            calibrating_esc: false,
        };
        if let Some(problem) = problem {
            inner.alarm(AlarmLevel::Warning, "settings_invalid", format!("settings.json could not be read, defaults are in use: {problem}"));
        }
        let bench = Arc::new(Self {
            inner: Arc::new(Mutex::new(inner)),
            estop_session: Arc::new(Mutex::new(None)),
            sink,
            stop: Arc::new(AtomicBool::new(false)),
            worker: Mutex::new(None),
        });
        let for_thread = bench.clone();
        let handle = thread::Builder::new()
            .name("tb-bench".into())
            .spawn(move || for_thread.run())
            .expect("spawn bench thread");
        *bench.worker.lock().expect("worker lock") = Some(handle);
        bench
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        // A panic while holding the lock must not take the safety paths down
        // with it, so a poisoned lock is still used.
        self.inner.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    // ---------------------------------------------------------------- tick

    fn run(&self) {
        let mut last_snapshot = Instant::now() - SNAPSHOT_PERIOD;
        while !self.stop.load(Ordering::SeqCst) {
            let started = Instant::now();
            self.try_connect();
            let (samples, alarms, snapshot) = {
                let mut inner = self.lock();
                let mut alarms = Vec::new();
                let samples = self.pump(&mut inner, &mut alarms);
                self.supervise(&mut inner, &mut alarms);
                let due = inner.dirty || last_snapshot.elapsed() >= SNAPSHOT_PERIOD;
                let snapshot = due.then(|| {
                    inner.dirty = false;
                    inner.snapshot()
                });
                (samples, alarms, snapshot)
            };
            // Events are emitted outside the lock: a slow UI cannot hold it.
            if !samples.is_empty() {
                self.sink.emit(BenchEvent::Samples(samples));
            }
            for alarm in alarms {
                self.sink.emit(BenchEvent::Alarm(alarm));
            }
            if let Some(snapshot) = snapshot {
                last_snapshot = Instant::now();
                self.sink.emit(BenchEvent::Snapshot(Box::new(snapshot)));
            }
            thread::sleep(TICK.saturating_sub(started.elapsed()));
        }
    }

    /// Looks for a board and connects to it. Runs outside the state lock
    /// because the handshake waits for the board's bootloader.
    fn try_connect(&self) {
        let (simulator, port) = {
            let mut inner = self.lock();
            if inner.connection.is_some() {
                return;
            }
            if inner.want_simulator {
                (true, "simulator".to_string())
            } else {
                let allowed = inner.settings.auto_connect || inner.manual_port.is_some();
                if !allowed || inner.last_scan.is_some_and(|t| t.elapsed() < SCAN_PERIOD) {
                    return;
                }
                inner.last_scan = Some(Instant::now());
                let candidate = inner.manual_port.clone().or_else(|| {
                    list_ports().into_iter().find(|p| p.role == PortRole::AcquisitionBoard).map(|p| p.port)
                });
                let Some(port) = candidate else { return };
                inner.connection_state = ConnectionState::Connecting { port: port.clone() };
                inner.dirty = true;
                (false, port)
            }
        };

        let attempt = || -> Result<(SessionHandle, Receiver<SessionEvent>, DeviceInfo)> {
            let transport: Box<dyn Transport> = if simulator {
                Box::new(SimDevice::new(SimOptions::default()))
            } else {
                Box::new(SerialTransport::open(&port, ids::BAUD_RATE)?)
            };
            let (session, events) = start_session(transport);
            match session.handshake() {
                Ok((device, _channels)) => Ok((session, events, device)),
                Err(e) => {
                    session.close();
                    Err(e)
                }
            }
        };
        let result = attempt();

        let mut inner = self.lock();
        match result {
            Ok((session, events, device)) => {
                *self.estop_session.lock().unwrap_or_else(|p| p.into_inner()) = Some(session.clone());
                let time_offset = match inner.lost_at.take() {
                    Some(lost_at) if inner.latest_t > 0.0 => inner.latest_t + lost_at.elapsed().as_secs_f64(),
                    _ => 0.0,
                };
                inner.driver_options = driver_options(&device);
                let defaults_loaded = device.defaults_loaded;
                inner.connection = Some(Connection { session, events, simulated: simulator, device, time_offset });
                inner.connection_state = ConnectionState::Connected { port };
                inner.status = None;
                // Restore the previous choice (never the armed state).
                if let Some(kind) = inner.driver_kind {
                    inner.driver = inner.build_driver(kind).ok();
                }
                if defaults_loaded {
                    let alarm = inner.alarm(AlarmLevel::Warning, "device_defaults", "The board started with factory defaults: its calibration is nominal. Calibrate before trusting the values.");
                    drop(inner);
                    self.sink.emit(BenchEvent::Alarm(alarm));
                    return;
                }
                inner.dirty = true;
            }
            Err(e) => {
                if simulator {
                    inner.want_simulator = false;
                }
                let next = if inner.manual_port.take().is_some() || simulator {
                    ConnectionState::Lost { reason: e.to_string() }
                } else {
                    // During automatic search a silent port is normal (another
                    // CH340 device, board still booting): keep looking quietly.
                    log::info!("{port}: {e}");
                    ConnectionState::Searching
                };
                inner.connection_state = next;
                inner.dirty = true;
            }
        }
    }

    /// Moves session events into the application: samples, status, link loss.
    fn pump(&self, inner: &mut Inner, alarms: &mut Vec<Alarm>) -> Vec<Sample> {
        let Some(connection) = inner.connection.as_ref() else {
            return Vec::new();
        };
        let events: Vec<SessionEvent> = connection.events.try_iter().collect();
        let time_offset = connection.time_offset;
        let board_owns_throttle = inner.driver.as_ref().map_or(true, |d| d.kind() == DriverKind::NanoPwm);
        let armed = inner.is_armed();
        let mut out = Vec::new();
        let mut lost = None;

        for event in events {
            match event {
                SessionEvent::Samples(batch) => {
                    for mut sample in batch {
                        sample.t += time_offset;
                        inner.latest_t = inner.latest_t.max(sample.t);
                        // With another driver the board's throttle channel is
                        // always zero; the commanded value is injected below.
                        if sample.channel == THROTTLE_CHANNEL && !board_owns_throttle {
                            continue;
                        }
                        if let Some(capture) = inner.capture.as_mut() {
                            if capture.channel == sample.channel {
                                capture.values.push(sample.raw as f64);
                            } else if capture.other_channel == Some(sample.channel) {
                                capture.other_values.push(sample.raw as f64);
                            }
                        }
                        if armed {
                            let sensor_type = inner
                                .connection
                                .as_ref()
                                .and_then(|c| c.session.channels().into_iter().find(|d| d.id == sample.channel))
                                .map(|d| d.sensor_type);
                            if let Some(trip) = sensor_type.and_then(|s| inner.supervisor.check_sample(s, sample.value)) {
                                inner.cut_throttle(true);
                                let (code, text) = match trip {
                                    Trip::ThrustLimit { value, limit } => ("thrust_limit", format!("Thrust {value:.1} N exceeded the limit of {limit:.1} N. Throttle cut and disarmed.")),
                                    Trip::TorqueLimit { value, limit } => ("torque_limit", format!("Torque {value:.3} N·m exceeded the limit of {limit:.3} N·m. Throttle cut and disarmed.")),
                                    Trip::CurrentLimit { value, limit } => ("current_limit", format!("Current {value:.1} A exceeded the limit of {limit:.1} A. Throttle cut and disarmed.")),
                                    Trip::VoltageLimit { value, limit } => ("voltage_limit", format!("Voltage {value:.2} V dropped below the limit of {limit:.2} V. Throttle cut and disarmed.")),
                                    Trip::UiSilent => unreachable!("not produced by check_sample"),
                                };
                                alarms.push(inner.alarm(AlarmLevel::Critical, code, text));
                            }
                        }
                        if let Some(recorder) = inner.recorder.as_mut() {
                            recorder.push(&sample);
                        }
                        out.push(sample);
                    }
                }
                SessionEvent::Status(status) => {
                    let previous = inner.status.as_ref().map(|s| s.actuator);
                    if status.actuator == ActuatorState::Failsafe && previous != Some(ActuatorState::Failsafe) {
                        inner.setpoint = 0.0;
                        inner.setpoint2 = 0.0;
                        inner.profile = None;
                        inner.supervisor.on_zeroed();
                        alarms.push(inner.alarm(AlarmLevel::Critical, "device_failsafe", "The board stopped the motor because it lost contact with this application. Disarm to reset."));
                    }
                    if previous != Some(status.actuator) {
                        inner.dirty = true;
                    }
                    inner.status = Some(status);
                }
                SessionEvent::Lost(reason) => lost = Some(reason),
            }
        }

        // Synthesise the throttle channel for drivers the board cannot see.
        if !board_owns_throttle && inner.driver.as_ref().is_some_and(|d| d.can_command()) && !out.is_empty() {
            let value = inner.last_sent_setpoint.map_or(0.0, |(v, _)| v);
            let sample = Sample { channel: THROTTLE_CHANNEL, t: inner.latest_t, raw: (value * ids::THROTTLE_FULL as f64) as i32, value };
            if let Some(recorder) = inner.recorder.as_mut() {
                recorder.push(&sample);
            }
            out.push(sample);
        }

        if let Some(reason) = lost {
            self.on_link_lost(inner, reason, alarms);
        }
        out
    }

    fn on_link_lost(&self, inner: &mut Inner, reason: String, alarms: &mut Vec<Alarm>) {
        let was_armed = inner.is_armed();
        *self.estop_session.lock().unwrap_or_else(|p| p.into_inner()) = None;
        inner.connection = None;
        inner.status = None;
        inner.assumed = None;
        inner.driver = None; // rebuilt, disarmed, after reconnecting
        inner.setpoint = 0.0;
        inner.setpoint2 = 0.0;
        inner.profile = None;
        inner.last_sent_setpoint = None;
        inner.last_sent_setpoint2 = None;
        inner.capture = None;
        inner.supervisor.on_zeroed();
        inner.lost_at = Some(Instant::now());
        inner.last_scan = None;
        inner.want_simulator = false;
        inner.connection_state = ConnectionState::Lost { reason: reason.clone() };
        let (level, text) = if was_armed {
            (AlarmLevel::Critical, format!("Connection lost while ARMED ({reason}). The board cuts the throttle by itself within its watchdog time. Check the motor has stopped before approaching."))
        } else {
            (AlarmLevel::Warning, format!("Connection lost ({reason}). Reconnecting automatically."))
        };
        alarms.push(inner.alarm(level, "link_lost", text));
    }

    /// Safety rules that run every tick, plus setpoint delivery.
    fn supervise(&self, inner: &mut Inner, alarms: &mut Vec<Alarm>) {
        let now = Instant::now();
        if let Some(driver) = inner.driver.as_mut() {
            if let Err(e) = driver.tick() {
                inner.cut_throttle(true);
                alarms.push(inner.alarm(AlarmLevel::Critical, "driver_error", format!("The throttle link failed: {e}. Throttle cut.")));
            }
        }
        if !inner.is_armed() {
            inner.last_sent_setpoint = None;
            inner.last_sent_setpoint2 = None;
            return;
        }

        // Dead-man: a frozen or closed window must not leave a motor running.
        if inner.supervisor.ui_expired(now) {
            inner.cut_throttle(true);
            alarms.push(inner.alarm(AlarmLevel::Critical, "ui_silent", "The window stopped responding while armed. Throttle cut and disarmed."));
            return;
        }

        // Profile playback overrides the manual setpoint for both outputs.
        if let Some((profile, started)) = inner.profile.as_ref() {
            let elapsed = started.elapsed().as_secs_f64();
            match profile.eval(elapsed) {
                Some(tick) => {
                    inner.setpoint = tick.esc1;
                    inner.setpoint2 = tick.esc2.unwrap_or(0.0);
                    let previous = inner.profile_last_tick;
                    inner.profile_last_tick = Some((tick.segment_index, tick.measuring));
                    if previous.map(|(i, _)| i) != Some(tick.segment_index) {
                        if let Some(recorder) = inner.recorder.as_mut() {
                            recorder.mark_event("segment_start", &format!("segment {} ({})", tick.segment_index + 1, tick.segment_kind));
                        }
                    }
                    if previous.is_some_and(|(_, measuring)| measuring != tick.measuring) {
                        if let Some(recorder) = inner.recorder.as_mut() {
                            recorder.mark_event(if tick.measuring { "measure_start" } else { "measure_end" }, &format!("segment {}", tick.segment_index + 1));
                        }
                    }
                }
                None => {
                    let name = profile.name.clone();
                    inner.setpoint = 0.0;
                    inner.setpoint2 = 0.0;
                    inner.profile = None;
                    inner.profile_last_tick = None;
                    inner.profile_rate_limited = false;
                    if let Some(recorder) = inner.recorder.as_mut() {
                        recorder.mark_event("profile_end", &format!("Profile '{name}' finished"));
                    }
                    alarms.push(inner.alarm(AlarmLevel::Info, "profile_done", format!("The throttle profile '{name}' finished.")));
                }
            }
        }

        // A calibration run bypasses the ceiling and the rise limit entirely: see
        // `set_esc_calibration_throttle` and the `calibrating_esc` field doc.
        let shaped = if inner.calibrating_esc { inner.setpoint.clamp(0.0, 1.0) } else { inner.supervisor.shape_setpoint(inner.setpoint, now) };
        if inner.profile.is_some() && !inner.profile_rate_limited && (shaped - inner.setpoint).abs() > 1e-3 {
            inner.profile_rate_limited = true;
            if let Some(recorder) = inner.recorder.as_mut() {
                recorder.mark_event("profile_rate_limited", "The supervisor clipped the profile's ESC1 setpoint");
            }
        }
        let stale = inner.last_sent_setpoint.map_or(true, |(value, at)| (value - shaped).abs() > 1e-4 || at.elapsed() >= SETPOINT_REFRESH);
        if stale {
            let result = inner.driver.as_mut().map(|d| d.set_throttle(0, shaped));
            match result {
                Some(Ok(())) => inner.last_sent_setpoint = Some((shaped, now)),
                Some(Err(e)) => {
                    inner.cut_throttle(true);
                    alarms.push(inner.alarm(AlarmLevel::Critical, "throttle_rejected", format!("The throttle command failed: {e}. Throttle cut.")));
                    return;
                }
                None => {}
            }
        }

        // ESC2: same shaping and refresh rule. A running profile drives
        // `setpoint2` itself through the segment's `esc2` mode.
        let shaped2 = inner.supervisor.shape_setpoint2(inner.setpoint2, now);
        if inner.profile.is_some() && !inner.profile_rate_limited && (shaped2 - inner.setpoint2).abs() > 1e-3 {
            inner.profile_rate_limited = true;
            if let Some(recorder) = inner.recorder.as_mut() {
                recorder.mark_event("profile_rate_limited", "The supervisor clipped the profile's ESC2 setpoint");
            }
        }
        let stale2 = inner.last_sent_setpoint2.map_or(true, |(value, at)| (value - shaped2).abs() > 1e-4 || at.elapsed() >= SETPOINT_REFRESH);
        if stale2 {
            let result = inner.driver.as_mut().map(|d| d.set_throttle(1, shaped2));
            match result {
                Some(Ok(())) => inner.last_sent_setpoint2 = Some((shaped2, now)),
                Some(Err(e)) => {
                    inner.cut_throttle(true);
                    alarms.push(inner.alarm(AlarmLevel::Critical, "throttle_rejected", format!("ESC2's throttle command failed: {e}. Throttle cut.")));
                }
                None => {}
            }
        }
    }

    // ------------------------------------------------------------- queries

    /// Current state, for a UI that wants it outside the periodic
    /// `BenchEvent::Snapshot` push.
    pub fn snapshot(&self) -> BenchSnapshot {
        self.lock().snapshot()
    }

    pub fn settings(&self) -> AppSettings {
        self.lock().settings.clone()
    }

    /// Effective recordings folder: the configured one, or the platform
    /// default when none is set.
    pub fn data_dir(&self) -> PathBuf {
        self.lock().data_dir()
    }

    /// Serial ports that look like an acquisition board, for the manual
    /// connection picker.
    pub fn ports(&self) -> Vec<PortCandidate> {
        list_ports()
    }

    pub fn active_recording_id(&self) -> Option<String> {
        self.lock().recorder.as_ref().map(|r| r.id().to_string())
    }

    // ---------------------------------------------------------- connection

    /// Switches automatic discovery to the in-process simulator instead of
    /// a real port. Refused while already connected.
    pub fn connect_simulator(&self) -> Result<()> {
        let mut inner = self.lock();
        if inner.connection.is_some() {
            return Err(Error::Invalid("disconnect the current device first".into()));
        }
        inner.want_simulator = true;
        inner.connection_state = ConnectionState::Connecting { port: "simulator".into() };
        inner.dirty = true;
        Ok(())
    }

    /// Pins automatic discovery to one named port instead of scanning.
    /// Refused while already connected.
    pub fn connect_port(&self, port: String) -> Result<()> {
        let mut inner = self.lock();
        if inner.connection.is_some() {
            return Err(Error::Invalid("disconnect the current device first".into()));
        }
        inner.manual_port = Some(port);
        inner.last_scan = None;
        inner.dirty = true;
        Ok(())
    }

    /// Disconnects. Refused while armed or recording, so it cannot be used to
    /// skip the stop confirmations by accident.
    pub fn disconnect(&self) -> Result<()> {
        let mut inner = self.lock();
        if inner.is_armed() {
            return Err(Error::Safety("disarm before disconnecting".into()));
        }
        if inner.recorder.is_some() {
            return Err(Error::Safety("stop the recording before disconnecting".into()));
        }
        if let Some(connection) = inner.connection.take() {
            connection.session.close();
        }
        *self.estop_session.lock().unwrap_or_else(|p| p.into_inner()) = None;
        inner.driver = None;
        inner.driver_kind = None;
        inner.status = None;
        inner.want_simulator = false;
        inner.lost_at = None;
        // Stay idle for a moment so automatic search does not grab it right back.
        inner.last_scan = Some(Instant::now() + Duration::from_secs(5));
        inner.connection_state = if inner.settings.auto_connect { ConnectionState::Searching } else { ConnectionState::Idle };
        inner.dirty = true;
        Ok(())
    }

    /// Chooses how the ESC is commanded for this session. Refused while
    /// armed; resets both setpoints to zero.
    pub fn select_driver(&self, kind: DriverKind) -> Result<()> {
        let mut inner = self.lock();
        if inner.is_armed() {
            return Err(Error::Safety("disarm before changing the throttle mode".into()));
        }
        let driver = inner.build_driver(kind)?;
        inner.driver = Some(driver);
        inner.driver_kind = Some(kind);
        inner.setpoint = 0.0;
        inner.setpoint2 = 0.0;
        inner.dirty = true;
        Ok(())
    }

    // ------------------------------------------------------------ actuator

    /// Arms the ESC output. `confirmed` is the operator's explicit statement
    /// that the propeller area is clear.
    pub fn arm(&self, confirmed: bool) -> Result<()> {
        let mut inner = self.lock();
        let pre = ArmPreconditions {
            connected: inner.connection.is_some(),
            driver_can_command: inner.driver.as_ref().is_some_and(|d| d.can_command()),
            actuator: inner.actuator_state(),
            operator_confirmed: confirmed,
        };
        inner.supervisor.check_arm(&pre)?;
        inner.setpoint = 0.0;
        inner.setpoint2 = 0.0;
        inner.profile = None;
        inner.driver.as_mut().ok_or(Error::NotConnected)?.arm()?;
        inner.supervisor.on_armed(Instant::now());
        inner.assume(ActuatorState::Armed);
        if let Some(recorder) = inner.recorder.as_mut() {
            recorder.mark_event("armed", "Output armed");
        }
        inner.dirty = true;
        Ok(())
    }

    /// Disarms the ESC output; does not clear a latched emergency stop (use
    /// `clear_estop` for that).
    pub fn disarm(&self) -> Result<()> {
        let mut inner = self.lock();
        inner.setpoint = 0.0;
        inner.setpoint2 = 0.0;
        inner.profile = None;
        inner.last_sent_setpoint = None;
        inner.last_sent_setpoint2 = None;
        inner.calibrating_esc = false;
        inner.supervisor.on_zeroed();
        inner.dirty = true;
        let result = match inner.driver.as_mut() {
            Some(driver) => driver.disarm(),
            None => Ok(()),
        };
        // Disarming does not release a latched emergency stop.
        if result.is_ok() && inner.actuator_state() != Some(ActuatorState::EStop) {
            inner.assume(ActuatorState::Disarmed);
        }
        result
    }

    /// Requests a throttle (0..1). The value is clamped and rate limited by
    /// the supervisor before it reaches the driver on the next tick.
    pub fn set_throttle(&self, fraction: f64) -> Result<()> {
        let mut inner = self.lock();
        if !inner.is_armed() {
            return Err(Error::Safety("arm the output first".into()));
        }
        if inner.profile.is_some() {
            return Err(Error::Safety("a profile is running; abort it to take manual control".into()));
        }
        if !fraction.is_finite() {
            return Err(Error::Invalid("throttle must be a number".into()));
        }
        inner.setpoint = fraction.clamp(0.0, inner.supervisor.limits().max_throttle);
        inner.supervisor.note_ui_alive(Instant::now());
        Ok(())
    }

    /// Same as `set_throttle`, for ESC2. Rejected the same way while
    /// disarmed or while a profile runs; the profile does not drive ESC2 yet.
    pub fn set_throttle2(&self, fraction: f64) -> Result<()> {
        let mut inner = self.lock();
        if !inner.is_armed() {
            return Err(Error::Safety("arm the output first".into()));
        }
        if inner.profile.is_some() {
            return Err(Error::Safety("a profile is running; abort it to take manual control".into()));
        }
        if !fraction.is_finite() {
            return Err(Error::Invalid("throttle must be a number".into()));
        }
        inner.setpoint2 = fraction.clamp(0.0, inner.supervisor.limits().max_throttle);
        inner.supervisor.note_ui_alive(Instant::now());
        Ok(())
    }

    /// Drives ESC1 for the guided ESC calibration (`EscCalibrationDialog`): unlike
    /// `set_throttle`, `fraction` is only clamped to 0..1, not to the configured safety
    /// ceiling, and `supervise()` skips rise-limiting it too (see `calibrating_esc`).
    /// Calibration must reach the device's true extremes, not whatever ceiling happens to
    /// be set for ordinary tests, and is always done with the propeller removed, so there
    /// is nothing for the ceiling or the rise limit to protect here. Only meaningful for
    /// the PWM driver, which is the only one with ESC endpoints to learn in the first
    /// place; the UI already restricts the calibration entry point to it, this is the
    /// server-side half of that same precondition.
    pub fn set_esc_calibration_throttle(&self, fraction: f64) -> Result<()> {
        let mut inner = self.lock();
        if !inner.is_armed() {
            return Err(Error::Safety("arm the output first".into()));
        }
        if inner.driver_kind != Some(DriverKind::NanoPwm) {
            return Err(Error::Invalid("ESC calibration requires the PWM acquisition board driver".into()));
        }
        if inner.profile.is_some() {
            return Err(Error::Safety("a profile is running; abort it to take manual control".into()));
        }
        if !fraction.is_finite() {
            return Err(Error::Invalid("throttle must be a number".into()));
        }
        inner.calibrating_esc = true;
        inner.setpoint = fraction.clamp(0.0, 1.0);
        inner.supervisor.note_ui_alive(Instant::now());
        Ok(())
    }

    /// Emergency stop. Always succeeds, from any state, and never waits for
    /// the main state lock before stopping the motor.
    pub fn estop(&self) {
        if let Some(session) = self.estop_session.lock().unwrap_or_else(|p| p.into_inner()).as_ref() {
            session.estop();
        }
        let alarm = {
            let mut inner = self.lock();
            if let Some(driver) = inner.driver.as_mut() {
                driver.estop();
            }
            inner.setpoint = 0.0;
            inner.setpoint2 = 0.0;
            inner.profile = None;
            inner.last_sent_setpoint = None;
            inner.last_sent_setpoint2 = None;
            inner.supervisor.on_zeroed();
            inner.assume(ActuatorState::EStop);
            inner.alarm(AlarmLevel::Critical, "estop", "Emergency stop pressed. Clear it to arm again.")
        };
        self.sink.emit(BenchEvent::Alarm(alarm));
    }

    /// Clears a latched emergency stop, on the driver and on the board,
    /// then settles into disarmed. Does not rearm.
    pub fn clear_estop(&self) -> Result<()> {
        let mut inner = self.lock();
        let driver_owns_state = inner.driver.as_ref().is_some_and(|d| d.state().is_some() && d.can_command());
        if driver_owns_state {
            inner.driver.as_mut().expect("checked").clear_estop()?;
        }
        // The board latches its own stop regardless of the driver in use.
        // Ask it whenever it is connected; "not allowed" only means it was
        // not latched, which is the state we want anyway.
        if let Some(connection) = inner.connection.as_ref() {
            match connection.session.clear_estop() {
                Ok(()) | Err(Error::Rejected(_)) => {}
                Err(e) => return Err(e),
            }
        }
        inner.assume(ActuatorState::Disarmed);
        Ok(())
    }

    /// Heartbeat from the window. Without it the output is disarmed.
    pub fn ui_alive(&self) {
        self.lock().supervisor.note_ui_alive(Instant::now());
    }

    fn esc2_available(inner: &Inner) -> bool {
        inner.connection.as_ref().is_some_and(|c| c.device.capabilities & capability::PWM2 != 0)
    }

    /// Starts a throttle test profile; the tick thread evaluates it on every
    /// pass. Requires the output already armed; validates the profile
    /// against the current safety limits before starting.
    pub fn run_profile(&self, profile: Profile) -> Result<()> {
        let mut inner = self.lock();
        if !inner.is_armed() {
            return Err(Error::Safety("arm the output first".into()));
        }
        let limits = inner.supervisor.limits();
        profile.validate(limits.max_throttle, limits.max_rise_per_s, Self::esc2_available(&inner))?;
        if let Some(recorder) = inner.recorder.as_mut() {
            recorder.mark_event("profile_start", &profile.name);
            recorder.set_profile(profile.clone());
        }
        // Best-effort countdown; a buzzer-less or disconnected board just skips it.
        if let Some(connection) = inner.connection.as_ref() {
            let _ = connection.session.beep(3, 150, 850);
        }
        inner.profile_last_tick = None;
        inner.profile_rate_limited = false;
        inner.profile = Some((profile, Instant::now()));
        inner.dirty = true;
        Ok(())
    }

    /// Stops the profile and brings the throttle to zero; stays armed.
    pub fn abort_profile(&self) {
        let mut inner = self.lock();
        if inner.profile.take().is_some() {
            inner.setpoint = 0.0;
            inner.setpoint2 = 0.0;
            inner.profile_last_tick = None;
            inner.profile_rate_limited = false;
            if let Some(recorder) = inner.recorder.as_mut() {
                recorder.mark_event("profile_abort", "Profile aborted by the operator");
            }
            inner.dirty = true;
        }
    }

    /// Ready-made profiles for the template picker, scaled to the current
    /// throttle ceiling.
    pub fn builtin_profiles(&self) -> Vec<Profile> {
        Profile::templates(self.lock().supervisor.limits().max_throttle)
    }

    /// Checks a profile against the current safety limits without running
    /// it, for the editor's live feedback.
    pub fn validate_profile(&self, profile: &Profile) -> Result<()> {
        let inner = self.lock();
        let limits = inner.supervisor.limits();
        profile.validate(limits.max_throttle, limits.max_rise_per_s, Self::esc2_available(&inner))
    }

    fn profiles_dir(&self) -> PathBuf {
        self.lock().data_dir().join("profiles")
    }

    /// Sanitizes a profile name into a safe file stem (letters, digits,
    /// space, dash and underscore only; everything else becomes `_`).
    fn profile_file_stem(name: &str) -> String {
        let cleaned: String = name
            .trim()
            .chars()
            .map(|c| if c.is_alphanumeric() || c == ' ' || c == '-' || c == '_' { c } else { '_' })
            .collect();
        if cleaned.trim().is_empty() {
            "profile".into()
        } else {
            cleaned.trim().to_string()
        }
    }

    /// User-saved profiles from `<data_dir>/profiles/`, by name. A profile
    /// file that fails to parse is skipped and logged, not an error for the
    /// whole listing.
    pub fn list_profiles(&self) -> Result<Vec<Profile>> {
        let dir = self.profiles_dir();
        if !dir.exists() {
            return Ok(Vec::new());
        }
        let mut profiles = Vec::new();
        for entry in std::fs::read_dir(&dir).map_err(Error::Io)? {
            let entry = entry.map_err(Error::Io)?;
            if entry.path().extension().and_then(|e| e.to_str()) != Some("json") {
                continue;
            }
            let text = std::fs::read_to_string(entry.path()).map_err(Error::Io)?;
            match crate::profile::parse_profile_file(&text) {
                Ok(profile) => profiles.push(profile),
                Err(e) => log::warn!("skipping unreadable profile {}: {e}", entry.path().display()),
            }
        }
        profiles.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(profiles)
    }

    /// Saves (or overwrites) a profile under its sanitized name in
    /// `<data_dir>/profiles/`.
    pub fn save_profile(&self, profile: &Profile) -> Result<()> {
        let dir = self.profiles_dir();
        std::fs::create_dir_all(&dir).map_err(Error::Io)?;
        let path = dir.join(format!("{}.json", Self::profile_file_stem(&profile.name)));
        let text = serde_json::to_string_pretty(profile).map_err(|e| Error::Invalid(e.to_string()))?;
        std::fs::write(path, text).map_err(Error::Io)
    }

    /// Removes a saved profile by name; a no-op if it does not exist.
    pub fn delete_profile(&self, name: &str) -> Result<()> {
        let path = self.profiles_dir().join(format!("{}.json", Self::profile_file_stem(name)));
        if path.exists() {
            std::fs::remove_file(path).map_err(Error::Io)?;
        }
        Ok(())
    }

    // ----------------------------------------------------- device settings

    fn session(&self) -> Result<SessionHandle> {
        self.lock().connection.as_ref().map(|c| c.session.clone()).ok_or(Error::NotConnected)
    }

    fn refresh_channels(&self, session: &SessionHandle) -> Result<()> {
        let count = self.lock().connection.as_ref().map(|c| c.device.channel_count).ok_or(Error::NotConnected)?;
        session.refresh_channels(count)?;
        // Samples converted with the previous calibration are still in
        // transit for a few tens of milliseconds; let them pass so that a
        // recording started right after a tare does not begin with them.
        thread::sleep(Duration::from_millis(100));
        self.lock().dirty = true;
        Ok(())
    }

    /// Writes one channel parameter on the device and re-reads every
    /// channel descriptor, so the PC's conversion to engineering units
    /// reflects the change immediately.
    pub fn set_channel_param(&self, channel: u8, field: u8, value: [u8; 4]) -> Result<()> {
        let session = self.session()?;
        session.set_param(channel, field, value)?;
        self.refresh_channels(&session)
    }

    /// Reads one global device parameter (see `docs/protocol.md`'s
    /// `global_field` layout), decoded as a little-endian `u32`.
    pub fn get_global_param(&self, field: u8) -> Result<u32> {
        Ok(u32::from_le_bytes(self.session()?.get_param(ids::SCOPE_GLOBAL, field)?))
    }

    /// Writes one global device parameter, encoded as a little-endian `u32`.
    pub fn set_global_param(&self, field: u8, value: u32) -> Result<()> {
        self.session()?.set_param(ids::SCOPE_GLOBAL, field, value.to_le_bytes())
    }

    /// Persists the board's configuration to its EEPROM.
    pub fn save_device_config(&self) -> Result<()> {
        if self.lock().is_armed() {
            return Err(Error::Safety("disarm before saving to the board".into()));
        }
        self.session()?.save_config()
    }

    /// Resets the board's configuration to its compiled defaults (discarding
    /// any calibration) and re-reads the channels. Refused while armed.
    pub fn load_device_defaults(&self) -> Result<()> {
        if self.lock().is_armed() {
            return Err(Error::Safety("disarm before restoring defaults".into()));
        }
        let session = self.session()?;
        session.load_defaults()?;
        self.refresh_channels(&session)
    }

    /// Writes the nominal scale for a load cell type and rated capacity to a
    /// channel. The channel is marked uncalibrated until a real calibration
    /// is done.
    pub fn apply_load_cell_profile(&self, channel: u8, profile_id: &str, capacity_kg: f64, torque_arm_mm: Option<f64>) -> Result<()> {
        if capacity_kg <= 0.0 {
            return Err(Error::Invalid("the rated capacity must be greater than zero".into()));
        }
        let profile = defaults()
            .load_cell_profiles
            .iter()
            .find(|p| p.id == profile_id)
            .ok_or_else(|| Error::Invalid(format!("unknown load cell profile {profile_id}")))?;
        let session = self.session()?;
        let descriptor = session.channels().into_iter().find(|c| c.id == channel).ok_or_else(|| Error::Invalid("unknown channel".into()))?;
        let mut scale = profile.nominal_counts_per_newton(descriptor.gain.max(64), 9.80665, capacity_kg);
        if descriptor.sensor_type == sensor::LOAD_CELL_TORQUE {
            let arm = torque_arm_mm.filter(|a| *a > 0.0).ok_or_else(|| Error::Invalid("the torque arm length is required".into()))?;
            scale /= arm * 1e-3;
        }
        session.set_param(channel, channel_field::SCALE, (scale as f32).to_le_bytes())?;
        session.set_param(channel, channel_field::CAL_TIME, 0u32.to_le_bytes())?;
        self.refresh_channels(&session)
    }

    /// Averages a channel's raw reading for `seconds`. Blocks the caller,
    /// not the tick thread.
    pub fn capture_raw(&self, channel: u8, seconds: f64) -> Result<RawCapture> {
        Ok(self.capture_raw_with_other(channel, None, seconds)?.0)
    }

    /// Same as `capture_raw`, and also averages `other` (the sibling
    /// thrust/torque channel) over the same window, for the cross-talk fit.
    /// `other`'s mean is `None` when it produced too few samples: a missing
    /// sibling channel must not fail the main capture.
    fn capture_raw_with_other(&self, channel: u8, other: Option<u8>, seconds: f64) -> Result<(RawCapture, Option<f64>)> {
        {
            let mut inner = self.lock();
            if inner.connection.is_none() {
                return Err(Error::NotConnected);
            }
            if inner.capture.is_some() {
                return Err(Error::Invalid("another capture is in progress".into()));
            }
            inner.capture = Some(Capture { channel, values: Vec::new(), other_channel: other, other_values: Vec::new() });
        }
        thread::sleep(Duration::from_secs_f64(seconds.clamp(0.2, 30.0)));
        let capture = self.lock().capture.take().ok_or(Error::NotConnected)?;
        if capture.values.len() < 5 {
            return Err(Error::Invalid("the channel produced too few samples; is it enabled?".into()));
        }
        let other_mean = (capture.other_values.len() >= 5).then(|| mean(&capture.other_values));
        Ok((RawCapture { mean: mean(&capture.values), std: std_dev(&capture.values), samples: capture.values.len() }, other_mean))
    }

    /// Zeroes a channel at the current load. Refused while armed: a tare
    /// taken with the propeller turning would hide real thrust.
    pub fn tare(&self, channel: u8) -> Result<RawCapture> {
        if self.lock().is_armed() {
            return Err(Error::Safety("disarm before taring".into()));
        }
        let capture = self.capture_raw(channel, 1.0)?;
        let session = self.session()?;
        session.set_param(channel, channel_field::OFFSET, (capture.mean.round() as i32).to_le_bytes())?;
        self.refresh_channels(&session)?;
        let mut inner = self.lock();
        inner.tare_at = Some(Instant::now());
        if let Some(recorder) = inner.recorder.as_mut() {
            recorder.mark_event("tare", &format!("Channel {channel} tared"));
        }
        Ok(capture)
    }

    /// Captures one calibration point with a known mass on the fixture.
    pub fn capture_calibration_point(&self, channel: u8, kind: ReferenceKind, mass_g: f64) -> Result<CalPoint> {
        if self.lock().is_armed() {
            return Err(Error::Safety("disarm before calibrating".into()));
        }
        let (gravity, options) = {
            let inner = self.lock();
            (inner.settings.gravity, inner.settings.calibration.clone())
        };
        let other_channel = if channel == 1 { 2 } else { 1 };
        let (capture, other_raw_mean) = self.capture_raw_with_other(channel, Some(other_channel), options.capture_seconds)?;
        Ok(CalPoint {
            mass_g,
            reference: reference_value(kind, mass_g, gravity, &options),
            raw_mean: capture.mean,
            raw_std: capture.std,
            samples: capture.samples,
            other_raw_mean,
        })
    }

    /// Writes a fitted calibration to the board and saves it to EEPROM.
    /// `points` (the same ones `fit` came from) carry the sibling channel's
    /// readings used for the cross-talk fit.
    pub fn apply_calibration(&self, channel: u8, fit: &CalFit, points: &[CalPoint]) -> Result<()> {
        if self.lock().is_armed() {
            return Err(Error::Safety("disarm before calibrating".into()));
        }
        let session = self.session()?;
        let now = chrono::Utc::now().timestamp().max(1) as u32;
        session.set_param(channel, channel_field::SCALE, (fit.scale as f32).to_le_bytes())?;
        session.set_param(channel, channel_field::OFFSET, (fit.offset.round() as i32).to_le_bytes())?;
        session.set_param(channel, channel_field::INVERT, (fit.invert as u32).to_le_bytes())?;
        session.set_param(channel, channel_field::CAL_TIME, now.to_le_bytes())?;
        session.save_config()?;
        self.refresh_channels(&session)?;
        let other_channel = if channel == 1 { 2 } else { 1 };
        let other_descriptor = session.channels().into_iter().find(|c| c.id == other_channel);
        let mut inner = self.lock();
        inner.tare_at = Some(Instant::now());
        let mut settings = inner.settings.clone();
        settings.channel_nonlinearity_pct.insert(channel.to_string(), fit.nonlinearity_pct);
        if let Some(other) = other_descriptor {
            if let Some(slope) = calibration::fit_crosstalk(points, other.offset, other.scale, other.invert) {
                settings.crosstalk.date = now;
                if channel == 1 {
                    settings.crosstalk.c_qt = slope;
                    settings.crosstalk.thrust_cal_date = now;
                } else if channel == 2 {
                    settings.crosstalk.c_tq = slope;
                    settings.crosstalk.torque_cal_date = now;
                }
            }
        }
        if let Err(e) = inner.settings_store.save(&settings) {
            log::warn!("could not persist the channel's non-linearity and cross-talk: {e}");
        } else {
            inner.settings = settings;
        }
        Ok(())
    }

    /// Hangs a known mass and compares the reading with the reference,
    /// without changing the channel's calibration. Refused while armed.
    pub fn check_point(&self, channel: u8, mass_g: f64, geometry: Option<f64>) -> Result<CheckPointResult> {
        if self.lock().is_armed() {
            return Err(Error::Safety("disarm before checking a point".into()));
        }
        let session = self.session()?;
        let descriptor = session.channels().into_iter().find(|c| c.id == channel).ok_or_else(|| Error::Invalid("unknown channel".into()))?;
        let kind = if descriptor.sensor_type == sensor::LOAD_CELL_TORQUE { ReferenceKind::Torque } else { ReferenceKind::Thrust };
        let (gravity, options, tolerance_pct, seconds, nonlinearity_pct) = {
            let inner = self.lock();
            (
                inner.settings.gravity,
                inner.settings.calibration.clone(),
                inner.settings.check_tolerance_pct,
                inner.settings.calibration.capture_seconds,
                inner.settings.channel_nonlinearity_pct.get(&channel.to_string()).copied().unwrap_or(0.0),
            )
        };
        let geometry = geometry.unwrap_or(if matches!(kind, ReferenceKind::Torque) { options.torque_arm_mm } else { options.force_ratio });
        let capture = self.capture_raw(channel, seconds)?;
        let result = calibration::check_point(
            channel,
            kind,
            mass_g,
            geometry,
            gravity,
            descriptor.offset,
            descriptor.scale,
            descriptor.invert,
            descriptor.cal_time,
            capture.mean,
            capture.std,
            tolerance_pct.max(nonlinearity_pct),
        );

        let message = format!(
            "channel {channel}: {} g -> reference {:.4}, reading {:.4}, difference {:.2} % ({})",
            mass_g,
            result.reference,
            result.reading,
            result.difference_pct,
            if result.pass { "pass" } else { "fail" }
        );
        let mut inner = self.lock();
        if let Some(recorder) = inner.recorder.as_mut() {
            recorder.mark_event("check_point", &message);
        } else {
            let dir = inner.data_dir().join("logs");
            if let Err(e) = append_check_log(&dir, &result) {
                log::warn!("could not write the check-point log: {e}");
            }
        }
        inner.last_checks.insert(channel, result.clone());
        inner.dirty = true;
        Ok(result)
    }

    // ------------------------------------------------------------ settings

    /// Validates and persists new settings; refuses a safety-limit change
    /// while armed, and a data folder change while recording.
    pub fn update_settings(&self, settings: AppSettings) -> Result<()> {
        settings.validate()?;
        let mut inner = self.lock();
        if inner.is_armed() && settings.safety != inner.settings.safety {
            return Err(Error::Safety("disarm before changing safety limits".into()));
        }
        if inner.recorder.is_some() && settings.data_dir != inner.settings.data_dir {
            return Err(Error::Invalid("stop the recording before changing the data folder".into()));
        }
        inner.settings_store.save(&settings)?;
        inner.supervisor.set_limits(settings.safety.clone());
        inner.settings = settings;
        inner.dirty = true;
        Ok(())
    }

    // ----------------------------------------------------------- recording

    /// Starts recording to a new folder under the current data directory.
    /// Requires a connected device; refused if one is already running.
    pub fn start_recording(&self, setup: TestSetup) -> Result<RecordingStatus> {
        let mut inner = self.lock();
        if inner.recorder.is_some() {
            return Err(Error::Recording("a recording is already running".into()));
        }
        let connection = inner.connection.as_ref().ok_or(Error::NotConnected)?;
        let options = RecordingOptions {
            root: inner.data_dir(),
            naming: inner.settings.csv.column_naming,
            include_raw: inner.settings.csv.include_raw,
            channel_names: inner.settings.channel_names.clone(),
            app_version: inner.app_version.clone(),
            gravity: inner.settings.gravity,
            crosstalk: inner.settings.crosstalk,
        };
        let driver = inner.driver.as_ref().map_or(DriverKind::Manual, |d| d.kind());
        let recorder = Recorder::start(&options, &setup, Some(connection.device.clone()), &connection.session.channels(), driver)?;
        let status = RecordingStatus {
            id: recorder.id().to_string(),
            path: recorder.dir().to_string_lossy().into_owned(),
            elapsed_s: 0.0,
            rows: 0,
            dropped_rows: 0,
        };
        inner.recorder = Some(recorder);
        inner.dirty = true;
        Ok(status)
    }

    /// Finishes the current recording and returns its final metadata.
    pub fn stop_recording(&self) -> Result<SessionMeta> {
        let (recorder, frames_lost) = {
            let mut inner = self.lock();
            let recorder = inner.recorder.take().ok_or_else(|| Error::Recording("no recording is running".into()))?;
            let frames_lost = inner.connection.as_ref().map_or(0, |c| c.session.stats().frames_lost);
            inner.dirty = true;
            (recorder, frames_lost)
        };
        // Joining the disk thread happens outside the lock.
        recorder.stop(RecordingState::Complete, frames_lost)
    }

    /// Orderly shutdown: stop the motor, close the recording, release the port.
    pub fn shutdown(&self) {
        self.estop();
        self.stop.store(true, Ordering::SeqCst);
        if let Some(worker) = self.worker.lock().unwrap_or_else(|p| p.into_inner()).take() {
            let _ = worker.join();
        }
        let mut inner = self.lock();
        if let Some(recorder) = inner.recorder.take() {
            let _ = recorder.stop(RecordingState::Interrupted, 0);
        }
        if let Some(connection) = inner.connection.take() {
            let _ = connection.session.disarm();
            connection.session.close();
        }
    }
}
