import test from "node:test";
import assert from "node:assert/strict";
import worker, { validateReport } from "../src/index.js";

const packages = [
  "com.google.heatlive", "com.google.heatvod", "com.google.heatvodultra",
  "com.google.heatlivebackup", "com.google.liveultra", "com.google.liveultraplus",
];

function sample() {
  return {
    schema: 1,
    report_id: "705490bd-d57f-40d0-ad82-d45e8e885c03",
    builder_version: "0.7.22",
    error_stage: "COMPATIBILITY_NEEDS_ATTENTION",
    manufacturer: "chke",
    model: "V6-Plus",
    firmware_fingerprint: "Amlogic/new-firmware:14/test:userdebug/dev-keys",
    android_release: "14",
    android_sdk: 34,
    heat_live_checks: Object.fromEntries([
      "device_matches", "firmware_matches", "original_found", "version_matches",
      "signer_matches", "single_apk", "apk_readable", "apk_matches",
      "payload_matches", "vendor_service_matches", "owner_user",
    ].map((key) => [key, key !== "firmware_matches"])),
    original_apps: packages.map((name) => ({
      package: name, installed: true, version: "6.1.3", version_code: 613,
      signer_sha256: "a".repeat(64), apk_sha256: "b".repeat(64),
      apk_bytes: 24000000,
    })),
  };
}

function database() {
  const rows = [];
  return {
    rows,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() {
              if (sql.startsWith("SELECT COUNT")) {
                return { n: rows.filter((row) => row.ip === args[0]
                  && row.day === args[1]).length };
              }
              return rows.find((row) => row.reportId === args[0]) || null;
            },
            async run() {
              if (!rows.some((row) => row.reportId === args[1])) {
                rows.push({ case_id: args[0], reportId: args[1],
                  day: args[3], ip: args[4], report: JSON.parse(args[7]) });
              }
            },
          };
        },
      };
    },
  };
}

function request(report, headers = {}) {
  return new Request("https://reports.torrentstech.com/issue", {
    method: "POST",
    headers: { "content-type": "application/json", "CF-Connecting-IP": "203.0.113.2",
      "X-Builder-Report-Protocol": "2",
      ...headers },
    body: JSON.stringify(report),
  });
}

test("a firmware mismatch report is accepted without owner secrets", async () => {
  const db = database();
  const env = { DB: db, REPORT_SALT: "test-salt" };
  const report = sample();
  assert.equal(validateReport(report), true);
  const response = await worker.fetch(request(report), env);
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { received: true });
  assert.equal(db.rows.length, 1);
  assert.equal(db.rows[0].report.heat_live_checks.firmware_matches, false);
  assert.equal(db.rows[0].report.generated_apk, undefined);
  assert.equal(db.rows[0].report.ip, undefined);
});

test("USB ADB diagnostics are retained with bounded values", async () => {
  const db = database();
  const env = { DB: db, REPORT_SALT: "test-salt" };
  const report = sample();
  report.error_stage = "ADB_USB_CHECK_FAILED";
  report.adb_access_checks = {
    ro_debuggable: "1",
    adbd_service: "stopped",
    usb_config: "mtp,adb",
    usb_state: "mtp",
    wireless_adb: "0",
    adb_enabled: "0",
    adb_tcp_port: "empty",
    persist_adb_tcp_port: "empty",
    usb_configfs: "2",
    build_type: "userdebug",
    app_uid_is_system: false,
    app_is_system_package: false,
    usb_adb_endpoint_present: false,
    ignored_extra: "not stored",
  };
  assert.equal((await worker.fetch(request(report), env)).status, 201);
  assert.equal(db.rows[0].report.adb_access_checks.usb_config, "mtp,adb");
  assert.equal(db.rows[0].report.adb_access_checks.app_uid_is_system, false);
  assert.equal(db.rows[0].report.adb_access_checks.adb_tcp_port, "empty");
  assert.equal(db.rows[0].report.adb_access_checks.ignored_extra, undefined);

  const bad = sample();
  bad.adb_access_checks = { ...report.adb_access_checks,
    usb_config: "<script>alert(1)</script>" };
  assert.equal((await worker.fetch(request(bad), env)).status, 400);
  bad.adb_access_checks.usb_config = null;
  assert.equal((await worker.fetch(request(bad), env)).status, 400);
  bad.adb_access_checks.usb_config = "mtp,adb";
  bad.adb_access_checks.adb_tcp_port = "<script>bad</script>";
  assert.equal((await worker.fetch(request(bad), env)).status, 400);
  bad.adb_access_checks.adb_tcp_port = "empty";
  bad.adb_access_checks.app_uid_is_system = "false";
  assert.equal((await worker.fetch(request(bad), env)).status, 400);
  assert.equal(db.rows.length, 1);
});

test("bad and oversized reports are rejected", async () => {
  const env = { DB: database(), REPORT_SALT: "test-salt" };
  const bad = sample();
  bad.original_apps[0].apk_sha256 = "bad";
  assert.equal((await worker.fetch(request(bad), env)).status, 400);
  const large = sample();
  large.extra = "x".repeat(13 * 1024);
  assert.equal((await worker.fetch(request(large), env)).status, 413);
  assert.equal(env.DB.rows.length, 0);
});

test("existing builders still receive their legacy receipt", async () => {
  const db = database();
  const env = { DB: db, REPORT_SALT: "test-salt" };
  const response = await worker.fetch(request(sample(),
    { "X-Builder-Report-Protocol": "1" }), env);
  assert.equal(response.status, 201);
  assert.match((await response.json()).case_id, /^[a-f0-9-]{36}$/);
});

test("repeat submissions do not duplicate reports and per-IP daily limit applies", async () => {
  const db = database();
  const env = { DB: db, REPORT_SALT: "test-salt" };
  const first = sample();
  const one = await (await worker.fetch(request(first), env)).json();
  const again = await (await worker.fetch(request(first), env)).json();
  assert.deepEqual(one, { received: true });
  assert.deepEqual(again, { received: true });
  assert.equal(db.rows.length, 1);
  for (let n = 1; n < 5; n++) {
    const next = sample();
    next.report_id = `705490bd-d57f-40d0-ad82-d45e8e885c0${n + 3}`;
    assert.equal((await worker.fetch(request(next), env)).status, 201);
  }
  const blocked = sample();
  blocked.report_id = "705490bd-d57f-40d0-ad82-d45e8e885c09";
  assert.equal((await worker.fetch(request(blocked), env)).status, 429);
});
