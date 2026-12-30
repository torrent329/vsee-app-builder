# USB ADB startup investigation

Version 0.7.24 accepts the newer V6 Plus firmware fingerprints reported by owners, but some owners then receive `ADB_USB_CHECK_FAILED` when they choose **Make APKs**. Their submitted reports show that the original Heat Live compatibility checks pass. The existing report format does not include the USB and ADB state inspected at the failure point, so those reports do not identify the exact cause.

Version 0.7.25 adds a bounded, read-only `adb_access_checks` section to reports for that error and updates the Cloudflare receiver to validate and retain it. The client records the values used by the startup check: `ro.debuggable`, `init.svc.adbd`, `sys.usb.config`, `sys.usb.state`, `persist.adb.tls_server.enable`, the global `adb_enabled` setting, and whether the USB ADB endpoint exists. It does not change the ADB startup behavior.

The receiver tests pass and an integrated 0.7.25 diagnostic APK builds with the expected relay and signing identity. The reporting Worker was deployed as version `36fadb7e-face-4c7d-b74d-065487ce884b`. On the lab V6 Plus, 0.7.25 matched and saved all six APKs on a repeat run while ADB stayed open. Its first export attempt stopped at `IDENTITY_CHANGED`; public 0.7.24 then saved all six, and the 0.7.25 repeat also saved all six. That first failure was not reproduced or explained.

The newer firmware is not connected to the lab, and the USB startup failure has not been reproduced there. This update collects the missing diagnostics; it does not change USB startup or fix `ADB_USB_CHECK_FAILED`. A report from an affected box running 0.7.25 is needed to choose and verify a fix.
