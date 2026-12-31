const PACKAGES = [
  "com.google.heatlive", "com.google.heatvod", "com.google.heatvodultra",
  "com.google.heatlivebackup", "com.google.liveultra", "com.google.liveultraplus",
];
const GATES = [
  "device_matches", "firmware_matches", "original_found", "version_matches",
  "signer_matches", "single_apk", "apk_readable", "apk_matches",
  "payload_matches", "vendor_service_matches", "owner_user",
];
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const SHA256 = /^[a-f0-9]{64}$/;
const ADB_TEXT = /^[A-Za-z0-9_.,:+\-=]{1,64}$/;
const ADB_FIELDS = [
  "ro_debuggable", "adbd_service", "usb_config", "usb_state",
  "wireless_adb", "adb_enabled",
];
const ADB_OPTIONAL_FIELDS = [
  "adb_tcp_port", "persist_adb_tcp_port", "usb_configfs", "build_type",
];
const ADB_OPTIONAL_BOOLEANS = ["app_uid_is_system", "app_is_system_package"];

function text(value, max) {
  return typeof value === "string" && value.length > 0 && value.length <= max
    && !/[\u0000-\u001f\u007f]/.test(value);
}

export function validateReport(report) {
  if (!report || typeof report !== "object" || Array.isArray(report)) return false;
  if (report.schema !== 1 || !UUID.test(report.report_id)) return false;
  if (!text(report.builder_version, 32) || !text(report.error_stage, 96)
      || !text(report.manufacturer, 96) || !text(report.model, 96)
      || !text(report.firmware_fingerprint, 256)
      || !text(report.android_release, 32)
      || !Number.isInteger(report.android_sdk) || report.android_sdk < 1
      || report.android_sdk > 100) return false;
  if (!report.heat_live_checks || typeof report.heat_live_checks !== "object"
      || GATES.some((key) => typeof report.heat_live_checks[key] !== "boolean")) {
    return false;
  }
  if (!Array.isArray(report.original_apps) || report.original_apps.length !== 6) {
    return false;
  }
  if (report.adb_access_checks !== undefined) {
    const access = report.adb_access_checks;
    if (!access || typeof access !== "object" || Array.isArray(access)
        || ADB_FIELDS.some((key) => typeof access[key] !== "string"
          || !ADB_TEXT.test(access[key]))
        || ADB_OPTIONAL_FIELDS.some((key) => access[key] !== undefined
          && (typeof access[key] !== "string" || !ADB_TEXT.test(access[key])))
        || ADB_OPTIONAL_BOOLEANS.some((key) => access[key] !== undefined
          && typeof access[key] !== "boolean")
        || typeof access.usb_adb_endpoint_present !== "boolean") return false;
  }
  return report.original_apps.every((app, index) => {
    if (!app || app.package !== PACKAGES[index]
        || typeof app.installed !== "boolean") return false;
    if (!app.installed) return true;
    return text(app.version, 32) && Number.isSafeInteger(app.version_code)
      && app.version_code >= 0
      && (!app.signer_sha256 || SHA256.test(app.signer_sha256))
      && (!app.apk_sha256 || SHA256.test(app.apk_sha256))
      && (app.apk_bytes === undefined || (Number.isSafeInteger(app.apk_bytes)
        && app.apk_bytes > 0 && app.apk_bytes <= 64 * 1024 * 1024));
  });
}

function normalize(report) {
  return {
    schema: 1,
    report_id: report.report_id.toLowerCase(),
    builder_version: report.builder_version,
    error_stage: report.error_stage,
    manufacturer: report.manufacturer,
    model: report.model,
    firmware_fingerprint: report.firmware_fingerprint,
    android_release: report.android_release,
    android_sdk: report.android_sdk,
    heat_live_checks: Object.fromEntries(GATES.map((key) => [key,
      report.heat_live_checks[key]])),
    original_apps: report.original_apps.map((app) => ({
      package: app.package,
      installed: app.installed,
      ...(app.installed ? {
        version: app.version,
        version_code: app.version_code,
        ...(app.signer_sha256 ? { signer_sha256: app.signer_sha256 } : {}),
        ...(app.apk_sha256 ? { apk_sha256: app.apk_sha256 } : {}),
        ...(app.apk_bytes ? { apk_bytes: app.apk_bytes } : {}),
        ...(app.read_error === true ? { read_error: true } : {}),
      } : {}),
    })),
    ...(report.adb_access_checks ? {
      adb_access_checks: {
        ...Object.fromEntries(ADB_FIELDS.map((key) => [key,
          report.adb_access_checks[key]])),
        ...Object.fromEntries(ADB_OPTIONAL_FIELDS.filter((key) =>
          report.adb_access_checks[key] !== undefined).map((key) => [key,
          report.adb_access_checks[key]])),
        ...Object.fromEntries(ADB_OPTIONAL_BOOLEANS.filter((key) =>
          report.adb_access_checks[key] !== undefined).map((key) => [key,
          report.adb_access_checks[key]])),
        usb_adb_endpoint_present:
          report.adb_access_checks.usb_adb_endpoint_present,
      },
    } : {}),
  };
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function ipHash(ip, date, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(salt),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key,
    new TextEncoder().encode(`${date}:${ip}`));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function readBounded(request, maxBytes) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("too-large");
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(body);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ status: "ready" }, 200);
    }
    if (url.pathname !== "/issue") return json({ error: "Not found" }, 404);
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    if (!env.DB || !env.REPORT_SALT) return json({ error: "Not configured" }, 503);
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return json({ error: "Expected JSON" }, 415);
    }
    const declared = Number(request.headers.get("content-length") || 0);
    if (declared > 12 * 1024) return json({ error: "Report too large" }, 413);
    let body;
    try {
      body = await readBounded(request, 12 * 1024);
      body = JSON.parse(body);
    } catch (error) {
      if (error.message === "too-large") return json({ error: "Report too large" }, 413);
      return json({ error: "Invalid JSON" }, 400);
    }
    if (!validateReport(body)) return json({ error: "Invalid report" }, 400);

    const report = normalize(body);
    const day = new Date().toISOString().slice(0, 10);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const bucket = await ipHash(ip, day, env.REPORT_SALT);
    const count = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM builder_issues WHERE ip_bucket = ? AND created_day = ?"
    ).bind(bucket, day).first();
    if (Number(count?.n || 0) >= 5) return json({ error: "Daily limit reached" }, 429);

    const caseId = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT OR IGNORE INTO builder_issues "
      + "(case_id, report_id, created_at, created_day, ip_bucket, builder_version, "
      + "error_stage, report_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(caseId, report.report_id, new Date().toISOString(), day, bucket,
      report.builder_version, report.error_stage, JSON.stringify(report)).run();
    if (request.headers.get("X-Builder-Report-Protocol") === "2") {
      return json({ received: true }, 201);
    }
    // Builders through 0.7.22 require this receipt to recognize success.
    const saved = await env.DB.prepare(
      "SELECT case_id FROM builder_issues WHERE report_id = ?"
    ).bind(report.report_id).first();
    return json({ case_id: saved.case_id }, 201);
  },
  async scheduled(_event, env) {
    await env.DB.prepare(
      "DELETE FROM builder_issues WHERE datetime(created_at) < datetime('now', '-30 days')"
    ).run();
  },
};
