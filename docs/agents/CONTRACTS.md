# CONTRACTS.md — Contracte API și interfețe (P40 · HCL)

## C-001 · Health & Auth API v1 (schelet ziua 1)
- **Status:** active
- **Date:** 2026-12-10
- **Endpoints:**
  - `GET /health` — verifică disponibilitatea aplicației și conexiunea la PostgreSQL (`SELECT 1`); returnează `200 OK` sau `503 Service Unavailable`.
  - `GET /login` — pagina HTML de autentificare.
  - `POST /api/auth/login` — autentificare cu email și parolă, setează cookie `HttpOnly` de sesiune (`429` la depășirea rate limit-ului).
  - `POST /api/auth/logout` — șterge cookie-ul de sesiune.
  - `GET /api/me` — rută protejată; returnează `401` fără sesiune validă, `200` cu utilizatorul curent și rolul lui.
  - `GET /api/admin/overview` — rută protejată exclusiv pentru rolul `admin` (`401` neautentificat, `403` fără rol `admin`).
- **Docs:** `docs/API.md`

## C-002 · Resolutions Search, Lifecycle & Curator API
- **Status:** active
- **Date:** 2026-12-10
- **Endpoints:**
  - `GET /api/resolutions?q=...&year=...` — căutare full-text (`tsvector` română) și filtrare după an.
  - `GET /api/resolutions/:id?at=YYYY-MM-DD` — detaliu hotărâre + starea juridică calculată la data `at`.
  - `GET /api/curator/uncertainties` — lista legăturilor ambigue (`curator` / `admin`).
  - `POST /api/curator/uncertainties/:linkId/resolve` — confirmare/respingere legătură ambiguă (`curator` / `admin`).
- **Docs:** `src/routes/resolutions.ts`
