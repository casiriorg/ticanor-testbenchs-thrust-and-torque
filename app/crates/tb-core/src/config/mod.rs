//! Defaults (compiled in from `defaults.json`) and persisted user settings.

pub mod defaults;
pub mod settings;

pub use defaults::{defaults, Defaults, LoadCellProfile, LOAD_CELL_OVERLOAD_RATIO};
pub use settings::{AppSettings, ChannelLoadCell, ColumnNaming, SafetyLimits, SettingsStore};
