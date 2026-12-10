# REQUIREMENTS.md — Matrice de trasabilitate P40 · HCL

Regulă: nu marcăm nimic `OK` fără `file:line` și nume de test real care trece în CI.

## Gate-uri Lab 2 (Punctele A, B, C)
| ID | Cerință | Status | Cod (`file:line`) | Test | Dovadă live |
|---|---|---|---|---|---|
| G-A1 | Deploy live HTTPS stabil (Render), `/health` verifică DB | OK | `src/app.ts:24-37` | `tests/health.test.ts` (`GET /health returns 200`) | `https://hcl-ke73.onrender.com/health` (`scripts/smoke.sh`) |
| G-A2 | Pagină `/login` + autentificare pe roluri cu cookie HttpOnly | OK | `src/routes/auth.ts:34-127` | `tests/auth.test.ts` (`abonat can login...`, `admin can login...`) | `https://hcl-ke73.onrender.com/login` (`scripts/smoke.sh`) |
| G-A3 | Migrații automate + seed conturi de test la deploy | OK | `src/db/migrate.ts:5-54`, `src/db/seed.ts:10-42` | `tests/auth.test.ts` (`beforeAll`) | `scripts/smoke.sh` (3 conturi PASS) |
| G-B1 | CI GitHub Actions cu Postgres real, teste și `ledger-lint.py` | OK | `.github/workflows/ci.yml:1-40` | `npm test` în CI | `gh run 48521509890` (verde) |
| G-C1 | Input uman real (`DATA.md` + `INTERVIEW.md`) | TODO | — | — | — |

## Cerințe funcționale (Must) P40
| ID | Cerință | Status | Cod (`file:line`) | Test | Dovadă live |
|---|---|---|---|---|---|
| M-01 | Colectare automată HCL (crawler politicos + fixtures) | PARTIAL | `src/crawler/sibiuParser.ts:81-177`, `src/crawler/sibiuCrawler.ts:75-182` | `tests/sibiuCrawler.test.ts` (`Sibiu HTML parsers`, `Sibiu crawler DB integration`) | Așteaptă rulare CI / ingestie live |
| M-02 | Extragere text PDF (nativ / OCR) + calitate + corecție | TODO | — | — | — |
| M-03 | Căutare full-text cu evidențiere și filtre | TODO | — | — | — |
| M-04 | Clasificare pe teme cu reguli și revizuire manuală | TODO | — | — | — |
| M-05 | Legături între hotărâri + graf + confirmare manuală | TODO | — | — | — |
| M-06 | Procese-verbale: extragere voturi per consilier | TODO | — | — | — |
| M-07 | Urmărire teme / cuvinte-cheie + notificări email / digest | TODO | — | — | — |
| M-08 | Roluri: vizitator, abonat, curator, admin | PARTIAL | `src/middleware/auth.ts` | `tests/auth.test.ts` | `scripts/smoke.sh` |

## Cerințe tehnice & Twist P40
| ID | Cerință | Status | Cod (`file:line`) | Test | Dovadă live |
|---|---|---|---|---|---|
| T-01 | Pipeline asincron cu coadă, retry și documente otrăvite | TODO | — | — | — |
| T-02 | Full-text cu dicționar românesc (`tsvector`) | PARTIAL | `src/db/migrations/002_hcl_schema.sql:11-13`, `src/routes/resolutions.ts:66-68` | `tests/resolutionsApi.test.ts` (`GET /api/resolutions searches with Romanian tsvector`) | După ingestie Sibiu |
| T-03 | Detecția legăturilor ca funcție pură pe text | OK | `src/domain/referenceParser.ts:38-58` | `tests/referenceParser.test.ts` (5 teste `extractReferences`) | CI `npm test` |
| T-04 | Crawler cu `robots.txt` și ritm politicos | PARTIAL | `src/crawler/robots.ts:82-182` | `tests/sibiuCrawler.test.ts` (`robots.txt policy & polite fetcher`) | Unit tests PASS; așteaptă CI |
| TW-01 | Rezolvarea referințelor ambigue cu context (an / dată) | OK | `src/domain/referenceParser.ts:64-135` | `tests/referenceParser.test.ts` (5 teste `resolveReference`) | CI `npm test` |
| TW-02 | Calculul stării `"în vigoare la data X"` + pagină incertitudini | PARTIAL | `src/domain/hclLifecycle.ts:44-103`, `src/routes/resolutions.ts:144-160` | `tests/hclLifecycle.test.ts` (5 teste), `tests/resolutionsApi.test.ts` | API live, lipsește UI curator |
| TW-03 | Extragerea voturilor din PV cu marcare `"nedeterminat"` | TODO | — | — | — |
