//! Decoding of a dive computer's raw download with libdivecomputer.
//!
//! Dive-log applications (MacDive, BlueDive) keep the bytes the dive
//! computer sent. libdivecomputer turns them into a profile and a start time,
//! given the computer model. Approach proven in DiverCity (GH #297): MacDive
//! stores libdivecomputer-ready bytes, except Shearwater logs, which are kept
//! in their transport compression and must be expanded first.

use std::ffi::{CStr, c_void};
use std::ptr;

use chrono::{NaiveDate, NaiveDateTime};
use libdivecomputer_sys as dc;

use crate::profile::Sample;
use crate::{Error, Result};

/// A dive computer model known to libdivecomputer.
struct Descriptor {
    vendor: String,
    product: String,
    raw: *mut dc::dc_descriptor_t,
}

impl Descriptor {
    fn is_shearwater(&self) -> bool {
        self.vendor.eq_ignore_ascii_case("shearwater")
    }
}

/// The list of dive computers libdivecomputer can decode.
pub struct Catalog {
    context: *mut dc::dc_context_t,
    descriptors: Vec<Descriptor>,
}

/// One computer model chosen from the [`Catalog`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Model(usize);

impl Catalog {
    pub fn new() -> Result<Self> {
        let mut context = ptr::null_mut();
        // SAFETY: plain out-parameter calls; every pointer obtained here is
        // released in `Drop`.
        unsafe {
            if dc::dc_context_new(&mut context) != dc::DC_STATUS_SUCCESS {
                return Err(Error::Decoder(
                    "cannot create libdivecomputer context".into(),
                ));
            }
            let mut catalog = Catalog {
                context,
                descriptors: Vec::new(),
            };
            let mut iterator = ptr::null_mut();
            if dc::dc_descriptor_iterator_new(&mut iterator, context) != dc::DC_STATUS_SUCCESS {
                return Err(Error::Decoder("cannot list dive computers".into()));
            }
            loop {
                let mut raw: *mut dc::dc_descriptor_t = ptr::null_mut();
                if dc::dc_iterator_next(iterator, &mut raw as *mut _ as *mut c_void)
                    != dc::DC_STATUS_SUCCESS
                {
                    break;
                }
                let text = |p: *const std::ffi::c_char| {
                    if p.is_null() {
                        String::new()
                    } else {
                        CStr::from_ptr(p).to_string_lossy().into_owned()
                    }
                };
                catalog.descriptors.push(Descriptor {
                    vendor: text(dc::dc_descriptor_get_vendor(raw)),
                    product: text(dc::dc_descriptor_get_product(raw)),
                    raw,
                });
            }
            dc::dc_iterator_free(iterator);
            Ok(catalog)
        }
    }

    /// Finds the computer model from the name a dive log records, such as
    /// "Shearwater Perdix 2" or "Mares Puck Pro (#001)". Exact match first,
    /// then the most specific model of the same brand containing the name (or
    /// contained in it). `None` for "No Computer", a brand alone, or unknown.
    pub fn find(&self, computer: &str) -> Option<Model> {
        // Drop a trailing "(…)" annotation such as a serial or "(ios)".
        let name = match computer.find('(') {
            Some(i) => &computer[..i],
            None => computer,
        };
        let name = name.trim().to_lowercase();
        let (vendor, model) = name.split_once(' ')?;
        let model = model.trim();
        if model.is_empty() {
            return None;
        }
        let same_vendor = || {
            self.descriptors
                .iter()
                .enumerate()
                .filter(move |(_, d)| d.vendor.to_lowercase() == vendor)
        };
        if let Some((i, _)) = same_vendor().find(|(_, d)| d.product.to_lowercase() == model) {
            return Some(Model(i));
        }
        same_vendor()
            .filter(|(_, d)| {
                let product = d.product.to_lowercase();
                product.contains(model) || model.contains(&product)
            })
            .max_by_key(|(_, d)| d.product.len())
            .map(|(i, _)| Model(i))
    }

    /// "Vendor Product" of a model, for logs and tests.
    pub fn name(&self, model: Model) -> String {
        let d = &self.descriptors[model.0];
        format!("{} {}", d.vendor, d.product)
    }

    /// Decodes a raw dive download into profile samples, sorted by time.
    pub fn profile(&self, model: Model, raw: &[u8]) -> Result<Vec<Sample>> {
        let expanded;
        let data = if self.descriptors[model.0].is_shearwater() {
            expanded = shearwater_decompress(raw);
            expanded.as_deref().unwrap_or(raw)
        } else {
            raw
        };
        let parser = self.parser(model, data)?;
        let mut collector = Collector::default();
        // SAFETY: the parser is open; the callback only touches `collector`
        // through `userdata`.
        let status = unsafe {
            dc::dc_parser_samples_foreach(
                parser.0,
                Some(on_sample),
                &mut collector as *mut Collector as *mut c_void,
            )
        };
        if status != dc::DC_STATUS_SUCCESS {
            return Err(Error::Decoder(format!(
                "{} profile unreadable (status {status})",
                self.name(model)
            )));
        }
        let mut samples = collector.finish();
        samples.sort_by_key(|s| s.time_s);
        Ok(samples)
    }

    /// The wall-clock time the dive started at, as the computer recorded it.
    /// `None` when the raw download gives no possible date, or when the model
    /// has no reliable clock. Shearwater downloads are read as they are first:
    /// a log can hold both expanded and compressed ones.
    pub fn start_time(&self, model: Model, raw: &[u8]) -> Option<NaiveDateTime> {
        // The decoder of the Oceans S1 reads no data at all as 1970.
        if raw.is_empty() || !self.reliable_clock(model) {
            return None;
        }
        self.decoded_start_time(model, raw).or_else(|| {
            if !self.descriptors[model.0].is_shearwater() {
                return None;
            }
            self.decoded_start_time(model, &shearwater_decompress(raw)?)
        })
    }

    fn decoded_start_time(&self, model: Model, data: &[u8]) -> Option<NaiveDateTime> {
        let parser = self.parser(model, data).ok()?;
        let mut t = dc::dc_datetime_t::default();
        // SAFETY: the parser is open; `t` is a plain out-parameter.
        let status = unsafe { dc::dc_parser_get_datetime(parser.0, &mut t) };
        if status != dc::DC_STATUS_SUCCESS {
            return None;
        }
        let part = |value| u32::try_from(value).ok();
        NaiveDate::from_ymd_opt(t.year, part(t.month)?, part(t.day)?)?.and_hms_opt(
            part(t.hour)?,
            part(t.minute)?,
            part(t.second)?,
        )
    }

    /// Whether the decoder gives the time the computer recorded, rather than
    /// one completed with the time zone or the clock of the computer Dive Lens
    /// runs on.
    fn reliable_clock(&self, model: Model) -> bool {
        let raw = self.descriptors[model.0].raw;
        // SAFETY: the descriptor lives as long as the catalog.
        let (family, number) = unsafe {
            (
                dc::dc_descriptor_get_type(raw),
                dc::dc_descriptor_get_model(raw),
            )
        };
        match family {
            // Smart Pro, Smart Com, Smart Tec, Smart Z
            dc::DC_FAMILY_UWATEC_SMART => !matches!(number, 0x10 | 0x14 | 0x18 | 0x1C),
            dc::DC_FAMILY_UWATEC_ALADIN
            | dc::DC_FAMILY_UWATEC_MEMOMOUSE
            | dc::DC_FAMILY_REEFNET_SENSUS
            | dc::DC_FAMILY_REEFNET_SENSUSPRO
            | dc::DC_FAMILY_REEFNET_SENSUSULTRA
            | dc::DC_FAMILY_COCHRAN_COMMANDER
            | dc::DC_FAMILY_HALCYON_SYMBIOS
            | dc::DC_FAMILY_DIVESYSTEM_IDIVE => false,
            _ => true,
        }
    }

    /// Opens a raw download with the model's decoder.
    fn parser(&self, model: Model, data: &[u8]) -> Result<Parser> {
        let mut parser = ptr::null_mut();
        // SAFETY: the context and the descriptor live as long as the catalog;
        // the parser keeps its own copy of `data`.
        let status = unsafe {
            dc::dc_parser_new2(
                &mut parser,
                self.context,
                self.descriptors[model.0].raw,
                data.as_ptr(),
                data.len(),
            )
        };
        if status != dc::DC_STATUS_SUCCESS || parser.is_null() {
            return Err(Error::Decoder(format!(
                "{} data not recognised (status {status})",
                self.name(model)
            )));
        }
        Ok(Parser(parser))
    }
}

/// A parser opened by [`Catalog::parser`].
struct Parser(*mut dc::dc_parser_t);

impl Drop for Parser {
    fn drop(&mut self) {
        // SAFETY: the pointer comes from `dc_parser_new2` and is released
        // exactly once.
        unsafe {
            dc::dc_parser_destroy(self.0);
        }
    }
}

impl Drop for Catalog {
    fn drop(&mut self) {
        // SAFETY: each pointer was obtained from libdivecomputer and is
        // released exactly once.
        unsafe {
            for d in &self.descriptors {
                dc::dc_descriptor_free(d.raw);
            }
            dc::dc_context_free(self.context);
        }
    }
}

/// Samples arrive as a stream: a time, then the values recorded at that time.
#[derive(Default)]
struct Collector {
    samples: Vec<Sample>,
    current: Option<(u32, Option<f64>, Option<f64>)>,
}

impl Collector {
    fn flush(&mut self) {
        if let Some((time_s, Some(depth_m), temp_c)) = self.current.take() {
            self.samples.push(Sample {
                time_s,
                depth_m,
                temp_c,
            });
        }
    }

    fn finish(mut self) -> Vec<Sample> {
        self.flush();
        self.samples
    }
}

unsafe extern "C" fn on_sample(
    kind: dc::dc_sample_type_t,
    value: *const dc::dc_sample_value_t,
    userdata: *mut c_void,
) {
    // SAFETY: `userdata` is the `Collector` passed to
    // `dc_parser_samples_foreach`; `value` points to a union whose member for
    // `kind` starts at offset 0 (see libdivecomputer-sys).
    unsafe {
        let c = &mut *(userdata as *mut Collector);
        match kind {
            dc::DC_SAMPLE_TIME => {
                c.flush();
                let ms = *(value as *const u32);
                c.current = Some(((ms + 500) / 1000, None, None));
            }
            dc::DC_SAMPLE_DEPTH => {
                if let Some(cur) = c.current.as_mut() {
                    cur.1 = Some(*(value as *const f64));
                }
            }
            dc::DC_SAMPLE_TEMPERATURE => {
                if let Some(cur) = c.current.as_mut() {
                    cur.2 = Some(*(value as *const f64));
                }
            }
            _ => {}
        }
    }
}

/// Real Shearwater logs expand at most ~3x; beyond 32x it is not a dive log.
const MAX_EXPANSION: usize = 32;

/// Undoes Shearwater's transport compression: a stream of 9-bit values (bit 8
/// set = literal byte, 0 = end, otherwise a run of that many zero bytes),
/// then each byte XOR-ed with the one 32 bytes earlier. `None` when the data
/// is not in that form.
pub fn shearwater_decompress(data: &[u8]) -> Option<Vec<u8>> {
    let nbits = data.len() * 8;
    if nbits == 0 || !nbits.is_multiple_of(9) {
        return None;
    }
    let limit = data.len() * MAX_EXPANSION;
    let mut out = Vec::with_capacity(data.len() * 3);
    let mut offset = 0;
    while offset + 9 <= nbits {
        let byte = offset / 8;
        let bit = offset % 8;
        let hi = u32::from(data[byte]);
        let lo = u32::from(*data.get(byte + 1).unwrap_or(&0));
        let value = (((hi << 8) | lo) >> (16 - (bit + 9))) & 0x1FF;
        if value & 0x100 != 0 {
            out.push((value & 0xFF) as u8);
        } else if value == 0 {
            break;
        } else {
            if out.len() + value as usize > limit {
                return None;
            }
            out.resize(out.len() + value as usize, 0);
        }
        offset += 9;
    }
    if out.is_empty() {
        return None;
    }
    for i in 32..out.len() {
        out[i] ^= out[i - 32];
    }
    Some(out)
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use chrono::{Datelike, Timelike};

    /// Packs 9-bit values MSB-first, as Shearwater does.
    fn pack(values: &[u16]) -> Vec<u8> {
        let mut bits = Vec::new();
        for v in values {
            for b in (0..9).rev() {
                bits.push((v >> b) & 1 == 1);
            }
        }
        while bits.len() % 72 != 0 {
            bits.push(false); // pad with end-of-stream zeros to a 9-byte multiple
        }
        bits.chunks(8)
            .map(|c| c.iter().fold(0u8, |a, &b| (a << 1) | b as u8))
            .collect()
    }

    #[test]
    fn finds_computer_models() {
        let c = Catalog::new().unwrap();
        assert!(c.descriptors.len() > 100);
        let name = |s: &str| c.find(s).map(|m| c.name(m));
        assert_eq!(
            name("Shearwater Perdix 2").as_deref(),
            Some("Shearwater Perdix 2")
        );
        assert_eq!(name("Mares Genius").as_deref(), Some("Mares Genius"));
        assert_eq!(
            name("mares puck pro (#001)").as_deref(),
            Some("Mares Puck Pro")
        );
        assert_eq!(name("No Computer"), None);
        assert_eq!(name("Shearwater"), None);
        assert_eq!(name(""), None);
        assert_eq!(name("Acme Wonder 3000"), None);
    }

    #[test]
    fn garbage_is_an_error_not_a_crash() {
        let c = Catalog::new().unwrap();
        for computer in ["Mares Genius", "Shearwater Perdix 2", "Suunto D5"] {
            let m = c.find(computer).unwrap();
            for data in [&[][..], &[0u8; 3][..], &[0xFFu8; 64][..]] {
                if let Ok(p) = c.profile(m, data) {
                    assert!(p.len() < 10);
                }
            }
        }
    }

    #[test]
    fn shearwater_runs_literals_and_xor() {
        // Literal 1, 2, a run of 30 zeros, then 33 literal 7s.
        let mut values = vec![0x101, 0x102, 30];
        values.extend(std::iter::repeat_n(0x107, 33));
        let out = shearwater_decompress(&pack(&values)).unwrap();
        assert_eq!(out.len(), 65);
        // Before XOR: [1, 2, 0 x30, 7 x33]; byte 32 is XOR-ed with byte 0, and so on.
        assert_eq!(&out[..3], &[1, 2, 0]);
        assert_eq!(out[32], 7 ^ 1);
        assert_eq!(out[33], 7 ^ 2);
        assert_eq!(out[34], 7);
        assert_eq!(out[64], 1); // 7 ^ out[32] = 7 ^ (7 ^ 1)
    }

    #[test]
    fn shearwater_rejects_non_compressed_data() {
        assert_eq!(shearwater_decompress(&[]), None);
        assert_eq!(shearwater_decompress(&[1, 2, 3, 4]), None); // not a multiple of 9 bits
        assert_eq!(shearwater_decompress(&[0; 9]), None); // ends immediately
        // A run that would expand far beyond a real log.
        assert_eq!(shearwater_decompress(&pack(&[255; 8])), None);
    }

    /// 2025-06-14T09:30:00, the start of every fictional dive below.
    fn start() -> NaiveDateTime {
        NaiveDate::from_ymd_opt(2025, 6, 14)
            .unwrap()
            .and_hms_opt(9, 30, 0)
            .unwrap()
    }

    /// A Sporasub SP2 download: its header alone, with the start time.
    pub(crate) fn sp2(start: NaiveDateTime) -> [u8; 32] {
        let year = start.year() as u32 - 2000;
        let date = [start.day(), start.month(), year];
        let time = [start.second(), start.minute(), start.hour()];
        let mut raw = [0; 32];
        raw[2..5].copy_from_slice(&date.map(|part| part as u8));
        raw[5..8].copy_from_slice(&time.map(|part| part as u8));
        raw
    }

    /// An expanded Shearwater download: opening records 0 to 4 (the start time
    /// is in record 0), a few samples, closing records 0 to 4.
    fn shearwater() -> Vec<u8> {
        let seconds = u32::try_from(start().and_utc().timestamp()).unwrap();
        let types = [0x10, 0x11, 0x12, 0x13, 0x14]
            .into_iter()
            .chain([0x01; 8])
            .chain([0x20, 0x21, 0x22, 0x23, 0x24]);
        let mut raw = Vec::new();
        for (i, kind) in types.enumerate() {
            let mut record = [0; 32];
            record[0] = kind;
            record[2] = i as u8; // no two records alike
            if kind == 0x10 {
                record[12..16].copy_from_slice(&seconds.to_be_bytes());
            }
            raw.extend(record);
        }
        raw
    }

    /// The same bytes in Shearwater's transport compression.
    fn shearwater_compress(raw: &[u8]) -> Vec<u8> {
        let mut values = Vec::new();
        for (i, byte) in raw.iter().enumerate() {
            let byte = if i < 32 { *byte } else { byte ^ raw[i - 32] };
            match values.last_mut() {
                Some(run) if byte == 0 && *run < 0xFF => *run += 1,
                _ if byte == 0 => values.push(1),
                _ => values.push(0x100 | u16::from(byte)),
            }
        }
        pack(&values)
    }

    #[test]
    fn start_time_is_the_wall_clock_time_of_the_computer() {
        let c = Catalog::new().unwrap();
        let m = c.find("Sporasub SP2").unwrap();
        assert_eq!(c.start_time(m, &sp2(start())), Some(start()));
    }

    #[test]
    fn no_start_time_without_a_possible_date() {
        let c = Catalog::new().unwrap();
        let sp2_model = c.find("Sporasub SP2").unwrap();
        let mut month_13 = sp2(start());
        month_13[3] = 13;
        assert_eq!(c.start_time(sp2_model, &month_13), None);
        for m in (0..c.descriptors.len()).map(Model) {
            assert_eq!(c.start_time(m, &[]), None, "{}", c.name(m));
            assert_eq!(c.start_time(m, &[1, 2, 3]), None, "{}", c.name(m));
        }
    }

    #[test]
    fn no_start_time_from_a_clock_that_needs_this_computer() {
        let c = Catalog::new().unwrap();
        for computer in [
            "Shearwater Perdix 2",
            "Mares Genius",
            "Scubapro G2",
            "Scubapro Aladin A2",
            "Suunto D5",
        ] {
            let m = c.find(computer).unwrap();
            assert_eq!(c.name(m), computer);
            assert!(c.reliable_clock(m), "{computer}");
        }
        for computer in [
            "Uwatec Smart Pro",
            "Uwatec Smart Com",
            "Uwatec Smart Tec",
            "Uwatec Smart Z",
            "Uwatec Aladin Pro",
            "Uwatec Memomouse",
            "Reefnet Sensus",
            "Reefnet Sensus Pro",
            "Reefnet Sensus Ultra",
            "Cochran EMC-20H",
            "Halcyon Symbios Handset",
            "Ratio iDive Easy",
            "DiveSystem iDive Pro",
        ] {
            let m = c.find(computer).unwrap();
            assert_eq!(c.name(m), computer);
            assert!(!c.reliable_clock(m), "{computer}");
            // Bytes most of these decoders give a date for.
            assert_eq!(c.start_time(m, &[0; 2048]), None, "{computer}");
        }
    }

    #[test]
    fn shearwater_start_time_expanded_or_compressed() {
        let c = Catalog::new().unwrap();
        let m = c.find("Shearwater Perdix 2").unwrap();
        let raw = shearwater();
        // An expanded download whose length is also one of compressed data.
        assert!(raw.len().is_multiple_of(288));
        assert_eq!(c.start_time(m, &raw), Some(start()));
        let compressed = shearwater_compress(&raw);
        assert_eq!(shearwater_decompress(&compressed).as_ref(), Some(&raw));
        assert_eq!(c.start_time(m, &compressed), Some(start()));
    }
}
