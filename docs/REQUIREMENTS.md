# REQUIREMENTS.md — Matrice de trasabilitate P40 · HCL

Regulă: nu marcăm nimic `OK` fără `file:line` și nume de test real care trece în CI.

## Gate-uri Lab 2 (Punctele A, B, C)
| ID | Cerință | Status | Cod (`file:line`) | Test | Dovadă live |
|---|---|---|---|---|---|
| G-A1 | Deploy live HTTPS stabil (Render), `/health` verifică DB | PARTIAL | `src/app.ts` | `tests/health.test.ts` | După push + conectare Render |
| G-A2 | Pagină `/login` + autentificare pe roluri cu cookie HttpOnly | PARTIAL | `src/routes/auth.ts` | `tests/auth.test.ts` | După push + conectare Render |
| G-A3 | Migrații automate + seed conturi de test la deploy | PARTIAL | `src/db/migrate.ts`, `src/db/seed.ts` | `tests/auth.test.ts` | `scripts/smoke.sh` |
| G-B1 | CI GitHub Actions cu Postgres real, teste și `ledger-lint.py` | PARTIAL | `.github/workflows/ci.yml` | `npm test` în CI | `gh run list` |
| G-C1 | Input uman real (`DATA.md` + `INTERVIEW.md`) | TODO | — | — | — |

## Cerințe funcționale (Must) P40
| ID | Cerință | Status | Cod (`file:line`) | Test | Dovadă live |
|---|---|---|---|---|---|
| M-01 | Colectare automată HCL (crawler politicos + fixtures) | TODO | — | — | — |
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
| T-02 | Full-text cu dicționar românesc (`tsvector`) | TODO | — | — | — |
| T-03 | Detecția legăturilor ca funcție pură pe text | TODO | — | — | — |
| T-04 | Crawler cu `robots.txt` și ritm politicos | TODO | — | — | — |
| TW-01 | Rezolvarea referințelor ambigue cu context (an / dată) | TODO | — | — | — |
| TW-02 | Calculul stării `"în vigoare la data X"` + pagină incertitudini | TODO | — | — | — |
| TW-03 | Extragerea voturilor din PV cu marcare `"nedeterminat"` | TODO | — | — | — |
