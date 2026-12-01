//! Tests against a fictional BlueDive database built on the fly with the real
//! BlueDive table definition: the reference log, plus BlueDive's own cases.
//! No personal data.

use std::path::PathBuf;

use chrono::NaiveDate;
use tempfile::TempDir;

use super::*;
use crate::conformance::reference;
use crate::divecomputer::tests::sp2;

const SCHEMA: &str = "
CREATE TABLE ZDIVE ( Z_PK INTEGER PRIMARY KEY, Z_ENT INTEGER, Z_OPT INTEGER, ZDIVENUMBER INTEGER, ZDURATION INTEGER, ZISDECOMPRESSIONDIVE INTEGER, ZISREPETITIVEDIVE INTEGER, ZRATING INTEGER, ZAIRTEMPERATURE FLOAT, ZAVERAGEDEPTH FLOAT, ZCNSPERCENTAGE FLOAT, ZEXITLATITUDE FLOAT, ZEXITLONGITUDE FLOAT, ZMAXDEPTH FLOAT, ZMAXTEMPERATURE FLOAT, ZMINTEMPERATURE FLOAT, ZSITEALTITUDE FLOAT, ZSITELATITUDE FLOAT, ZSITELONGITUDE FLOAT, ZTIMESTAMP TIMESTAMP, ZWATERTEMPERATURE FLOAT, ZWEIGHTS FLOAT, ZBOAT VARCHAR, ZBUDDIES VARCHAR, ZCOMPUTERNAME VARCHAR, ZCOMPUTERSERIALNUMBER VARCHAR, ZCURRENT VARCHAR, ZDECOMPRESSIONALGORITHM VARCHAR, ZDIVEMASTER VARCHAR, ZDIVEOPERATOR VARCHAR, ZDIVETYPES VARCHAR, ZDIVERNAME VARCHAR, ZENTRYTYPE VARCHAR, ZIDENTIFIER VARCHAR, ZIMPORTDISTANCEUNIT VARCHAR, ZIMPORTPRESSUREUNIT VARCHAR, ZIMPORTTEMPERATUREUNIT VARCHAR, ZIMPORTVOLUMEUNIT VARCHAR, ZIMPORTWEIGHTUNIT VARCHAR, ZLOCATION VARCHAR, ZNOTES VARCHAR, ZSITEBODYOFWATER VARCHAR, ZSITECOUNTRY VARCHAR, ZSITEDIFFICULTY VARCHAR, ZSITENAME VARCHAR, ZSITEWATERTYPE VARCHAR, ZSKIPPER VARCHAR, ZSOURCEIMPORT VARCHAR, ZSURFACECONDITIONS VARCHAR, ZSURFACEINTERVAL VARCHAR, ZTAGS VARCHAR, ZVISIBILITY VARCHAR, ZWEATHER VARCHAR, ZWIND VARCHAR, ZWINDDIRECTION VARCHAR, ZID BLOB, ZPHOTOSDATA BLOB, ZDECOSTOPSDATA BLOB, ZFINGERPRINTDATA BLOB, ZPROFILEDATA BLOB, ZRAWDIVECOMPUTERDATA BLOB, ZTANKSDATA BLOB , ZSURFACEPRESSURE FLOAT, ZDURATIONSECONDS INTEGER);
";

// The reference log (`crate::conformance::reference`) as BlueDive stores it.
// Starts and profiles are added by `reference_log`.
const REFERENCE: &str = r#"
INSERT INTO ZDIVE (Z_PK, ZID, ZDIVENUMBER, ZDURATION, ZDURATIONSECONDS, ZMAXDEPTH, ZIMPORTDISTANCEUNIT, ZMINTEMPERATURE, ZMAXTEMPERATURE, ZIMPORTTEMPERATUREUNIT, ZRATING, ZSITENAME, ZLOCATION, ZSITECOUNTRY, ZSITELATITUDE, ZSITELONGITUDE, ZDIVERNAME, ZNOTES) VALUES
  -- No profile, no raw download, no seconds.
  (1, x'00000000000000000000000000000100', 100, 32, NULL, 14.2, 'meters', 21.0, 21.0, '°c', 3,
   'Coral Garden', 'North Reef', 'Atlantis', 12.5, -45.25, 'Ada Coral', 'Night dive, lobsters everywhere'),
  -- Notes with Windows line breaks and spaces around.
  (2, x'00000000000000000000000000000101', 101, 43, 2550, 18.4, 'meters', 24.0, 26.0, '°c', 4,
   'Coral Garden', 'North Reef', 'Atlantis', 12.5, -45.25, 'Ada Coral',
   '  Turtle at the wall & a "reef" shark.' || char(13, 10) || 'Second line  '),
  -- Feet and Fahrenheit; rating 0 means unrated; blank notes; spaces around
  -- the diver's name.
  (3, x'00000000000000000000000000000102', 102, 35, 2100, 39.37, 'feet', 71.6, 73.4, '°f', 0,
   'Glacier Wall', 'Frostville', 'Atlantis', -64.125, -60.5, '  Ada Coral ', '  '),
  -- Entered by hand.
  (4, x'00000000000000000000000000000103', 103, 50, NULL, 20.0, 'meters', 27.0, 27.0, '°c', 2,
   'Shark Point / Bay', NULL, NULL, NULL, NULL, 'Max Lagoon', 'Entered' || char(10) || 'by hand'),
  -- No temperature; a blank place.
  (5, x'00000000000000000000000000000104', 104, 30, NULL, 15.0, 'meters', NULL, NULL, '°c', 0,
   'Lemuria / Sunken City / Temple', '', 'Lemuria', -8.25, 115.5, 'Ada Coral', NULL),
  -- No number, no diver, and BlueDive's texts for no site and no place.
  (6, x'00000000000000000000000000000105', NULL, 12, 720, 9.0, 'meters', -1.5, 0.0, '°c', 0,
   'SITE INCONNU', 'Inconnu', NULL, NULL, NULL, '  ', NULL),
  -- GPS 0/0 means none.
  (7, x'00000000000000000000000000000106', 106, 25, 1500, 8.0, 'meters', 28.0, 28.5, '°c', 0,
   'Pearl Bank', 'Oyster Town', NULL, 0, 0, 'Ada Coral', NULL),
  (8, x'00000000000000000000000000000107', 107, 20, 1200, 7.0, 'meters', 28.0, 28.0, '°c', 5,
   'Pearl Bank', 'Oyster Town', NULL, 0, 0, 'Max Lagoon', NULL),
  (9, x'00000000000000000000000000000108', 108, 64, 3840, 31.2, 'meters', 25.0, 27.0, '°c', 3,
   'Récif d''Émeraude', 'Île Verte', 'Atlantide', -20.5, 57.25, 'Ada Coral', 'Manta ray at 30 m — café afterwards.'),
  -- Only the exit's GPS, set below.
  (10, x'00000000000000000000000000000109', 109, 24, 1440, 16.0, 'meters', 25.0, 26.0, '°c', 0,
   '', NULL, NULL, NULL, NULL, 'Ada Coral', NULL);
UPDATE ZDIVE SET ZEXITLATITUDE = 25.0, ZEXITLONGITUDE = -77.5 WHERE ZDIVENUMBER = 109;
"#;

/// A database holding `sql`, in WAL mode like every SwiftData store, closed.
fn database(dir: &Path, sql: &str) -> PathBuf {
    let path = dir.join("default.store");
    let conn = Connection::open(&path).unwrap();
    conn.execute_batch("PRAGMA journal_mode = WAL;").unwrap();
    conn.execute_batch(SCHEMA).unwrap();
    conn.execute_batch(sql).unwrap();
    path
}

/// A start as BlueDive stores it: the instant `wall_clock` is in the
/// computer's time zone.
fn timestamp(wall_clock: NaiveDateTime) -> i64 {
    let local = Local.from_local_datetime(&wall_clock).earliest().unwrap();
    local.timestamp() - CORE_DATA_EPOCH
}

/// A stored item: the byte `01`, then `data`.
fn stored_item(data: &[u8]) -> Vec<u8> {
    [&[1], data].concat()
}

/// The reference log, for the conformance tests.
fn reference_log(dir: &Path) -> PathBuf {
    let path = database(dir, REFERENCE);
    let conn = Connection::open(&path).unwrap();
    for d in &reference::DIVES {
        let start: NaiveDateTime = d.start.parse().unwrap();
        let changed = conn
            .execute(
                "UPDATE ZDIVE SET ZTIMESTAMP = ?1 WHERE ZDIVENUMBER IS ?2",
                (timestamp(start), d.number),
            )
            .unwrap();
        assert_eq!(changed, 1, "dive {:?}", d.number);
        if d.profile.is_empty() {
            continue;
        }
        // Feet and Fahrenheit, as the dive's other values.
        let imperial = d.number == Some(102);
        let curve: Vec<_> = d
            .profile
            .iter()
            .map(|&(time_s, depth_m, temp_c)| {
                let (depth, temperature) = if imperial {
                    (depth_m / 0.3048, temp_c * 1.8 + 32.0)
                } else {
                    (depth_m, temp_c)
                };
                serde_json::json!({
                    "time": f64::from(time_s) / 60.0,
                    "depth": depth,
                    "temperature": temperature,
                })
            })
            .collect();
        conn.execute(
            "UPDATE ZDIVE SET ZCOMPUTERNAME = 'Sporasub SP2', ZRAWDIVECOMPUTERDATA = ?1,
                    ZPROFILEDATA = ?2
             WHERE ZDIVENUMBER IS ?3",
            (
                stored_item(&sp2(start)),
                stored_item(&serde_json::to_vec(&curve).unwrap()),
                d.number,
            ),
        )
        .unwrap();
    }
    // The dive computer's time wins over the one BlueDive shows.
    conn.execute_batch("UPDATE ZDIVE SET ZTIMESTAMP = ZTIMESTAMP + 3600 WHERE ZDIVENUMBER = 101;")
        .unwrap();
    path
}

/// BlueDive's run of the common tests: its copy of the reference log.
pub(crate) fn conformance() -> Vec<crate::conformance::Run> {
    vec![crate::conformance::Run {
        write_log: reference_log,
        open: |path| Ok(Box::new(BlueDive::open(path)?)),
        capabilities: Capabilities {
            temperature: true,
            rating: true,
            gps: true,
            profile: true,
            diver: true,
        },
        marks_invalid: false,
        unused_sites: false,
    }]
}

#[test]
fn passes_the_common_tests() {
    for run in conformance() {
        crate::conformance::check(&run);
    }
}

/// A log holding the dives `sql` inserts.
fn log(sql: &str) -> (TempDir, BlueDive) {
    let dir = TempDir::new().unwrap();
    let log = BlueDive::open(&database(dir.path(), sql)).unwrap();
    (dir, log)
}

/// The dives `sql` inserts, by number.
fn dives(sql: &str) -> Vec<Dive> {
    let (_dir, log) = log(sql);
    let mut dives = log.dives().unwrap();
    dives.sort_by_key(|d| d.number);
    dives
}

fn at(y: i32, mo: u32, d: u32, h: u32, mi: u32, s: u32) -> NaiveDateTime {
    NaiveDate::from_ymd_opt(y, mo, d)
        .unwrap()
        .and_hms_opt(h, mi, s)
        .unwrap()
}

/// Bytes as a SQL literal.
fn blob(bytes: &[u8]) -> String {
    let hex: String = bytes.iter().map(|b| format!("{b:02X}")).collect();
    format!("x'{hex}'")
}

fn assert_close(got: Option<f64>, expected: f64) {
    assert!(
        got.is_some_and(|v| (v - expected).abs() < 1e-9),
        "{got:?}, expected {expected}"
    );
}

#[test]
fn reads_a_full_dive() {
    let dir = TempDir::new().unwrap();
    let log = BlueDive::open(&reference_log(dir.path())).unwrap();
    let dives = log.dives().unwrap();
    let d = dives.iter().find(|d| d.number == Some(101)).unwrap();
    assert_eq!(d.id, "00000000000000000000000000000101");
    assert_eq!(d.start, at(2025, 6, 14, 9, 30, 0), "dive computer");
    assert_eq!(d.shown_start, Some(at(2025, 6, 14, 10, 30, 0)), "BlueDive");
    assert_eq!(d.end, at(2025, 6, 14, 10, 12, 30));
    let json = serde_json::to_value(d).unwrap();
    assert_eq!(json["shownStart"], "2025-06-14T10:30:00");
    let d = dives.iter().find(|d| d.number == Some(109)).unwrap();
    assert_eq!((d.start, d.shown_start), (at(2025, 6, 18, 15, 30, 0), None));
    assert_eq!(d.site.id.as_deref(), Some("[25.0,-77.5]"));
}

#[test]
fn shown_start_only_when_the_minute_differs() {
    let raw = blob(&stored_item(&sp2(at(2025, 6, 14, 9, 30, 0))));
    let shown_start = |shown: NaiveDateTime| {
        let dives = dives(&format!(
            "INSERT INTO ZDIVE (ZTIMESTAMP, ZCOMPUTERNAME, ZRAWDIVECOMPUTERDATA)
             VALUES ({}, 'Sporasub SP2', {raw})",
            timestamp(shown)
        ));
        assert_eq!(dives[0].start, at(2025, 6, 14, 9, 30, 0));
        dives[0].shown_start
    };
    let same_minute = at(2025, 6, 14, 9, 30, 20);
    assert_eq!(shown_start(same_minute), None);
    let minute_before = at(2025, 6, 14, 9, 29, 40);
    assert_eq!(shown_start(minute_before), Some(minute_before));
    let hour_later = at(2025, 6, 14, 10, 30, 0);
    assert_eq!(shown_start(hour_later), Some(hour_later));
    let day_later = at(2025, 6, 15, 9, 30, 0);
    assert_eq!(shown_start(day_later), Some(day_later));
}

#[test]
fn shown_in_summer_and_winter_time() {
    let shown = |utc: NaiveDateTime| {
        let core_data_s = (utc.and_utc().timestamp() - CORE_DATA_EPOCH) as f64;
        shown_by_bluedive(core_data_s, &chrono_tz::Europe::Zurich)
    };
    assert_eq!(
        shown(at(2025, 1, 15, 8, 0, 0)),
        at(2025, 1, 15, 9, 0, 0),
        "winter time"
    );
    assert_eq!(
        shown(at(2025, 7, 15, 8, 0, 0)),
        at(2025, 7, 15, 10, 0, 0),
        "summer time"
    );
}

#[test]
fn raw_data_that_does_not_decode_falls_back() {
    let shown = at(2025, 6, 14, 10, 30, 0);
    let good = sp2(at(2025, 6, 14, 9, 30, 0));
    let mut month_13 = good;
    month_13[3] = 13;
    let item = |data: &[u8]| blob(&stored_item(data));
    let cases = [
        ("truncated", "'Sporasub SP2'", item(&good[..20])),
        ("empty", "'Sporasub SP2'", item(&[])),
        ("impossible date", "'Sporasub SP2'", item(&month_13)),
        ("unknown computer", "'Acme Wonder 3000'", item(&good)),
        ("no computer", "NULL", item(&good)),
        ("unreliable clock", "'Uwatec Smart Pro'", item(&[0; 2048])),
        ("no leading byte", "'Sporasub SP2'", blob(&good)),
        (
            "another leading byte",
            "'Sporasub SP2'",
            blob(&[&[2], &good[..]].concat()),
        ),
        ("no data", "'Sporasub SP2'", "NULL".into()),
        // Last: the other dives are not touched.
        ("readable", "'Sporasub SP2'", item(&good)),
    ];
    let rows: Vec<_> = cases
        .iter()
        .enumerate()
        .map(|(i, (_, computer, raw))| format!("({i}, {}, {computer}, {raw})", timestamp(shown)))
        .collect();
    let dives = dives(&format!(
        "INSERT INTO ZDIVE (ZDIVENUMBER, ZTIMESTAMP, ZCOMPUTERNAME, ZRAWDIVECOMPUTERDATA)
         VALUES {}",
        rows.join(", ")
    ));
    assert_eq!(dives.len(), cases.len());
    let (readable, others) = dives.split_last().unwrap();
    for (d, (case, ..)) in others.iter().zip(&cases) {
        assert_eq!((d.start, d.shown_start), (shown, None), "{case}");
    }
    assert_eq!(readable.start, at(2025, 6, 14, 9, 30, 0));
    assert_eq!(readable.shown_start, Some(shown));
}

#[test]
fn seconds_that_disagree_with_minutes_are_ignored() {
    let dives = dives(
        "INSERT INTO ZDIVE (ZDIVENUMBER, ZTIMESTAMP, ZDURATION, ZDURATIONSECONDS) VALUES
           (1, 0, 42, 2549),
           (2, 0, 43, 2550),
           (3, 0, 42, 2550),
           (4, 0, 42, NULL),
           (5, 0, 0, 0),
           (6, 0, 0, 20)",
    );
    let durations: Vec<_> = dives.iter().map(|d| d.duration_s).collect();
    assert_eq!(durations, [2549, 2550, 2520, 2520, 0, 20]);
    for d in &dives {
        assert_eq!(
            d.end - d.start,
            chrono::Duration::seconds(d.duration_s.into())
        );
    }
}

#[test]
fn reads_each_dive_in_its_own_units() {
    let curve = blob(&stored_item(br#"[{"time":1,"depth":10,"temperature":50}]"#));
    let cases = [
        ("'feet'", "'°f'", 3.048, 10.0),
        ("'meters'", "'°c'", 10.0, 50.0),
        ("'feet'", "'°F'", 3.048, 10.0),
        ("'meters'", "'Fahrenheit'", 10.0, 10.0),
        ("'feet'", "'celsius'", 3.048, 50.0),
        ("'meters'", "'°K'", 10.0, -223.15),
        ("'meters'", "'kelvin'", 10.0, -223.15),
        ("'fathoms'", "'réaumur'", 10.0, 50.0),
        ("NULL", "NULL", 10.0, 50.0),
    ];
    for (distance, temperature, depth_m, temp_c) in cases {
        let (_dir, log) = log(&format!(
            "INSERT INTO ZDIVE (ZID, ZTIMESTAMP, ZMAXDEPTH, ZMINTEMPERATURE, ZMAXTEMPERATURE,
                                ZIMPORTDISTANCEUNIT, ZIMPORTTEMPERATUREUNIT, ZPROFILEDATA)
             VALUES (x'0A', 0, 10, 50, 50, {distance}, {temperature}, {curve})"
        ));
        let dives = log.dives().unwrap();
        assert_close(dives[0].max_depth_m, depth_m);
        assert_close(dives[0].temp_low_c, temp_c);
        assert_close(dives[0].temp_high_c, temp_c);
        let profile = log.profile("0A").unwrap();
        assert_close(Some(profile[0].depth_m), depth_m);
        assert_close(profile[0].temp_c, temp_c);
    }
}

#[test]
fn missing_values() {
    let dives = dives(
        "INSERT INTO ZDIVE (ZDIVENUMBER, ZTIMESTAMP, ZMAXDEPTH, ZRATING, ZDIVERNAME, ZNOTES) VALUES
           (1, 0, 0, 0, '  ', ' '),
           (2, 0, 12, 6, NULL, NULL),
           (3, 0, NULL, 5, ' Ada Coral ', ' Calm ')",
    );
    let values: Vec<_> = dives
        .iter()
        .map(|d| {
            let (diver, notes) = (d.diver.as_deref(), d.notes.as_deref());
            (d.max_depth_m, d.rating, diver, notes)
        })
        .collect();
    assert_eq!(
        values,
        [
            (None, None, None, None),
            (Some(12.0), None, None, None),
            (None, Some(5), Some("Ada Coral"), Some("Calm")),
        ]
    );
    assert_eq!((dives[0].temp_low_c, dives[0].temp_high_c), (None, None));
    assert_eq!(dives[0].site, Site::default());
}

#[test]
fn reads_the_curve_bluedive_stores() {
    let item = |json: &str| blob(&stored_item(json.as_bytes()));
    let curve = r#"[
        {"time": 1.5, "depth": 8, "temperature": 20, "tankPressure": 180.5},
        {"time": 0.1666, "depth": 2.5},
        {"time": 2, "depth": 0.5, "temperature": null}
    ]"#;
    let (_dir, log) = log(&format!(
        "INSERT INTO ZDIVE (ZDIVENUMBER, ZID, ZTIMESTAMP, ZPROFILEDATA) VALUES
           (1, x'01', 0, {}),
           (2, x'02', 0, {}),
           (3, x'03', 0, {}),
           (4, x'04', 0, {}),
           (5, x'05', 0, {}),
           (6, x'06', 0, NULL)",
        item(curve),
        item("[]"),
        item(r#"{"time": 1, "depth": 8}"#),
        item(r#"[{"time": 1"#),
        blob(curve.as_bytes()),
    ));
    let sample = |time_s, depth_m, temp_c| Sample {
        time_s,
        depth_m,
        temp_c,
    };
    assert_eq!(
        log.profile("01").unwrap(),
        [
            sample(10, 2.5, None),
            sample(90, 8.0, Some(20.0)),
            sample(120, 0.5, None),
        ]
    );
    let mut dives = log.dives().unwrap();
    dives.sort_by_key(|d| d.number);
    assert!(dives[0].has_profile);
    assert_eq!(dives.len(), 6);
    for d in &dives[1..] {
        assert!(!d.has_profile, "dive {:?}", d.number);
        assert_eq!(log.profile(&d.id).unwrap(), [], "dive {:?}", d.number);
    }
}

#[test]
fn unknown_site_in_every_language() {
    let texts = [
        ("Unknown site", "Unknown"),
        ("  SITE INCONNU ", "inconnu"),
        ("unbekannte tauchstelle", " Unbekannt "),
        ("PUNTO DE INMERSIÓN DESCONOCIDO", "DESCONOCIDO"),
        ("Onbekende Duikplaats", "onbekend"),
        ("Ukjent dykkested ", "UKJENT"),
    ];
    for (name, location) in texts {
        // Everything else known is kept.
        let site = sites::site(
            Some(name.into()),
            Some(location.into()),
            Some("Atlantis".into()),
            Some((12.5, -45.25)),
        );
        let place = (site.name, site.location, site.country.as_deref());
        assert_eq!(place, (None, None, Some("Atlantis")), "{name}");
        assert_eq!((site.lat, site.lon), (Some(12.5), Some(-45.25)), "{name}");

        let nothing = sites::site(Some(name.into()), Some(location.into()), None, None);
        assert_eq!(nothing, Site::default(), "{name}");

        // Each text is tested on its own.
        let no_name = sites::site(Some(name.into()), Some(" North Reef".into()), None, None);
        assert_eq!(no_name.name, None, "{name}");
        assert_eq!(no_name.location.as_deref(), Some("North Reef"), "{name}");
        let no_place = sites::site(
            Some("Coral Garden".into()),
            Some(location.into()),
            None,
            None,
        );
        assert_eq!(no_place.name.as_deref(), Some("Coral Garden"), "{name}");
        assert_eq!(no_place.location, None, "{location}");
    }
}

#[test]
fn a_dive_is_where_it_started_or_else_where_it_ended() {
    let dives = dives(
        "INSERT INTO ZDIVE (ZDIVENUMBER, ZTIMESTAMP, ZSITELATITUDE, ZSITELONGITUDE,
                            ZEXITLATITUDE, ZEXITLONGITUDE) VALUES
           (1, 0, 12.5, -45.25, 13.5, -46.25),
           (2, 0, 0, 0, 13.5, -46.25),
           (3, 0, 12.5, NULL, 13.5, -46.25),
           (4, 0, NULL, NULL, 13.5, -46.25),
           (5, 0, 0, 0, 0, 0),
           (6, 0, NULL, -45.25, 13.5, NULL),
           (7, 0, 0, -45.25, NULL, NULL)",
    );
    let positions: Vec<_> = dives.iter().map(|d| d.site.lat.zip(d.site.lon)).collect();
    let exit = Some((13.5, -46.25));
    assert_eq!(
        positions,
        [
            Some((12.5, -45.25)),
            exit,
            exit,
            exit,
            None,
            None,
            Some((0.0, -45.25)),
        ]
    );
}

#[test]
fn sites_come_from_dives() {
    let sql = "
        INSERT INTO ZDIVE (ZDIVENUMBER, ZTIMESTAMP, ZSITENAME, ZLOCATION, ZSITECOUNTRY,
                           ZSITELATITUDE, ZSITELONGITUDE) VALUES
          -- Three dives at one site: the GPS is the second one's, the most
          -- recent dive with one.
          (1, 1000, 'Coral Garden', 'North Reef', 'Atlantis', 12.5, -45.25),
          (2, 3000, ' Coral Garden ', 'North Reef', 'Atlantis', 12.75, -45.5),
          (3, 4000, 'Coral Garden', 'North Reef', 'Atlantis', NULL, NULL),
          (4, 2000, 'Coral Garden', 'North Reef', 'Atlantis', 12.25, -45.0),
          -- Other sites: another place, another country.
          (5, 5000, 'Coral Garden', 'South Reef', 'Atlantis', 1.5, 2.5),
          (6, 5000, 'Coral Garden', 'North Reef', 'Lemuria', NULL, NULL),
          -- No name: on their dives only.
          (7, 6000, 'Unknown site', 'North Reef', 'Atlantis', 3.5, 4.5),
          (8, 6000, NULL, NULL, NULL, 5.5, 6.5),
          (9, 6000, NULL, NULL, NULL, 5.5, 6.75),
          (10, 6000, NULL, NULL, NULL, NULL, NULL);";
    let (_dir, log) = log(sql);
    let mut sites = log.sites().unwrap();
    sites.sort_by(|a, b| (&a.location, &a.country).cmp(&(&b.location, &b.country)));
    let listed: Vec<_> = sites
        .iter()
        .map(|s| {
            assert_eq!(s.name.as_deref(), Some("Coral Garden"));
            let gps = s.lat.zip(s.lon);
            (s.location.as_deref(), s.country.as_deref(), gps)
        })
        .collect();
    assert_eq!(
        listed,
        [
            (Some("North Reef"), Some("Atlantis"), Some((12.75, -45.5))),
            (Some("North Reef"), Some("Lemuria"), None),
            (Some("South Reef"), Some("Atlantis"), Some((1.5, 2.5))),
        ]
    );
    // A dive keeps its own position.
    let mut dives = log.dives().unwrap();
    dives.sort_by_key(|d| d.number);
    assert_eq!(dives[0].site.lat, Some(12.5));
    assert_eq!(dives[2].site.lat, None);
    // One id per name, place and country, or per position alone.
    let ids: Vec<_> = dives.iter().map(|d| d.site.id.clone()).collect();
    assert_eq!(ids[0], sites[0].id);
    assert!(ids[..4].iter().all(|id| *id == ids[0]));
    let different: std::collections::BTreeSet<_> = ids[3..].iter().collect();
    assert_eq!(different.len(), 7);
    assert_eq!(ids[9], None);
}

#[test]
fn reads_dives_still_in_the_wal() {
    let dir = TempDir::new().unwrap();
    let path = database(
        dir.path(),
        "INSERT INTO ZDIVE (ZDIVENUMBER, ZTIMESTAMP) VALUES (1, 0);",
    );
    // BlueDive open: its last dive is still in the -wal file only.
    let bluedive = Connection::open(&path).unwrap();
    bluedive
        .execute_batch(
            "PRAGMA wal_autocheckpoint = 0;
             INSERT INTO ZDIVE (ZDIVENUMBER, ZTIMESTAMP) VALUES (2, 0);",
        )
        .unwrap();
    let log = BlueDive::open(&path).unwrap();
    let mut numbers: Vec<_> = log.dives().unwrap().iter().map(|d| d.number).collect();
    numbers.sort();
    assert_eq!(numbers, [Some(1), Some(2)]);
    drop(log);
    drop(bluedive);
}

#[test]
fn missing_file_and_wrong_file_are_reported() {
    let dir = TempDir::new().unwrap();
    let missing = dir.path().join("none.store");
    assert!(matches!(BlueDive::open(&missing), Err(Error::NotFound(_))));

    let other = dir.path().join("other.store");
    Connection::open(&other)
        .unwrap()
        .execute_batch("CREATE TABLE T (x);")
        .unwrap();
    assert!(matches!(BlueDive::open(&other), Err(Error::NotADiveLog(_))));
}
