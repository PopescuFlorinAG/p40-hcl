# DECISIONS.md — Registrul de decizii tehnice (P40 · HCL)

## D-001 · Stack Node.js + TypeScript + Express + PostgreSQL
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Folosim Node.js (TypeScript) cu Express și PostgreSQL ca bază de date relațională principală.
- **Why:** PostgreSQL oferă suport nativ pentru căutare full-text în limba română (`tsvector` cu dicționar `romanian`), constrângeri de integritate pentru graful de legături între HCL-uri și interogări recursive (`WITH RECURSIVE`) pentru calculul stării la o dată dată. TypeScript + Express permite un build rapid de producție, worker asincron separat și testare directă cu Vitest.
- **Rejected:** Python (FastAPI/Django) și Vercel serverless (fără worker permanent).
- **Evidence:** `package.json`, `src/app.ts`
- **Source:** user · confidence high

## D-002 · Hosting pe Render (Web Service) + Neon (PostgreSQL)
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Aplicația este deployată pe Render (Web Service Docker, `https://hcl-ke73.onrender.com`) cu deploy automat din `main` și HTTPS gestionat de Render, conectată la PostgreSQL persistent pe Neon (`eu-central-1`).
- **Why:** Oferă URL public stabil cu HTTPS, bază de date PostgreSQL persistentă fără limitarea de 1 DB free per cont din Render, variabile de mediu injectate pe server și deploy automat din GitHub.
- **Rejected:** Tuneluri locale (interzise), Vercel + DB extern (limitări pentru worker-ul asincron de ingestie/OCR).
- **Evidence:** `Dockerfile`, `docs/DEPLOY.md`, `scripts/smoke.sh`
- **Source:** user · confidence high

## D-003 · Autentificare prin cookie HttpOnly semnat și fără secrete fallback
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Sesiunile folosesc token-uri semnate stocate exclusiv în cookie-uri `HttpOnly`, `SameSite=Lax` și `Secure` în producție (`NODE_ENV=production`), cu `SESSION_SECRET` obligatoriu în mediu (aplicația refuză pornirea dacă lipsește).
- **Why:** Previne furtul de token prin XSS (spre deosebire de `localStorage`) și elimină riscul rulării în producție cu un secret implicit nesigur.
- **Rejected:** `localStorage` pentru JWT și fallback `process.env.SESSION_SECRET || 'dev-secret'`.
- **Evidence:** `src/config/env.ts`, `src/middleware/auth.ts`
- **Source:** user · confidence high

## D-004 · Rezolvarea referințelor ambigue între HCL-uri fără ghicire
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Când o referință din text nu conține anul (ex. „art. 3 din HCL nr. 45”), rezolvarea încearcă mai întâi anul din contextul imediat al frazei, apoi unicitatea în catalog înaintea datei hotărârii curente; dacă există 2+ candidate sau 0 candidate, legătura este marcată `ambiguous` și trimisă curatorului, fără a afecta calculul stării până la confirmare.
- **Why:** Previne falsificarea stării juridice („abrogată” vs „în vigoare”) atunci când există hotărâri cu același număr în ani diferiți.
- **Rejected:** Alegerea automată a celei mai recente hotărâri cu același număr.
- **Evidence:** `src/domain/referenceParser.ts`, `src/domain/hclLifecycle.ts`, `tests/referenceParser.test.ts`
- **Source:** user · confidence high

## D-005 · Ingestia textului HCL Sibiu din HTML-ul DetaliuHCL
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Crawler-ul pentru Sibiu colectează lista de hotărâri din `https://e-serviciielectronice.sibiu.ro/Registratura/RegistruHCLResults?jsonQuery=...` și extrage textul complet, titlul și data adoptării direct din HTML-ul paginilor `DetaliuHCL?nr=...&an=...`, fără a descărca PDF-urile scanate de pe `www.sibiu.ro`.
- **Why:** `e-serviciielectronice.sibiu.ro` are `robots.txt` 404 (permis) și publică textul complet al fiecărei hotărâri direct în HTML (`div.se-hot-detaliu'`), în timp ce `www.sibiu.ro/robots.txt` interzice scraping-ul (`Disallow: /` pentru `User-agent: *`).
- **Rejected:** Scraping automat pe `www.sibiu.ro/ro2/pdfYYYY/*.pdf` (ar încălca `robots.txt`).
- **Evidence:** `src/crawler/sibiuParser.ts`, `src/crawler/sibiuCrawler.ts`, `tests/fixtures/sibiu/`
- **Source:** user · confidence high
