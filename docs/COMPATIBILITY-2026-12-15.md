# HeatVod 7.0.3 compatibility update

Catalog revision 6 adds the original HeatVod 7.0.3 found on a V6 Plus. The builder APK remains version 0.7.19. Owners receive this signed entry and its neutral unsigned template when they select **Check compatibility** with an Internet connection.

The original 7.0.3 APK has the same publisher certificate and ZIP entry names as 7.0.2. Its Android manifest, DEX code, baseline profile, and two `libgooglejni.so` files changed. The builder template carries those updated files while retaining the reviewed neutral profile placeholders and compatibility changes from the earlier template. The signed catalog records the exact original APK hash, payload fingerprint, template hash, entry count, and native placeholder checks.

The original HeatVod 7.0.3 opened to its populated home screen on the source V6 Plus. Catalog signature and template structure were verified locally. After the signed catalog was published, Builder 0.7.19 matched all six installed apps and exported HeatVod 7.0.3 alone to Downloads. The generated APK installed beside the original and opened to a populated VOD home screen on the source V6 Plus. The temporary test installation was removed; the exported file remains in Downloads, and the ADB connection stayed open.

Playback on another Android TV device was not tested for this update.
