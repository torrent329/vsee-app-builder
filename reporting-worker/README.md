# Builder issue receiver

This Cloudflare Worker receives the builder's opt-in technical reports at
`https://vsee-builder-reports.torrent329.workers.dev/issue`. Reports are stored in a private D1
database. There is no public endpoint to list or read submitted reports.

The builder displays diagnostic fields before manual submission; an internal
random submission ID is omitted from that preview. Automatic reporting
is off until the owner enables it in that dialog. Reports contain the builder
version, firmware build identifier, installed original app versions and file
hashes, and check results. They do not contain serial numbers, account data,
private app data, generated APKs, or signing keys. The server uses a salted
daily hash of the network IP for basic rate limiting; it does not store the raw
IP. Cloudflare itself may retain ordinary request logs under your account.
Builder 0.7.23 requests a generic acknowledgement. Older 0.7.22 clients
still receive their previous receipt format so existing installs can submit.

## Deploy

1. Sign in to the Cloudflare account for `torrentstech.com`.
2. Create the D1 database: `npx wrangler d1 create vsee-builder-reports`.
3. Copy `wrangler.example.toml` to `wrangler.toml` and fill in the returned
   database ID. Do not commit account IDs, tokens, or secrets.
4. Apply the schema: `npx wrangler d1 execute vsee-builder-reports --remote --file=schema.sql`.
5. Set a random secret: `npx wrangler secret put REPORT_SALT`.
6. Deploy: `npx wrangler deploy`.
7. Check `https://vsee-builder-reports.torrent329.workers.dev/health`. It should return
   `{"status":"ready"}`. Test a report from a local builder before publishing
   the new APK.

Use Cloudflare D1 in your dashboard to review reports. For example:

```sql
SELECT created_at, builder_version, error_stage, report_json
FROM builder_issues ORDER BY created_at DESC LIMIT 20;
```

The daily scheduled job deletes reports older than 30 days. To remove them
manually sooner:

```sql
DELETE FROM builder_issues WHERE datetime(created_at) < datetime('now', '-30 days');
```

For a production deployment, add a Cloudflare WAF rate limit to the issue
endpoint as another spam control. Never put a secret or GitHub token in the APK.
