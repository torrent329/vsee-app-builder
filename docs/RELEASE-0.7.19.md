# Vsee App Builder 0.7.19

## What changed

- Added a signed compatibility entry and neutral template for the original HeatVod 7.0.2 APK found on a V6 Plus.
- The version number advances to 0.7.19. App selection and the existing signed update check continue to work as before.

## Verification

- Checked the original HeatVod 7.0.2 package version, publisher certificate, ZIP payload, and changed app and native files against the last supported HeatVod version.
- Verified the revision 5 catalog signature against the builder's public key. The new template has neutral profile placeholders and matching native hashes.
- On the source V6 Plus, the builder matched all six installed originals and exported only HeatVod 7.0.2 to Downloads. The generated APK passed Android signature verification, installed, and opened the HeatVod home screen with catalog artwork. The temporary test app was removed afterward; ADB stayed open.

Playback on a separate Android TV device has **not** been tested for this update. Earlier reports about live apps staying on “Receiving Data” are separate and remain unresolved.
