# DEPLOY.md — Ghid de deploy pe Render (Punctul A)

## Arhitectură pe Render
Folosim `render.yaml` (Render Blueprint) cu două resurse:
1. **Web Service (`hcl-web`)**:
   - Runtime: Node (sau Docker via `Dockerfile`)
   - Build Command: `npm ci && npm run build`
   - Start Command: `npm run migrate && npm run seed && npm start`
   - Health Check Path: `/health`
   - Auto-Deploy: activat pe branch-ul `main`
2. **PostgreSQL (`hcl-db`)**:
   - Bază de date PostgreSQL persistentă, conectată prin `DATABASE_URL`.

## Variabile de mediu pe server (Render Dashboard)
Nu stocați secrete în repository! În Render:
- `NODE_ENV=production`
- `DATABASE_URL` — injectată automat din `hcl-db`
- `SESSION_SECRET` — generată automat de Render (`generateValue: true`)
- `SEED_ADMIN_PASSWORD` / `SEED_CURATOR_PASSWORD` / `SEED_ABONAT_PASSWORD` — opționale; dacă nu sunt setate în dev, `seed.ts` folosește parolele de test documentate, iar în producție le setați din Render Dashboard.

## Pași de activare (prima dată)
1. Faceți push pe `main` în repository-ul public de pe GitHub.
2. Intrați în [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint** și selectați repository-ul `HCL`.
3. Render va detecta `render.yaml`, va crea baza de date `hcl-db` și serviciul web `hcl-web` cu HTTPS automat.
4. Setați o alertă de cost / verificați limitele planului în contul Render.
5. După ce deploy-ul este `Live`, rulați testul de smoke:
   ```bash
   bash scripts/smoke.sh https://<url-ul-tau>.onrender.com
   ```
