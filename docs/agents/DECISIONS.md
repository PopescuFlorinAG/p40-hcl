# DECISIONS.md — Registrul de decizii tehnice (P40 · HCL)

## D-001 · Stack Node.js + TypeScript + Express + PostgreSQL
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Folosim Node.js (TypeScript) cu Express și PostgreSQL ca bază de date relațională principală.
- **Why:** PostgreSQL oferă suport nativ pentru căutare full-text în limba română (`tsvector` cu dicționar `romanian`), constrângeri de integritate pentru graful de legături între HCL-uri și interogări recursive (`WITH RECURSIVE`) pentru calculul stării la o dată dată. TypeScript + Express permite un build rapid de producție, worker asincron separat și testare directă cu Vitest.
- **Rejected:** Python (FastAPI/Django) și Vercel serverless (fără worker permanent).
- **Evidence:** `package.json`, `src/app.ts`
- **Source:** user · confidence high

## D-002 · Hosting pe Render (Web Service + PostgreSQL)
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Aplicația este deployată pe Render (Web Service + Render Managed PostgreSQL) cu deploy automat la fiecare merge pe `main` și HTTPS gestionat de Render.
- **Why:** Oferă URL public stabil cu HTTPS, bază de date PostgreSQL persistentă, variabile de mediu injectate pe server și deploy automat din GitHub fără administrare manuală de VPS.
- **Rejected:** Tuneluri locale (interzise), Vercel + DB extern (limitări pentru worker-ul asincron de ingestie/OCR).
- **Evidence:** `render.yaml`, `docs/DEPLOY.md`
- **Source:** user · confidence high

## D-003 · Autentificare prin cookie HttpOnly semnat și fără secrete fallback
- **Status:** PROPOSAL
- **Date:** 2026-12-10
- **Rule:** Sesiunile folosesc token-uri semnate stocate exclusiv în cookie-uri `HttpOnly`, `SameSite=Lax` și `Secure` în producție (`NODE_ENV=production`), cu `SESSION_SECRET` obligatoriu în mediu (aplicația refuză pornirea dacă lipsește).
- **Why:** Previne furtul de token prin XSS (spre deosebire de `localStorage`) și elimină riscul rulării în producție cu un secret implicit nesigur.
- **Rejected:** `localStorage` pentru JWT și fallback `process.env.SESSION_SECRET || 'dev-secret'`.
- **Evidence:** `src/config/env.ts`, `src/middleware/auth.ts`
- **Source:** agent proposal · confidence high
