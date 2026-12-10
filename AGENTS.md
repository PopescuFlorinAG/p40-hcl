# AGENTS.md — Instrucțiuni pentru agentul de lucru (P40 · HCL)

## Proiect
**P40 · Hotărârile consiliului local, căutabile și urmăribile**
Stack: Node.js + TypeScript + Express + PostgreSQL + Vitest + Docker Compose.
Hosting: Render (Web Service + PostgreSQL), deploy automat din `main`.

## Reguli de lucru
1. **Orice schimbare majoră începe cu `/plan`**. Citește planul și așteaptă aprobarea înainte de implementare.
2. **Testele întâi (`/build`)**: scrie teste care pică din motivul corect, apoi implementează codul.
3. **Registrul din `docs/agents/`**:
   - Deciziile tehnice se propun ca `PROPOSAL` în `docs/agents/DECISIONS.md` și devin `approved` doar după confirmarea utilizatorului.
   - După orice modificare în `docs/agents/`, rulează `python3 docs/agents/tools/ledger-lint.py --fix` și apoi `python3 docs/agents/tools/ledger-lint.py`.
4. **Fără secrete în repo**: toate secretele stau în `.env` (local) sau în variabilele de mediu ale serverului. Nu folosi valori de rezervă hardcodate în cod (`process.env.SESSION_SECRET || 'dev'` este interzis).
5. **Nu face `git push` fără acordul utilizatorului**.
6. **Matricea de trasabilitate**: ține `docs/REQUIREMENTS.md` la zi. Nu marca `OK` fără `file:line` și nume de test real.

## Comenzi uzuale
- `npm run dev` — server local de dezvoltare
- `npm run build` — compilare TypeScript (`dist/`)
- `npm run lint` — verificare ESLint / TypeScript
- `npm run migrate` — rulare migrări SQL pe PostgreSQL
- `npm run seed` — populare date inițiale și conturi de test
- `npm test` — rulare teste (Vitest) împotriva PostgreSQL
- `python3 docs/agents/tools/ledger-lint.py` — validare registru `docs/agents/`
