# Vsee App Builder 0.7.25

## What changed

- Reports submitted after a USB/ADB startup failure now include the read-only USB and ADB state used by the builder's access check. This should identify which condition failed on affected V6 Plus firmware.
- The report preview explains this extra diagnostic data before a report is submitted. The Cloudflare receiver validates and retains only the listed fields.
- No app compatibility rules, templates, or USB startup behavior changed.

## Verification and limits

- Nine 0.7.24 `ADB_USB_CHECK_FAILED` submissions were compared: six had Heat Live 6.1.3 and three had 6.0.2. They shared one reported firmware fingerprint. All reported Heat Live compatibility checks passed. None contained the USB state needed to identify the cause. One additional 0.7.24 submission had `COMPATIBILITY_MATCHED` and did not report an error. Reports are not necessarily from distinct owners.
- Receiver tests passed (5/5). The integrated APK built with the expected signing identity, installed on the lab V6 Plus, matched all six originals, and saved six APKs on a repeat run with ADB still open.
- The first 0.7.25 export attempt on the lab box stopped at `IDENTITY_CHANGED`. Public 0.7.24 then exported six APKs, followed by a successful six-APK export with 0.7.25. The first failure remains unexplained.
- The affected newer firmware was not available for a device test. **This release does not claim to fix `ADB_USB_CHECK_FAILED`.** A new diagnostic report from an affected box is needed to select and validate a fix.

Builder APK SHA-256: `0be4c46de05bd84e69f8954afc373f46e3d02270532f6647b4e3db98fe530b25`.
