# LKNZMZD RENTGUARD

**v0.2.0 — Property Handover & Evidence Engine**

Tenant-first rental condition documentation. A browser-only prototype with a structured move-in/move-out checklist, original photo evidence and the rental timeline from v0.1. Not a signed inspection, legal service, or guarantee of a deposit refund.

## Run locally

Requires Python 3 or another static HTTP server. No runtime dependencies or credentials.

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080. Photo hashing requires HTTPS or localhost.

## Workflow

1. Set a property label and currency.
2. Start the optional ten-item checklist or add a custom room and checklist item.
3. Record a move-in rating, date, notes and optional original photos.
4. Record move-out on that same checklist item. A lower, higher, same or incomplete recorded rating is shown automatically.
5. Keep a separate timeline of meter readings, deposit transactions, maintenance and communication.
6. Export a full v2 JSON backup. Import accepts v1 and v2; v1 rental records are retained and the new checklist starts empty. A v1 application cannot import a v2 backup.
7. Print / PDF generates the full current timeline plus paired observations and photos. The photo manifest exports the file hashes and attachment metadata without photo bytes.

Ratings: good, worn, damaged, not checked. An incomplete pair is not equivalent to good condition. Comparisons are ordinal and based only on the entered ratings, not image analysis or liability assessment. The same rating does not prove that the condition is unchanged.

## Evidence and privacy

JPEG, PNG or WebP originals: max 2 MiB per photo, 3 photos per observation, 12 MiB total, 200 checklist items, 96 MiB incoming backup. File signatures are checked; a file that cannot be decoded may not have a preview. Photos are kept as base64 in the backup; downloaded originals use the hash prefix and validated image extension. Original filenames and metadata are retained in the backup.

SHA-256 is calculated over exact original bytes; every imported photo is checked against its stored hash before replacing the workspace. Hash comparison detects a mismatch relative to the stored digest only. Someone who changes both bytes and digest can produce a matching backup. Attachment time is the device clock, not the capture date or a trusted timestamp. Preserve originals and an independently retained manifest.

No server upload, analytics, accounts, browser persistence or external runtime dependencies. All application data is held in the tab's memory. Export before refreshing or closing; saved JSON, original images and PDF files are **unencrypted** and may contain private metadata. Only saved observations/records are exported. Do not put real tenant information in this public repository.

## Tests

Node 20+:

```sh
npm test
```

Optional browser smoke test (requires an available Playwright installation and Chromium; no runtime dependency is needed). Install Playwright in a separate test environment or via `npm install --no-save playwright`, then install its Chromium with `npx playwright install chromium`. Start the static server above and set `RENTGUARD_URL=http://127.0.0.1:8080` before running `npm run test:browser`. Optionally set `CHROMIUM_PATH` to an installed executable. The smoke checks use synthetic data only.

For limitations and the planned releases see [roadmap](docs/ROADMAP.md), [security](SECURITY.md) and [release notes](CHANGELOG.md).
