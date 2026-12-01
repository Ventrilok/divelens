//! Whose dives are shown: a log can hold several divers, the window shows
//! one at a time.

use divelens_core::Dive;
use serde::Serialize;

/// A diver of the log and how many dives are theirs (those without a diver not counted).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Diver {
    pub name: String,
    pub dives: usize,
}

/// What the window gets: the divers, who is in service, and their dives.
#[derive(Debug, Clone)]
pub struct Shown {
    /// Divers who have dives, sorted by name.
    pub divers: Vec<Diver>,
    /// The diver in service; `None` when the log has no diver, or when one must be chosen.
    pub diver: Option<String>,
    /// Several divers and none in service: one must be chosen, no dive is given.
    pub choose: bool,
    /// Every dive of the log, whoever dived it.
    pub total: usize,
    /// The dives shown, in the log's order.
    pub dives: Vec<Dive>,
}

/// Decides whose dives are shown. The chosen diver is in service if they
/// have dives in this log, else the log's only diver, else none (one must be
/// chosen). Dives without a diver always come along, except while one must
/// be chosen.
pub fn show(dives: Vec<Dive>, chosen: Option<&str>) -> Shown {
    let total = dives.len();
    let mut divers: Vec<Diver> = Vec::new();
    for name in dives.iter().filter_map(|d| d.diver.as_deref()) {
        match divers.iter_mut().find(|d| d.name == name) {
            Some(diver) => diver.dives += 1,
            None => divers.push(Diver {
                name: name.to_string(),
                dives: 1,
            }),
        }
    }
    divers.sort_by(|a, b| a.name.cmp(&b.name));

    let in_service = match chosen {
        Some(name) if divers.iter().any(|d| d.name == name) => Some(name.to_string()),
        _ if divers.len() == 1 => Some(divers[0].name.clone()),
        _ => None,
    };
    let choose = in_service.is_none() && !divers.is_empty();
    let dives = if choose {
        Vec::new()
    } else {
        dives
            .into_iter()
            .filter(|d| d.diver.is_none() || d.diver == in_service)
            .collect()
    };
    Shown {
        divers,
        diver: in_service,
        choose,
        total,
        dives,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dive(id: &str, diver: Option<&str>) -> Dive {
        let start = chrono::NaiveDate::from_ymd_opt(2025, 12, 31)
            .unwrap()
            .and_hms_opt(7, 14, 0)
            .unwrap();
        Dive {
            id: id.into(),
            number: None,
            start,
            shown_start: None,
            end: start + chrono::Duration::seconds(2100),
            duration_s: 2100,
            max_depth_m: None,
            temp_high_c: None,
            temp_low_c: None,
            rating: None,
            site: divelens_core::Site::default(),
            has_profile: false,
            invalid: false,
            notes: None,
            diver: diver.map(Into::into),
        }
    }

    fn ids(shown: &Shown) -> Vec<&str> {
        shown.dives.iter().map(|d| d.id.as_str()).collect()
    }

    #[test]
    fn chosen_diver() {
        let log = vec![
            dive("a1", Some("Ada")),
            dive("n1", None),
            dive("m1", Some("Max")),
            dive("a2", Some("Ada")),
        ];
        let shown = show(log, Some("Ada"));
        assert_eq!(shown.diver.as_deref(), Some("Ada"));
        assert!(!shown.choose);
        assert_eq!(shown.total, 4);
        // The log's order is kept; the dive without a diver comes along.
        assert_eq!(ids(&shown), ["a1", "n1", "a2"]);
        assert_eq!(
            shown.divers,
            [
                Diver {
                    name: "Ada".into(),
                    dives: 2
                },
                Diver {
                    name: "Max".into(),
                    dives: 1
                },
            ]
        );
    }

    #[test]
    fn only_diver() {
        let log = vec![
            dive("a1", Some("Ada")),
            dive("n1", None),
            dive("a2", Some("Ada")),
        ];
        let shown = show(log, None);
        assert_eq!(shown.diver.as_deref(), Some("Ada"));
        assert!(!shown.choose);
        assert_eq!(ids(&shown), ["a1", "n1", "a2"]);
    }

    #[test]
    fn no_diver() {
        let shown = show(vec![dive("n1", None), dive("n2", None)], Some("Ada"));
        assert_eq!(shown.diver, None);
        assert!(!shown.choose);
        assert_eq!(ids(&shown), ["n1", "n2"]);
        assert!(shown.divers.is_empty());
    }

    #[test]
    fn several_none_chosen() {
        let log = vec![
            dive("m1", Some("Max")),
            dive("a1", Some("Ada")),
            dive("n1", None),
            dive("m2", Some("Max")),
        ];
        let shown = show(log, None);
        assert_eq!(shown.diver, None);
        assert!(shown.choose);
        assert!(shown.dives.is_empty());
        assert_eq!(shown.total, 4);
        // Two dives of the same name are one diver.
        assert_eq!(
            shown.divers,
            [
                Diver {
                    name: "Ada".into(),
                    dives: 1
                },
                Diver {
                    name: "Max".into(),
                    dives: 2
                },
            ]
        );
    }

    #[test]
    fn chosen_gone() {
        let log = vec![dive("m1", Some("Max")), dive("a1", Some("Ada"))];
        let shown = show(log, Some("Zoé"));
        assert!(shown.choose);
        assert!(shown.dives.is_empty());
        assert_eq!(shown.divers[0].name, "Ada");
        assert_eq!(shown.divers[1].name, "Max");
    }

    #[test]
    fn chosen_gone_one_left() {
        let log = vec![dive("a1", Some("Ada")), dive("n1", None)];
        let shown = show(log, Some("Zoé"));
        assert_eq!(shown.diver.as_deref(), Some("Ada"));
        assert!(!shown.choose);
        assert_eq!(ids(&shown), ["a1", "n1"]);
    }
}
