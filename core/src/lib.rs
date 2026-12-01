//! DiveLens core: the common dive format shared by every dive-log reader,
//! the readers themselves, and the per-photo computations
//! (depth / temperature / elapsed time).
//!
//! A new reader starts from a copy of the example reader in
//! `core/src/skeleton.rs`, built only with the tests.
//!
//! This crate has no UI or Tauri dependency so it can be tested on every
//! platform in CI.

pub mod apps;
pub mod bluedive;
pub mod collections;
#[cfg(test)]
mod conformance;
pub mod divecomputer;
pub mod error;
pub mod macdive;
pub mod model;
pub mod profile;
#[cfg(test)]
mod skeleton;
mod sqlite;
pub mod subsurface;
pub mod tags;

pub use error::{Error, Result};
pub use model::{Capabilities, Dive, DiveSource, Site};

/// Version of the core library.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
