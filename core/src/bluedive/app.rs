//! BlueDive as the app knows it besides its reader (see [`crate::apps`]).

use std::path::{Path, PathBuf};

use super::BlueDive;
use crate::Result;
use crate::apps::{
    Choose, DiveApp, Kept, Localized, Opened, Os, Places, Preference, PreferenceValue, Preferences,
    Problem, Texts,
};
use crate::tags::{DepthUnit, TempUnit, Units};

/// Standard location of the database, relative to the home folder.
const DEFAULT_RELATIVE_PATH: &str = "Library/Group Containers/group.app.bluedive.universal/Library/Application Support/default.store";

pub static APP: DiveApp = DiveApp {
    id: "blueDive",
    name: "BlueDive",
    systems: &[Os::MacOs],
    standard_location,
    choose: Choose {
        file: Some(&["store"]),
        folder: false,
    },
    open,
    preferences: Preferences {
        mac_domain: Some("app.bluedive.universal"),
        windows_key: None,
        units,
    },
    offsets_file: "clock-offsets-bluedive.json",
    texts: Localized {
        en: Texts {
            log: "BlueDive database",
            log_hint: "BlueDive's standard location unless you choose another. Only read, never modified.",
            reading: "Reading the database…",
            read: &[("database", "Valid database · {dives} · {sites}")],
            file_type: "BlueDive database",
            locate: Some("Locate the database…"),
            problems: &[
                (
                    "notFound",
                    Problem {
                        title: "BlueDive database not found",
                        text: "There is no database at this location. BlueDive creates it the first time it opens on this Mac.",
                    },
                ),
                (
                    "notADiveLog",
                    Problem {
                        title: "This is not a BlueDive database",
                        text: "Choose the default.store file.",
                    },
                ),
                (
                    "database",
                    Problem {
                        title: "The BlueDive database could not be read",
                        text: "Try again in a moment.",
                    },
                ),
                (
                    "accessDenied",
                    Problem {
                        title: "macOS does not allow access to BlueDive",
                        text: "In System Settings › Privacy & Security › Files & Folders, turn on both BlueDive lines under Dive Lens, then reopen Dive Lens.",
                    },
                ),
            ],
        },
        fr: Texts {
            log: "Base BlueDive",
            log_hint: "Emplacement standard de BlueDive, sauf si vous en choisissez un autre. Lue sans jamais être modifiée.",
            reading: "Lecture de la base…",
            read: &[("database", "Base valide · {dives} · {sites}")],
            file_type: "Base BlueDive",
            locate: Some("Localiser la base…"),
            problems: &[
                (
                    "notFound",
                    Problem {
                        title: "Base BlueDive introuvable",
                        text: "Aucune base à l'emplacement indiqué. BlueDive la crée à sa première ouverture sur ce Mac.",
                    },
                ),
                (
                    "notADiveLog",
                    Problem {
                        title: "Ce fichier n'est pas une base BlueDive",
                        text: "Choisissez le fichier default.store.",
                    },
                ),
                (
                    "database",
                    Problem {
                        title: "Impossible de lire la base BlueDive",
                        text: "Réessayez dans un instant.",
                    },
                ),
                (
                    "accessDenied",
                    Problem {
                        title: "macOS n'autorise pas l'accès à BlueDive",
                        text: "Dans Réglages Système › Confidentialité et sécurité › Fichiers et dossiers, activez les deux lignes BlueDive sous Dive Lens, puis rouvrez Dive Lens.",
                    },
                ),
            ],
        },
        de: Texts {
            log: "BlueDive-Datenbank",
            log_hint: "Standardspeicherort von BlueDive, sofern Sie keinen anderen wählen. Wird nur gelesen, nie verändert.",
            reading: "Datenbank wird gelesen…",
            read: &[("database", "Gültige Datenbank · {dives} · {sites}")],
            file_type: "BlueDive-Datenbank",
            locate: Some("Datenbank suchen…"),
            problems: &[
                (
                    "notFound",
                    Problem {
                        title: "BlueDive-Datenbank nicht gefunden",
                        text: "An diesem Ort gibt es keine Datenbank. BlueDive legt sie beim ersten Öffnen auf diesem Mac an.",
                    },
                ),
                (
                    "notADiveLog",
                    Problem {
                        title: "Das ist keine BlueDive-Datenbank",
                        text: "Wählen Sie die Datei default.store.",
                    },
                ),
                (
                    "database",
                    Problem {
                        title: "Die BlueDive-Datenbank konnte nicht gelesen werden",
                        text: "Versuchen Sie es gleich noch einmal.",
                    },
                ),
                (
                    "accessDenied",
                    Problem {
                        title: "macOS erlaubt den Zugriff auf BlueDive nicht",
                        text: "Aktivieren Sie in Systemeinstellungen › Datenschutz & Sicherheit › Dateien & Ordner beide BlueDive-Zeilen unter Dive Lens und öffnen Sie Dive Lens erneut.",
                    },
                ),
            ],
        },
    },
    #[cfg(test)]
    conformance: super::tests::conformance,
};

/// `~/Library/Group Containers/group.app.bluedive.universal/Library/Application Support/default.store`.
fn standard_location(places: &Places) -> Option<PathBuf> {
    places.home.map(|home| home.join(DEFAULT_RELATIVE_PATH))
}

/// The database, opened for one request: it is read in place, never kept.
fn open(path: &Path, _: &Kept) -> Result<Opened> {
    Ok(Opened {
        log: Box::new(BlueDive::open(path)?),
        format: "database",
    })
}

/// BlueDive's `depthUnit` and `temperatureUnit` preferences, kept as text.
fn units(value: &PreferenceValue<'_>) -> Units {
    let text = |key| value(key).and_then(|p: Preference| p.text().map(str::to_owned));
    preference_units(
        text("depthUnit").as_deref(),
        text("temperatureUnit").as_deref(),
    )
}

/// Feet for `feet`, else metres. Fahrenheit for `fahrenheit`, else °C
/// (kelvin included: Dive Lens shows no kelvins).
fn preference_units(depth: Option<&str>, temperature: Option<&str>) -> Units {
    Units {
        depth: match depth {
            Some("feet") => DepthUnit::Feet,
            _ => DepthUnit::Metres,
        },
        temp: match temperature {
            Some("fahrenheit") => TempUnit::Fahrenheit,
            _ => TempUnit::Celsius,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const METRIC: Units = Units {
        depth: DepthUnit::Metres,
        temp: TempUnit::Celsius,
    };

    fn read(entries: &[(&str, &str)]) -> Units {
        let value = |key: &str| {
            entries
                .iter()
                .find(|(k, _)| *k == key)
                .map(|(_, v)| Preference::Text((*v).into()))
        };
        (APP.preferences.units)(&value)
    }

    #[test]
    fn preference_values() {
        assert_eq!(
            read(&[("depthUnit", "feet"), ("temperatureUnit", "fahrenheit")]),
            Units {
                depth: DepthUnit::Feet,
                temp: TempUnit::Fahrenheit
            }
        );
        assert_eq!(
            read(&[("depthUnit", "meters"), ("temperatureUnit", "celsius")]),
            METRIC
        );
        assert_eq!(
            read(&[("depthUnit", "feet"), ("temperatureUnit", "celsius")]),
            Units {
                depth: DepthUnit::Feet,
                temp: TempUnit::Celsius
            },
            "the two are separate"
        );
        assert_eq!(read(&[("temperatureUnit", "kelvin")]), METRIC, "kelvin");
        assert_eq!(read(&[]), METRIC, "absent");
        assert_eq!(
            read(&[("depthUnit", "fathoms"), ("temperatureUnit", "rankine")]),
            METRIC,
            "anything else"
        );
        let number = |_: &str| Some(Preference::Number(1));
        assert_eq!((APP.preferences.units)(&number), METRIC, "not text");
    }
}
