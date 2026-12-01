//! BlueDive reader (SwiftData, an SQLite database, macOS).
//!
//! - Start: the dive computer's wall clock, decoded with libdivecomputer from
//!   the raw download BlueDive keeps (`ZRAWDIVECOMPUTERDATA`). BlueDive itself
//!   stores an instant (`ZTIMESTAMP`, seconds since 2001-01-01 00:00 UTC) and
//!   shows it in the Mac's time zone: that time is used only when the raw
//!   download gives none.
//! - Profile: the one BlueDive stores (`ZPROFILEDATA`, JSON).
//! - Units: each dive names those its values and its profile are stored in.
//! - Sites: BlueDive keeps no list of them (see `sites`).
//! - Missing values: depth 0, rating 0, GPS 0/0, BlueDive's texts for an
//!   unknown site or place.
//! - Read-only: the database and its `-wal` file are never changed (see
//!   `sqlite::open_read_only`).

use std::path::Path;

use chrono::{DateTime, Local, NaiveDateTime, TimeZone, Timelike};
use rusqlite::{Connection, OptionalExtension, Row};
use serde::Deserialize;

use crate::divecomputer::Catalog;
use crate::model::{Capabilities, Dive, DiveSource, Site, clean_notes, non_empty};
use crate::profile::Sample;
use crate::sqlite::{self, CORE_DATA_EPOCH};
use crate::{Error, Result};

mod app;
mod sites;

pub use app::APP;

pub struct BlueDive {
    conn: Connection,
    computers: Catalog,
}

impl BlueDive {
    /// Opens the database read-only. BlueDive may stay open meanwhile. The
    /// database and its `-wal` file are never changed; while BlueDive is open,
    /// SQLite updates its `-shm` index, as for any reader.
    pub fn open(path: &Path) -> Result<Self> {
        let conn = sqlite::open_read_only(path, &["ZDIVE"])?;
        Ok(Self {
            conn,
            computers: Catalog::new()?,
        })
    }
}

/// The wall clock BlueDive shows for an instant (`ZTIMESTAMP`), in `zone`.
/// Never rounded up, so that the minute is the one shown.
fn shown_by_bluedive<Tz: TimeZone>(core_data_s: f64, zone: &Tz) -> NaiveDateTime {
    let secs = core_data_s.floor() as i64 + CORE_DATA_EPOCH;
    DateTime::from_timestamp(secs, 0)
        .unwrap_or_default()
        .with_timezone(zone)
        .naive_local()
}

/// A stored item: the byte `01`, then the data. Anything else is none.
fn stored<'a>(r: &'a Row, column: &str) -> rusqlite::Result<Option<&'a [u8]>> {
    let item = r.get_ref(column)?.as_blob_or_null().ok().flatten();
    Ok(item.and_then(|bytes| bytes.strip_prefix(&[1])))
}

/// BlueDive uses its seconds only when they agree with its minutes.
fn duration_s(minutes: i64, seconds: Option<i64>) -> u32 {
    let duration = seconds
        .filter(|s| *s > 0 && (s + 30) / 60 == minutes)
        .unwrap_or(minutes * 60);
    u32::try_from(duration).unwrap_or(0)
}

/// The units a dive's values and profile are stored in. Anything BlueDive does
/// not name otherwise is in metres and °C.
struct Units {
    distance: Option<String>,
    temperature: Option<String>,
}

impl Units {
    fn from_row(r: &Row) -> rusqlite::Result<Self> {
        let temperature: Option<String> = r.get("ZIMPORTTEMPERATUREUNIT")?;
        Ok(Self {
            distance: r.get("ZIMPORTDISTANCEUNIT")?,
            temperature: temperature.map(|t| t.to_lowercase()),
        })
    }

    fn metres(&self, depth: f64) -> f64 {
        match self.distance.as_deref() {
            Some("feet") => depth * 0.3048,
            _ => depth,
        }
    }

    fn celsius(&self, temperature: f64) -> f64 {
        match self.temperature.as_deref() {
            Some("°f" | "fahrenheit") => (temperature - 32.0) * 5.0 / 9.0,
            Some("°k" | "kelvin") => temperature - 273.15,
            _ => temperature,
        }
    }
}

/// One point of a stored profile, in the dive's units.
#[derive(Deserialize)]
struct Point {
    /// Minutes since the start of the dive.
    time: f64,
    depth: f64,
    temperature: Option<f64>,
}

/// The stored profile, sorted by time; none when it cannot be read.
fn samples(r: &Row, units: &Units) -> rusqlite::Result<Vec<Sample>> {
    let points: Vec<Point> = stored(r, "ZPROFILEDATA")?
        .and_then(|json| serde_json::from_slice(json).ok())
        .unwrap_or_default();
    let mut samples: Vec<_> = points
        .into_iter()
        .map(|p| Sample {
            time_s: (p.time * 60.0).round() as u32,
            depth_m: units.metres(p.depth),
            temp_c: p.temperature.map(|t| units.celsius(t)),
        })
        .collect();
    samples.sort_by_key(|s| s.time_s);
    Ok(samples)
}

fn dive_from_row(r: &Row, computers: &Catalog) -> rusqlite::Result<Dive> {
    let shown = shown_by_bluedive(r.get("ZTIMESTAMP")?, &Local);
    let computer: Option<String> = r.get("ZCOMPUTERNAME")?;
    let start = computer
        .and_then(|c| computers.find(&c))
        .zip(stored(r, "ZRAWDIVECOMPUTERDATA")?)
        .and_then(|(model, raw)| computers.start_time(model, raw))
        .unwrap_or(shown);
    let minute = |t: NaiveDateTime| (t.date(), t.hour(), t.minute());
    let duration_s = duration_s(
        r.get::<_, Option<i64>>("ZDURATION")?.unwrap_or(0),
        r.get("ZDURATIONSECONDS")?,
    );
    let units = Units::from_row(r)?;
    let celsius = |t: Option<f64>| t.map(|t| units.celsius(t));
    let gps = sites::position(r.get("ZSITELATITUDE")?, r.get("ZSITELONGITUDE")?).or(
        sites::position(r.get("ZEXITLATITUDE")?, r.get("ZEXITLONGITUDE")?),
    );
    Ok(Dive {
        id: r.get("id")?,
        number: r
            .get::<_, Option<i64>>("ZDIVENUMBER")?
            .and_then(|n| u32::try_from(n).ok()),
        start,
        shown_start: (minute(shown) != minute(start)).then_some(shown),
        end: start + chrono::Duration::seconds(i64::from(duration_s)),
        duration_s,
        max_depth_m: r
            .get::<_, Option<f64>>("ZMAXDEPTH")?
            .filter(|d| *d > 0.0)
            .map(|d| units.metres(d)),
        temp_high_c: celsius(r.get("ZMAXTEMPERATURE")?),
        temp_low_c: celsius(r.get("ZMINTEMPERATURE")?),
        rating: r
            .get::<_, Option<i64>>("ZRATING")?
            .and_then(|v| u8::try_from(v).ok())
            .filter(|v| (1..=5).contains(v)),
        site: sites::site(
            r.get("ZSITENAME")?,
            r.get("ZLOCATION")?,
            r.get("ZSITECOUNTRY")?,
            gps,
        ),
        has_profile: !samples(r, &units)?.is_empty(),
        invalid: false,
        notes: clean_notes(r.get("ZNOTES")?),
        diver: non_empty(r.get("ZDIVERNAME")?),
    })
}

impl DiveSource for BlueDive {
    fn capabilities(&self) -> Capabilities {
        Capabilities {
            temperature: true,
            rating: true,
            gps: true,
            profile: true,
            diver: true,
        }
    }

    fn dives(&self) -> Result<Vec<Dive>> {
        let mut stmt = self.conn.prepare(
            "SELECT hex(ZID) AS id, ZDIVENUMBER, ZTIMESTAMP, ZDURATION, ZDURATIONSECONDS,
                    ZMAXDEPTH, ZMINTEMPERATURE, ZMAXTEMPERATURE, ZIMPORTDISTANCEUNIT,
                    ZIMPORTTEMPERATUREUNIT, ZRATING, ZNOTES, ZDIVERNAME,
                    ZSITENAME, ZLOCATION, ZSITECOUNTRY, ZSITELATITUDE, ZSITELONGITUDE,
                    ZEXITLATITUDE, ZEXITLONGITUDE, ZCOMPUTERNAME, ZRAWDIVECOMPUTERDATA,
                    ZPROFILEDATA
             FROM ZDIVE",
        )?;
        let dives = stmt
            .query_map([], |r| dive_from_row(r, &self.computers))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(dives)
    }

    fn profile(&self, dive_id: &str) -> Result<Vec<Sample>> {
        self.conn
            .query_row(
                "SELECT ZPROFILEDATA, ZIMPORTDISTANCEUNIT, ZIMPORTTEMPERATUREUNIT
                 FROM ZDIVE WHERE hex(ZID) = ?1",
                [dive_id],
                |r| samples(r, &Units::from_row(r)?),
            )
            .optional()?
            .ok_or_else(|| Error::UnknownDive(dive_id.to_string()))
    }

    fn sites(&self) -> Result<Vec<Site>> {
        Ok(sites::of_dives(self.dives()?))
    }
}

#[cfg(test)]
pub(crate) mod tests;
