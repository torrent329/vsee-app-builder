# Vsee App Builder 0.7.24

## What changed

- Added two exact V6 Plus firmware fingerprints seen in compatibility reports. Previously, the builder stopped before reading the original Heat Live APK and displayed **V6 NOT SUPPORTED** on these firmware builds.
- Kept the existing checks for V6 Plus model, vendor service, original Heat Live publisher signature, installed APK hash or content hash, and app version. The signed compatibility catalog and neutral templates are unchanged.
- Increased the installer version to 0.7.24 (`versionCode` 31).

## Verification and limits

- Thirteen submitted diagnostics showed the same firmware gate failure. The reported Heat Live 6.1.3 APK hash and publisher signature matched the original installed on the maintainer's V6 Plus. The reported Heat Live 6.0.2 hash matches catalog revision 7.
- The 0.7.24 APK compiled, passed Android signature verification, installed over 0.7.23 on the maintainer's V6 Plus, and matched all six installed originals. Its ADB connection remained open.
- That lab box has the previously supported firmware. The two newly added firmware variants were identified from submitted reports, not tested on a connected box. Owners with those variants should run **Check compatibility** and report any remaining error through the builder.
- Export and playback on the newly added firmware variants have not yet been verified. Separate-device playback remains outside this compatibility check.

Builder APK SHA-256: `d12aa77f2abe74b30c37b1ef4f73751cc653da4b482d8c4ff3733a68031e084a`.
