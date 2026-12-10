# DATA.md — Sursele de date reale (P40 · HCL Sibiu)

- **Localitate**: Municipiul Sibiu, Județul Sibiu
- **Data inițializării documentării**: 2026-12-10
- **Acoperire țintă**: minim 2 ani de hotărâri ale consiliului local (2024–2026) și procese-verbale ale ședințelor

## 1. Surse oficiale identificate

### Sursa A — Registrul Electronic HCL Sibiu
- **URL**: `https://e-serviciielectronice.sibiu.ro/Registratura/RegistruHCL` (căutare avansată: `#search?q={"Type":"Advanced"}`)
- **Status verificare (2026-12-10)**: `HTTP/2 200` (portal ASP.NET Core)
- **Politica `robots.txt`**: `https://e-serviciielectronice.sibiu.ro/robots.txt` returnează `HTTP/2 404` (nu există reguli `Disallow`).
- **Utilizare în aplicație**: sursă eligibilă pentru crawler-ul automat și politicos (cu delay între cereri, `User-Agent` identificabil și verificare `robots.txt` în cod).

### Sursa B — Procese-verbale ale ședințelor Consiliului Local Sibiu
- **URL**: `https://www.sibiu.ro/consiliu/procese`
- **Status verificare (2026-12-10)**: accesibil public în browser (`1421` linii HTML la descărcare directă).
- **Politica `robots.txt`**: `https://www.sibiu.ro/robots.txt` conține:
  ```text
  User-agent: Googlebot
  Allow: /

  User-agent: *
  Disallow: /
  ```
- **Utilizare în aplicație**: deoarece crawler-ul aplicației respectă strict `robots.txt`, **nu** face scraping automat pe `www.sibiu.ro`. PDF-urile proceselor-verbale pentru cei 2 ani se descarcă manual din browser și se încarcă prin interfața de import/seed a aplicației.

## 2. Statut juridic și licență
- Actele administrative cu caracter normativ/individual (HCL) și procesele-verbale ale ședințelor Consiliului Local sunt informații de interes public publicate oficial de Primăria Municipiului Sibiu conform Codului Administrativ (OUG nr. 57/2019) și Legii nr. 544/2001.

## 3. Structura și problemele datelor (de completat după ingestie)
- *De completat după analizarea primelor HCL-uri și procese-verbale descărcate:*
  - Ponderea PDF-urilor cu text nativ vs. PDF-uri scanate (care necesită OCR în limba română).
  - Formularele reale de referințe între hotărâri (`HCL nr. X/YYYY`, `Hotărârea nr. X din ...`) și cazurile ambigue fără an.
  - Formatul concret al voturilor în procesele-verbale ale CL Sibiu (voturi nominale vs. agregate; ce rămâne `nedeterminat`).

## 4. Inventar fișiere și hash-uri SHA-256
- *De completat cu fișierele/fixture-urile descărcate și hash-urile lor SHA-256 (`sha256sum`) pe măsură ce sunt adăugate în corpus.*
