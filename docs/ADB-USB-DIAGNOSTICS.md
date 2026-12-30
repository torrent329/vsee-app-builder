# USB ADB startup investigation

Version 0.7.24 accepts the newer V6 Plus firmware fingerprints reported by owners, but some owners then receive `ADB_USB_CHECK_FAILED` when they choose **Make APKs**. Their submitted reports show that the original Heat Live compatibility checks pass. The existing report format does not include the USB and ADB state inspected at the failure point, so those reports do not identify the exact cause.

This branch adds a bounded, read-only `adb_access_checks` section to reports for that error and updates the Cloudflare receiver to validate and retain it. The client records the values used by the startup check: `ro.debuggable`, `init.svc.adbd`, `sys.usb.config`, `sys.usb.state`, `persist.adb.tls_server.enable`, the global `adb_enabled` setting, and whether the USB ADB endpoint exists. It does not change the ADB startup behavior.

The receiver tests pass and an integrated 0.7.25 diagnostic APK builds with the expected relay and signing identity. This branch has **not** been deployed or released. The newer firmware is not connected to the lab, and the USB startup failure has not been reproduced there. The public latest release remains 0.7.24. A report from an affected box running this diagnostic build is needed to choose and verify a fix.
