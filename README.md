# LKNZMZD RENTGUARD

Tenant-first rental evidence and handover management. Version 0.1.0 is a **prototype**, not a production or legal service.

## Run locally

Requires Python 3 for the static server, or any static HTTP server. No dependencies or credentials.

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080. For model tests, use Node.js 20+:

```sh
node --test
```

## Current scope

- Single property workspace; dated condition, meter, deposit, maintenance and correspondence records.
- Edit, delete, filter, deposit arithmetic in integer cents, and simple evidence-gap counts.
- JSON backup/import with strict record validation; print all records via the browser's PDF option.
- No backend, network API, account, analytics, browser persistence or external dependencies. Records are held in memory; export before leaving. Backups and reports are unencrypted. Browser and OS downloads may persist.

Dates and details are entered by users; there is no trusted timestamp, photo attachment, signature or legal assessment. Deposit balance is arithmetic, not an entitlement. Currency changes are blocked while deposit entries exist. Do not commit tenant data to this public repository.

See [roadmap](docs/ROADMAP.md) and [security notes](SECURITY.md).
