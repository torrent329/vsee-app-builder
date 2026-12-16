# Vsee App Builder 0.7.20

## What changed

- Published a new installer download with version 0.7.20 (`versionCode` 27).
- The signed compatibility catalog now recognizes the original HeatVod 7.0.3. Select **Check compatibility** while online to load its reviewed neutral template. The other supported versions remain available.
- Kept the existing selective build flow and the ability to use an already open root ADB session.

## Verification

- Catalog revision 6 and the HeatVod 7.0.3 template were published in this repository before this installer release.
- On the source V6 Plus, builder 0.7.19 fetched that update, matched all six installed originals, and exported HeatVod 7.0.3. The generated app installed beside the original and opened a populated VOD home screen. The temporary installation was removed; ADB stayed open.
- The 0.7.20 installer passed local build, relay, signature, and package checks. Its version increment is the only Android source change from 0.7.19.

The 0.7.20 installer has not been run on a V6 yet. Playback on a separate device remains untested for HeatVod 7.0.3. Earlier reports of live apps staying on “Receiving Data” have not been resolved by this release.

Builder APK SHA-256: `19e41b073721ada47d3ed5a0ce1e17de8bbaf9157c1bf05dba5846ecfcd47a84`.
