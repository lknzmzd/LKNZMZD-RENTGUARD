# Changelog

## 0.2.0 — Property Handover & Evidence Engine

- Added ten-item starter checklist and custom room/item observations.
- Added separate move-in/move-out ratings, dates, notes, and comparisons with missing-data handling.
- Added original JPEG/PNG/WebP photo attachments, SHA-256 integrity verification, and metadata manifests.
- Added v2 JSON backup and backwards-compatible v1 import. Existing rental timeline and deposit calculations retained.
- Included inspection comparisons and photo attachments in printer-friendly layout.
- Added bounded imports, chronology and identity validation, image type/size checks, and optional browser smoke test.
- **Validation:** 44 Node tests passed locally. Browser smoke test authored but could not run in the current environment because the Chromium executable was unavailable; mobile, PDF rendering, and browser behavior require verification.
- **Limitations:** manual unencrypted backups; session-only data; no legal or authenticity certification; no HEIC, cloud sync, digital signatures, or photo resizing.
