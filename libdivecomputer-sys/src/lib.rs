//! Raw declarations for the part of libdivecomputer DiveLens uses: listing
//! supported dive computers and parsing a stored dive into samples and a
//! start time.
//! See `third_party/libdivecomputer/include/libdivecomputer/*.h`.
#![allow(non_camel_case_types)]

use std::ffi::{c_char, c_int, c_uint, c_void};

pub type dc_status_t = c_int;
pub const DC_STATUS_SUCCESS: dc_status_t = 0;
pub const DC_STATUS_DONE: dc_status_t = 1;

/// `dc_sample_type_t` values used by DiveLens.
pub type dc_sample_type_t = c_uint;
pub const DC_SAMPLE_TIME: dc_sample_type_t = 0;
pub const DC_SAMPLE_DEPTH: dc_sample_type_t = 1;
pub const DC_SAMPLE_TEMPERATURE: dc_sample_type_t = 3;

/// `dc_family_t` values used by DiveLens.
pub type dc_family_t = c_uint;
pub const DC_FAMILY_REEFNET_SENSUS: dc_family_t = 2 << 16;
pub const DC_FAMILY_REEFNET_SENSUSPRO: dc_family_t = DC_FAMILY_REEFNET_SENSUS + 1;
pub const DC_FAMILY_REEFNET_SENSUSULTRA: dc_family_t = DC_FAMILY_REEFNET_SENSUS + 2;
pub const DC_FAMILY_UWATEC_ALADIN: dc_family_t = 3 << 16;
pub const DC_FAMILY_UWATEC_MEMOMOUSE: dc_family_t = DC_FAMILY_UWATEC_ALADIN + 1;
pub const DC_FAMILY_UWATEC_SMART: dc_family_t = DC_FAMILY_UWATEC_ALADIN + 2;
pub const DC_FAMILY_DIVESYSTEM_IDIVE: dc_family_t = 13 << 16;
pub const DC_FAMILY_COCHRAN_COMMANDER: dc_family_t = 14 << 16;
pub const DC_FAMILY_HALCYON_SYMBIOS: dc_family_t = 24 << 16;

/// A date and time; `timezone` is an offset from UTC in seconds, or `INT_MIN`
/// when unknown.
#[repr(C)]
#[derive(Default)]
pub struct dc_datetime_t {
    pub year: c_int,
    pub month: c_int,
    pub day: c_int,
    pub hour: c_int,
    pub minute: c_int,
    pub second: c_int,
    pub timezone: c_int,
}

#[repr(C)]
pub struct dc_context_t {
    _private: [u8; 0],
}
#[repr(C)]
pub struct dc_descriptor_t {
    _private: [u8; 0],
}
#[repr(C)]
pub struct dc_iterator_t {
    _private: [u8; 0],
}
#[repr(C)]
pub struct dc_parser_t {
    _private: [u8; 0],
}

/// `dc_sample_value_t` is a C union. Every member DiveLens reads starts at
/// offset 0: `time` is an `unsigned int` (milliseconds), `depth` (metres) and
/// `temperature` (°C) are doubles. Read them through the pointer with the
/// matching type only.
pub type dc_sample_value_t = c_void;

pub type dc_sample_callback_t = Option<
    unsafe extern "C" fn(
        kind: dc_sample_type_t,
        value: *const dc_sample_value_t,
        userdata: *mut c_void,
    ),
>;

unsafe extern "C" {
    pub fn dc_context_new(context: *mut *mut dc_context_t) -> dc_status_t;
    pub fn dc_context_free(context: *mut dc_context_t) -> dc_status_t;

    pub fn dc_descriptor_iterator_new(
        iterator: *mut *mut dc_iterator_t,
        context: *mut dc_context_t,
    ) -> dc_status_t;
    pub fn dc_iterator_next(iterator: *mut dc_iterator_t, item: *mut c_void) -> dc_status_t;
    pub fn dc_iterator_free(iterator: *mut dc_iterator_t) -> dc_status_t;
    pub fn dc_descriptor_free(descriptor: *mut dc_descriptor_t);
    pub fn dc_descriptor_get_vendor(descriptor: *const dc_descriptor_t) -> *const c_char;
    pub fn dc_descriptor_get_product(descriptor: *const dc_descriptor_t) -> *const c_char;
    pub fn dc_descriptor_get_type(descriptor: *const dc_descriptor_t) -> dc_family_t;
    pub fn dc_descriptor_get_model(descriptor: *const dc_descriptor_t) -> c_uint;

    pub fn dc_parser_new2(
        parser: *mut *mut dc_parser_t,
        context: *mut dc_context_t,
        descriptor: *mut dc_descriptor_t,
        data: *const u8,
        size: usize,
    ) -> dc_status_t;
    pub fn dc_parser_get_datetime(
        parser: *mut dc_parser_t,
        datetime: *mut dc_datetime_t,
    ) -> dc_status_t;
    pub fn dc_parser_samples_foreach(
        parser: *mut dc_parser_t,
        callback: dc_sample_callback_t,
        userdata: *mut c_void,
    ) -> dc_status_t;
    pub fn dc_parser_destroy(parser: *mut dc_parser_t) -> dc_status_t;
}
