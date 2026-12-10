# ARCHITECTURE.md — Arhitectura aplicației P40 · HCL

## Vedere de ansamblu (Faza A+B · Ziua 1)

```text
[Browser / Client]
       │ HTTPS (Render)
       ▼
[Express Web App (src/app.ts)]
  ├── GET  /health           ──► PostgreSQL (SELECT 1)
  ├── GET  /                 ──► Pagina principală + link-uri rapide
  ├── GET  /login            ──► Formular autentificare
  ├── POST /api/auth/login   ──► Rate limiter + bcrypt + cookie HttpOnly
  ├── GET  /api/me           ──► Middleware requireAuth (401/200)
  └── GET  /api/admin/...    ──► Middleware requireRole('admin') (403/200)
       │
       ▼
[PostgreSQL 16]
  ├── schema_migrations
  └── users (id, email, password_hash, role, full_name, created_at)
```

## Evoluție planificată (P40 complet)
- **Pipeline asincron (worker separat)**: descărcare PDF-uri → extragere text / OCR → clasificare pe teme → detecție legături (`modifică`, `abrogă`, `completează`) → indexare `tsvector` (`romanian`).
- **Modul pur de domeniu**: rezolvarea referințelor ambigue și calculul stării `"în vigoare la data X"` fără dependență de framework.
