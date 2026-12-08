//! Choosing an update among the releases published on GitHub: betas are
//! offered only when the diver ticked the box, and a beta can always go back
//! to the latest stable version.

// Nothing calls this module until the update check uses it (next task).
#![expect(dead_code, reason = "used by the update check, next task")]

use serde::Deserialize;

/// A release as GitHub's list gives it; other fields are ignored.
#[derive(Debug, Clone, Deserialize)]
pub struct Release {
    pub tag_name: String,
    pub draft: bool,
}

/// What a check found among the published releases.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Choice {
    /// Newer than this copy: any (beta box ticked) or stable only.
    pub offered: Option<semver::Version>,
    /// This copy is a beta: the latest stable, when older than it.
    pub back: Option<semver::Version>,
}

pub const LIST_URL: &str = "https://api.github.com/repos/Ventrilok/divelens/releases?per_page=30";
/// Replaces `LIST_URL`, to try against a local server.
pub const LIST_VARIABLE: &str = "DIVELENS_RELEASES_URL";

/// The version a release tag names (`v2.3.0`); drafts and other tags give none.
fn version(release: &Release) -> Option<semver::Version> {
    if release.draft {
        return None;
    }
    semver::Version::parse(release.tag_name.strip_prefix('v')?).ok()
}

/// The version to offer (betas only when `beta`) and, for a beta, the stable
/// version it can go back to.
pub fn choose(current: &semver::Version, releases: &[Release], beta: bool) -> Choice {
    let versions: Vec<semver::Version> = releases.iter().filter_map(version).collect();
    let offered = versions
        .iter()
        .filter(|v| *v > current && (beta || v.pre.is_empty()))
        .max()
        .cloned();
    // The latest stable version overall, kept only when older than this beta:
    // a newer one is offered, not a way back.
    let back = if current.pre.is_empty() {
        None
    } else {
        versions
            .iter()
            .filter(|v| v.pre.is_empty())
            .max()
            .filter(|v| *v < current)
            .cloned()
    };
    Choice { offered, back }
}

/// Where the update manifest of a release is published.
pub fn manifest_url(version: &semver::Version) -> String {
    format!("https://github.com/Ventrilok/divelens/releases/download/v{version}/latest.json")
}

/// The published releases, newest first, as GitHub lists them.
pub async fn published() -> Result<Vec<Release>, reqwest::Error> {
    // The updater installs this provider too; reqwest has none of its own.
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        let _ = rustls::crypto::ring::default_provider().install_default();
    }
    let url = std::env::var(LIST_VARIABLE).unwrap_or_else(|_| LIST_URL.to_string());
    reqwest::Client::new()
        .get(url)
        .header("User-Agent", "DiveLens")
        .send()
        .await?
        .error_for_status()?
        .json()
        .await
}

#[cfg(test)]
mod tests {
    use super::*;

    fn r(tag: &str) -> Release {
        Release {
            tag_name: tag.into(),
            draft: false,
        }
    }

    fn v(s: &str) -> semver::Version {
        semver::Version::parse(s).unwrap()
    }

    fn list(tags: &[&str]) -> Vec<Release> {
        tags.iter().map(|t| r(t)).collect()
    }

    #[test]
    fn stable_copy_without_the_box_gets_no_beta() {
        let l = list(&["v2.3.0-beta.1", "v2.2.0", "v2.1.1"]);
        assert_eq!(choose(&v("2.2.0"), &l, false), Choice::default());
    }

    #[test]
    fn the_box_offers_the_latest_beta() {
        let l = list(&["v2.3.0-beta.1", "v2.2.0", "v2.1.1"]);
        let c = choose(&v("2.2.0"), &l, true);
        assert_eq!(c.offered, Some(v("2.3.0-beta.1")));
        assert_eq!(c.back, None);
    }

    #[test]
    fn a_beta_gets_the_next_beta_and_a_way_back() {
        let l = list(&["v2.3.0-beta.2", "v2.3.0-beta.1", "v2.2.0"]);
        let c = choose(&v("2.3.0-beta.1"), &l, true);
        assert_eq!(c.offered, Some(v("2.3.0-beta.2")));
        assert_eq!(c.back, Some(v("2.2.0")));
        let c = choose(&v("2.3.0-beta.1"), &l, false);
        assert_eq!(c.offered, None);
        assert_eq!(c.back, Some(v("2.2.0")));
    }

    #[test]
    fn the_final_version_reaches_its_betas() {
        let l = list(&["v2.3.0", "v2.3.0-beta.2", "v2.2.0"]);
        for b in [true, false] {
            let c = choose(&v("2.3.0-beta.2"), &l, b);
            assert_eq!(c.offered, Some(v("2.3.0")));
            assert_eq!(c.back, None);
        }
    }

    #[test]
    fn a_correction_is_the_way_back() {
        let l = list(&["v2.2.1", "v2.3.0-beta.1", "v2.2.0"]);
        let c = choose(&v("2.3.0-beta.1"), &l, false);
        assert_eq!(c.back, Some(v("2.2.1")));
    }

    #[test]
    fn labels_compare_by_number() {
        let l = list(&["v2.3.0-beta.10"]);
        let c = choose(&v("2.3.0-beta.9"), &l, true);
        assert_eq!(c.offered, Some(v("2.3.0-beta.10")));
    }

    #[test]
    fn drafts_and_odd_tags_are_ignored() {
        let mut l = list(&["latest", "2.4.0", "v2.x"]);
        l.push(Release {
            tag_name: "v9.0.0".into(),
            draft: true,
        });
        assert_eq!(choose(&v("2.2.0"), &l, true), Choice::default());
        assert_eq!(choose(&v("2.2.0"), &[], true), Choice::default());
    }

    #[test]
    fn reads_github_s_list() {
        let json = r#"[
            {"tag_name": "v2.3.0-beta.1", "draft": false, "prerelease": true,
             "name": "Dive Lens 2.3.0-beta.1", "assets": [{"name": "latest.json"}]},
            {"tag_name": "v2.2.0", "draft": false, "prerelease": false,
             "name": "Dive Lens 2.2.0", "assets": []}
        ]"#;
        let l = serde_json::from_str::<Vec<Release>>(json).unwrap();
        assert_eq!(l.len(), 2);
        assert_eq!(l[0].tag_name, "v2.3.0-beta.1");
        assert!(!l[1].draft);
    }

    #[test]
    fn manifest_url_points_at_the_release_file() {
        assert_eq!(
            manifest_url(&v("2.3.0-beta.1")),
            "https://github.com/Ventrilok/divelens/releases/download/v2.3.0-beta.1/latest.json"
        );
    }
}
