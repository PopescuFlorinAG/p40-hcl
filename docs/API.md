# API.md — Documentație API (P40 · HCL)

## Health
### `GET /health`
Verifică aplicația și conexiunea la PostgreSQL (`SELECT 1`).
- **200 OK**: `{"status":"ok","db":"connected","timestamp":"..."}`
- **503 Service Unavailable**: `{"status":"error","db":"disconnected"}`

## Autentificare
### `POST /api/auth/login`
Autentifică un utilizator și setează cookie-ul `hcl_session` (`HttpOnly`, `SameSite=Lax`, `Secure` în producție).
- **Body**: `{"email":"curator@hcl.local","password":"..."}`
- **200 OK**: `{"user":{"id":1,"email":"...","role":"curator","fullName":"..."}}`
- **401 Unauthorized**: credențiale invalide
- **429 Too Many Requests**: rate limit depășit

### `POST /api/auth/logout`
Șterge cookie-ul de sesiune (`200 OK`).

### `GET /api/me`
Returnează utilizatorul curent autentificat.
- **401 Unauthorized** dacă lipsește sesiunea sau este invalidă.
- **200 OK**: `{"user":{"id":...,"email":"...","role":"...","fullName":"..."}}`

### `GET /api/admin/overview`
Rută protejată exclusiv pentru rolul `admin`.
- **401 Unauthorized** dacă utilizatorul nu este autentificat.
- **403 Forbidden** dacă utilizatorul are alt rol (`abonat`, `curator`).
- **200 OK**: statistici de bază (`usersCount`).
