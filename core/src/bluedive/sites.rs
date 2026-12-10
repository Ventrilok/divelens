//! BlueDive's sites. It keeps no list of them: each dive holds the name, place,
//! country and position of its own.

use std::cmp::Reverse;
use std::collections::BTreeMap;

use serde_json::json;

use crate::model::{Dive, Site, non_empty};

/// What BlueDive writes, in its six languages, for a dive without a site.
const UNKNOWN_SITES: [&str; 6] = [
    "unknown site",
    "site inconnu",
    "unbekannte tauchstelle",
    "punto de inmersión desconocido",
    "onbekende duikplaats",
    "ukjent dykkested",
];

/// What it writes for a place it does not know.
const UNKNOWN_LOCATIONS: [&str; 6] = [
    "unknown",
    "inconnu",
    "unbekannt",
    "desconocido",
    "onbekend",
    "ukjent",
];

fn known(text: Option<String>, unknown: &[&str]) -> Option<String> {
    non_empty(text).filter(|t| !unknown.contains(&t.to_lowercase().as_str()))
}

/// A position has both coordinates; 0/0 is none.
pub(super) fn position(lat: Option<f64>, lon: Option<f64>) -> Option<(f64, f64)> {
    lat.zip(lon).filter(|gps| *gps != (0.0, 0.0))
}

/// Site of a dive. Its id comes from its name, place and country, or from its
/// position when there is nothing else.
pub(super) fn site(
    name: Option<String>,
    location: Option<String>,
    country: Option<String>,
    gps: Option<(f64, f64)>,
) -> Site {
    let name = known(name, &UNKNOWN_SITES);
    let location = known(location, &UNKNOWN_LOCATIONS);
    let country = non_empty(country);
    let id = match (&name, &location, &country) {
        (None, None, None) => gps.map(|gps| json!(gps).to_string()),
        described => Some(json!(described).to_string()),
    };
    Site {
        id,
        name,
        location,
        country,
        lat: gps.map(|(lat, _)| lat),
        lon: gps.map(|(_, lon)| lon),
    }
}

/// The named sites of `dives`, each with the position of its most recent dive
/// that has one.
pub(super) fn of_dives(mut dives: Vec<Dive>) -> Vec<Site> {
    dives.sort_by_key(|d| Reverse(d.start));
    let mut sites = BTreeMap::new();
    for site in dives.into_iter().map(|d| d.site) {
        if site.name.is_none() {
            continue;
        }
        let listed: &mut Site = sites.entry(site.id.clone()).or_insert_with(|| site.clone());
        if listed.lat.is_none() {
            (listed.lat, listed.lon) = (site.lat, site.lon);
        }
    }
    sites.into_values().collect()
}
