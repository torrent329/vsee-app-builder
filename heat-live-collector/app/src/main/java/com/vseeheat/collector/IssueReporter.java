package com.vseeheat.collector;

import android.content.ContentValues;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.NoSuchAlgorithmException;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/** A bounded, owner-reviewed technical report. Never reads app data or credentials. */
final class IssueReporter {
    static final String ENDPOINT =
            "https://vsee-builder-reports.torrent329.workers.dev/issue";
    private static final int MAX_REPORT_BYTES = 12 * 1024;
    private static final String[] PACKAGES = {
            "com.google.heatlive", "com.google.heatvod", "com.google.heatvodultra",
            "com.google.heatlivebackup", "com.google.liveultra", "com.google.liveultraplus"
    };

    private IssueReporter() {}

    static JSONObject collect(Context context, String stage) throws JSONException {
        JSONObject report = new JSONObject();
        report.put("schema", 1);
        report.put("report_id", UUID.randomUUID().toString());
        report.put("builder_version", safe(version(context), 32));
        report.put("error_stage", safe(stage, 96));
        report.put("manufacturer", safe(Build.MANUFACTURER, 96));
        report.put("model", safe(Build.MODEL, 96));
        report.put("firmware_fingerprint", safe(Build.FINGERPRINT, 256));
        report.put("android_release", safe(Build.VERSION.RELEASE, 32));
        report.put("android_sdk", Build.VERSION.SDK_INT);

        HeatLiveGate.Result live = HeatLiveGate.inspect(context);
        JSONObject gates = new JSONObject();
        gates.put("device_matches", live.deviceMatches);
        gates.put("firmware_matches", live.firmwareMatches);
        gates.put("original_found", live.originalFound);
        gates.put("version_matches", live.versionMatches);
        gates.put("signer_matches", live.signerMatches);
        gates.put("single_apk", live.singleApk);
        gates.put("apk_readable", live.apkReadable);
        gates.put("apk_matches", live.apkMatches);
        gates.put("payload_matches", live.payloadMatches);
        gates.put("vendor_service_matches", live.vendorServiceMatches);
        gates.put("owner_user", live.ownerUser);
        report.put("heat_live_checks", gates);

        JSONArray apps = new JSONArray();
        for (String packageName : PACKAGES) apps.put(inspectPackage(context, packageName));
        report.put("original_apps", apps);
        if (stage != null && stage.startsWith("ADB_") && stage.endsWith("_FAILED")) {
            report.put("adb_access_checks", inspectAdbAccess(context));
        }
        return report;
    }

    /** Read-only state used by the startup check; no device identifiers or app data. */
    private static JSONObject inspectAdbAccess(Context context) throws JSONException {
        JSONObject state = new JSONObject();
        state.put("ro_debuggable", property("ro.debuggable"));
        state.put("adbd_service", property("init.svc.adbd"));
        state.put("usb_config", property("sys.usb.config"));
        state.put("usb_state", property("sys.usb.state"));
        state.put("wireless_adb", property("persist.adb.tls_server.enable"));
        state.put("adb_tcp_port", property("service.adb.tcp.port"));
        state.put("persist_adb_tcp_port", property("persist.adb.tcp.port"));
        state.put("usb_configfs", property("sys.usb.configfs"));
        state.put("build_type", property("ro.build.type"));
        state.put("app_uid_is_system", android.os.Process.myUid()
                == android.os.Process.SYSTEM_UID);
        state.put("app_is_system_package", (context.getApplicationInfo().flags
                & ApplicationInfo.FLAG_SYSTEM) != 0);
        state.put("usb_adb_endpoint_present", new File("/dev/usb-ffs/adb/ep0").exists());
        try {
            String setting = Settings.Global.getString(context.getContentResolver(),
                    "adb_enabled");
            state.put("adb_enabled", simpleValue(setting));
        } catch (RuntimeException unavailable) {
            state.put("adb_enabled", "unavailable");
        }
        return state;
    }

    private static String property(String key) {
        Process process = null;
        try {
            process = new ProcessBuilder("/system/bin/getprop", key).start();
            if (!process.waitFor(2, TimeUnit.SECONDS) || process.exitValue() != 0) {
                return "unavailable";
            }
            byte[] output = process.getInputStream().readNBytes(128);
            return simpleValue(new String(output, StandardCharsets.UTF_8).trim());
        } catch (Exception unavailable) {
            return "unavailable";
        } finally {
            if (process != null) process.destroy();
        }
    }

    private static String simpleValue(String value) {
        if (value == null || value.isEmpty()) return "empty";
        if (value.length() > 64) return "other";
        for (int index = 0; index < value.length(); index++) {
            char ch = value.charAt(index);
            if (!(ch >= 'a' && ch <= 'z') && !(ch >= 'A' && ch <= 'Z')
                    && !(ch >= '0' && ch <= '9') && "_.,:+-=".indexOf(ch) < 0) {
                return "other";
            }
        }
        return value;
    }

    private static JSONObject inspectPackage(Context context, String packageName)
            throws JSONException {
        JSONObject app = new JSONObject();
        app.put("package", packageName);
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(packageName,
                    PackageManager.GET_SIGNING_CERTIFICATES);
            app.put("installed", true);
            app.put("version", safe(info.versionName, 32));
            app.put("version_code", info.getLongVersionCode());
            Signature[] signers = info.signingInfo == null ? null
                    : info.signingInfo.getApkContentsSigners();
            if (signers != null && signers.length == 1) {
                app.put("signer_sha256", HeatLiveGate.sha256(signers[0].toByteArray()));
            }
            ApplicationInfo installed = info.applicationInfo;
            if (installed != null && installed.sourceDir != null
                    && (installed.splitSourceDirs == null
                    || installed.splitSourceDirs.length == 0)) {
                File apk = new File(installed.sourceDir);
                long size = apk.length();
                if (size > 0 && size <= HeatLiveGate.MAX_APK_BYTES) {
                    app.put("apk_bytes", size);
                    byte[] hash = HeatLiveGate.hashFile(apk);
                    if (hash != null) app.put("apk_sha256", HeatLiveGate.toHex(hash));
                }
            }
        } catch (PackageManager.NameNotFoundException missing) {
            app.put("installed", false);
        } catch (NoSuchAlgorithmException | RuntimeException ignored) {
            app.put("read_error", true);
        }
        return app;
    }

    static String saveToDownloads(Context context, JSONObject report) throws IOException {
        byte[] data = bytes(report);
        String name = "Vsee-Builder-Issue-" + report.optString("report_id", "unknown") + ".json";
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, name);
            values.put(MediaStore.Downloads.MIME_TYPE, "application/json");
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            android.net.Uri uri = context.getContentResolver().insert(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IOException("Downloads unavailable");
            try (OutputStream out = context.getContentResolver().openOutputStream(uri)) {
                if (out == null) throw new IOException("Downloads unavailable");
                out.write(data);
            } catch (IOException error) {
                context.getContentResolver().delete(uri, null, null);
                throw error;
            }
            return name;
        }
        File folder = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (folder == null || (!folder.exists() && !folder.mkdirs())) {
            throw new IOException("Downloads unavailable");
        }
        try (OutputStream out = new FileOutputStream(new File(folder, name))) {
            out.write(data);
        }
        return name + " (app Downloads)";
    }

    static void upload(JSONObject report) throws IOException {
        byte[] data = bytes(report);
        HttpURLConnection connection = (HttpURLConnection) new URL(ENDPOINT).openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setRequestMethod("POST");
        connection.setConnectTimeout(6000);
        connection.setReadTimeout(6000);
        connection.setDoOutput(true);
        connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
        connection.setRequestProperty("X-Builder-Report-Protocol", "2");
        connection.setFixedLengthStreamingMode(data.length);
        try {
            try (OutputStream out = connection.getOutputStream()) { out.write(data); }
            int status = connection.getResponseCode();
            if (status != 201) throw new IOException("Report server returned " + status);
        } finally {
            connection.disconnect();
        }
    }

    private static byte[] bytes(JSONObject report) throws IOException {
        byte[] data = report.toString().getBytes(StandardCharsets.UTF_8);
        if (data.length > MAX_REPORT_BYTES) throw new IOException("Report is too large");
        return data;
    }

    private static String version(Context context) {
        try {
            return context.getPackageManager().getPackageInfo(context.getPackageName(), 0)
                    .versionName;
        } catch (PackageManager.NameNotFoundException ignored) {
            return "unknown";
        }
    }

    private static String safe(String value, int maxLength) {
        if (value == null) return "unknown";
        StringBuilder out = new StringBuilder();
        for (int index = 0; index < value.length() && out.length() < maxLength; index++) {
            char ch = value.charAt(index);
            if (ch >= 32 && ch != 127) out.append(ch);
        }
        return out.length() == 0 ? "unknown" : out.toString();
    }
}
