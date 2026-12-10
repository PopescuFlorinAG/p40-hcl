# OPEN-QUESTIONS.md — Întrebări deschise (P40 · HCL)

## Q-001 · Structura endpoint-ului de căutare HCL Sibiu și formatul PDF-urilor
- **Status:** resolved
- **Date:** 2026-12-10
- **Question:** Ce endpoint intern apelează `https://e-serviciielectronice.sibiu.ro/Registratura/RegistruHCL` pentru căutare/paginare și în ce măsură PDF-urile HCL/PV din Sibiu (2024–2026) conțin text nativ vs. scanări, respectiv voturi nominale?
- **Resolution:** `RegistruHCL` apelează `GET /Registratura/RegistruHCLResults?jsonQuery={"Type":"Advanced","selAn":"YYYY","CurrentPage":"N"}` (20 rezultate/pagină; 464 în 2024, 466 în 2025, 482 în 2026). Paginile `DetaliuHCL?nr=...&an=...` conțin textul complet al HCL direct în HTML (`div.se-hot-detaliu'`), în timp ce linkurile PDF indică spre `www.sibiu.ro` (blocat de `robots.txt` pentru `User-agent: *`). Procesele-verbale de pe `www.sibiu.ro/consiliu/procese` rămân pentru import manual (D-005).
- **Impact:** Decide implementarea adaptorului de colectare pentru Sibiu și a parserului de voturi din procesele-verbale (`DATA.md`).

## Q-002 · Taxonomia temelor și nevoile interlocutorului
- **Status:** open
- **Date:** 2026-12-10
- **Question:** Cu cine facem interviul (consilier local / jurnalist / ONG civic) și ce teme sau filtre sunt prioritare pentru ei?
- **Impact:** Decide taxonomia de clasificare pe teme și câmpurile de căutare din `INTERVIEW.md`.
