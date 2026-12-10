# P40 · Hotărârile consiliului local, căutabile și urmăribile

Aplicație web care adună hotărârile consiliului local (HCL), extrage textul din PDF-uri, le face căutabile full-text în limba română, le clasifică pe teme, leagă hotărârile între ele (`modifică` / `abrogă` / `completează`) pentru a calcula starea „în vigoare la data X” și extrage voturile din procesele-verbale.

## Status curent (Ziua 1 · Punctele A și B)
- **Live URL**: https://hcl-ke73.onrender.com
- **Repository**: https://github.com/PopescuFlorinAG/p40-hcl
- **Ce este gata**:
  - Schelet Express + TypeScript + PostgreSQL cu migrări versionate și seed
  - Endpoint `GET /health` cu verificare reală PostgreSQL (`SELECT 1`)
  - Pagină `/login` + API autentificare (`/api/auth/login`, `/api/auth/logout`, `/api/me`, `/api/admin/overview`) cu cookie `HttpOnly`, rate limiting și header-e de securitate (`helmet`)
  - Teste de integrare (Vitest + Supertest) împotriva PostgreSQL real
  - CI GitHub Actions (`.github/workflows/ci.yml`) cu Postgres 16 + `ledger-lint.py`
  - Configurație Render (`render.yaml`, `Dockerfile`, `scripts/smoke.sh`)
- **Ce urmează**:
  - Input uman real: alegerea localității, colectarea a minim 2 ani de HCL-uri (`DATA.md`) și interviul (`INTERVIEW.md`)
  - Crawler politicos + pipeline asincron (PDF → text/OCR → clasificare → index `tsvector`)
  - Motorul de legături între HCL-uri și calculul stării la o dată dată (twist-ul)

## Rulare locală în 5 minute

```bash
cp .env.example .env
docker compose up -d db
npm install
npm run migrate
npm run seed
npm run dev
```

Aplicația pornește pe `http://localhost:3000`.

## Variabile de mediu
Vezi `.env.example` pentru lista completă (`DATABASE_URL`, `SESSION_SECRET`, `NODE_ENV`, `PORT`).

## Conturi de test (dev / seed)
- `admin@hcl.local` / `AdminPass123!` (rol: `admin`)
- `curator@hcl.local` / `CuratorPass123!` (rol: `curator`)
- `abonat@hcl.local` / `AbonatPass123!` (rol: `abonat`)

## Teste & Linting
```bash
npm run lint
npm test
python3 docs/agents/tools/ledger-lint.py
```
