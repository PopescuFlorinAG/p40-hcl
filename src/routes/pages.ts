import { Router, type Request, type Response } from "express";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function createPagesRouter(): Router {
  const router = Router();

  router.get("/", (req: Request, res: Response) => {
    const user = req.user;
    const userSection = user
      ? `<p>Autentificat ca <strong>${escapeHtml(user.fullName)}</strong> (${escapeHtml(user.email)}, rol: <code>${escapeHtml(user.role)}</code>).</p>
         <form method="post" action="/api/auth/logout">
           <button type="submit">Deconectare</button>
         </form>`
      : `<p>Nu ești autentificat. <a href="/login">Mergi la autentificare</a></p>`;

    res.status(200).type("html").send(`<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>P40 · Hotărârile Consiliului Local</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 720px; margin: 2rem auto; padding: 0 1rem; color: #111827; line-height: 1.5; }
    header { border-bottom: 1px solid #e5e7eb; padding-bottom: 1rem; margin-bottom: 1.5rem; }
    .card { border: 1px solid #d1d5db; border-radius: 8px; padding: 1.25rem; background: #f9fafb; }
    a { color: #1d4ed8; }
    button { padding: 0.5rem 1rem; border-radius: 6px; border: 1px solid #1d4ed8; background: #1d4ed8; color: #fff; cursor: pointer; }
  </style>
</head>
<body>
  <header>
    <h1>P40 · Hotărârile Consiliului Local</h1>
    <p>Platformă de căutare, clasificare și urmărire a hotărârilor consiliului local.</p>
  </header>
  <main class="card">
    <h2>Stare sistem (Ziua 1)</h2>
    ${userSection}
    <ul>
      <li><a href="/health">Health check (DB)</a></li>
      <li><a href="/login">Pagină Login</a></li>
      <li><a href="/api/me">API Profil curent (/api/me)</a></li>
    </ul>
  </main>
</body>
</html>`);
  });

  router.get("/login", (_req: Request, res: Response) => {
    res.status(200).type("html").send(`<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Autentificare · P40 HCL</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 420px; margin: 3rem auto; padding: 0 1rem; color: #111827; }
    form { display: flex; flex-direction: column; gap: 1rem; border: 1px solid #d1d5db; border-radius: 8px; padding: 1.5rem; background: #f9fafb; }
    label { font-weight: 600; display: block; margin-bottom: 0.25rem; }
    input { width: 100%; box-sizing: border-box; padding: 0.5rem 0.75rem; border: 1px solid #9ca3af; border-radius: 6px; font-size: 1rem; }
    button { padding: 0.65rem 1rem; border-radius: 6px; border: none; background: #1d4ed8; color: #fff; font-size: 1rem; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <h1>Autentificare · P40 HCL</h1>
  <form method="post" action="/api/auth/login">
    <div>
      <label for="email">Email</label>
      <input id="email" name="email" type="email" required autocomplete="email" placeholder="curator@hcl.local" />
    </div>
    <div>
      <label for="password">Parolă</label>
      <input id="password" name="password" type="password" required autocomplete="current-password" />
    </div>
    <button type="submit">Intră în cont</button>
  </form>
  <p><a href="/">Înapoi la pagina principală</a></p>
</body>
</html>`);
  });

  return router;
}
