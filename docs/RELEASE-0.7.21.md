# Vsee App Builder 0.7.21

## What changed

- Added reviewed neutral templates and signed compatibility entries for original Heat Live 6.1.3 and HeatVod 7.0.5. The builder still checks each original APK's exact package, version, publisher signature, size, and content fingerprint.
- Added a second compatibility catalog signing key. Version 0.7.21 trusts both the original and replacement keys. Earlier builders cannot read catalog revision 7, so owners need this installer for these two updates.
- Kept app selection, the six-app export flow, and use of an already open root ADB session.

## Verification on a V6 Plus

- The two originals came from the owner's V6 Plus. Both retained the previous publisher certificate. Their exact hashes were recorded in catalog revision 7.
- The neutral templates compiled, passed ZIP integrity and placeholder checks, and contained no owner profile values. The new catalog signature and the previous catalog signature were verified independently.
- Builder 0.7.21 installed on the V6 Plus, matched all six installed originals, and saved six generated APKs in Downloads while the ADB port stayed open.
- Generated Heat Live 6.1.3 and HeatVod 7.0.5 passed Android signature and package checks. HeatVod installed beside the original and opened a populated home screen. Heat Live reached its main activity but displayed a black screen; the original Heat Live also displayed a black screen on this box during the same test. The temporary test installations were removed.

Playback on another device was not tested. This release verifies builder matching and export on the source V6 Plus, not playback of the new live app on a different device. Prior reports of live apps stalling on a Google TV Streamer remain unresolved.

Builder APK SHA-256: `28d414cd6ddc13542a2e8b36e4b333fd22d1e5cb5a7eb55cbfab77f1f45591db`.
