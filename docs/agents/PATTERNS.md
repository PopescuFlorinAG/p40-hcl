# PATTERNS.md — Tipare de arhitectură și cod (P40 · HCL)

## P-001 · Configurație strictă din variabile de mediu
- **Status:** active
- **Date:** 2026-12-10
- **Pattern:** Toate variabilele critice (`DATABASE_URL`, `SESSION_SECRET`, `NODE_ENV`, `PORT`) sunt validate la pornire în `src/config/env.ts` cu `zod`. Dacă lipsește o variabilă obligatorie, procesul iese imediat cu cod nenul.

## P-002 · Separarea aplicației Express de serverul HTTP
- **Status:** active
- **Date:** 2026-12-10
- **Pattern:** `createApp()` din `src/app.ts` construiește instanța Express fără a porni portul (`listen`), permițând testarea de integrare direct cu `supertest` împotriva bazei de date reale PostgreSQL din CI.
