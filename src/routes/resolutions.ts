import { Router, type Request, type Response } from "express";
import type { Pool } from "pg";
import { z } from "zod";
import {
  computeResolutionStateAt,
  type LifecycleLink,
  type LifecycleResolution,
} from "../domain/hclLifecycle";
import type { RelationType } from "../domain/referenceParser";
import { requireRole } from "../middleware/auth";

const searchQuerySchema = z.object({
  q: z.string().trim().optional(),
  year: z.coerce.number().int().min(1990).max(2100).optional(),
});

const resolveLinkSchema = z.object({
  action: z.enum(["confirm", "reject"]),
  targetResolutionId: z.coerce.number().int().positive().optional(),
});

interface ResolutionDbRow {
  id: number;
  number: number;
  year: number;
  adopted_at: Date | string;
  title: string;
  initiator: string | null;
  source_url: string | null;
}

interface LinkDbRow {
  id: number;
  source_resolution_id: number;
  target_resolution_id: number | null;
  raw_reference: string;
  target_number: number;
  target_year: number | null;
  relation_type: RelationType;
  resolution_status: "auto_resolved" | "ambiguous" | "confirmed" | "rejected";
  confidence: string;
  uncertainty_reason: string | null;
}

function toIsoDate(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

export function createResolutionsRouter(pool: Pool): Router {
  const router = Router();

  router.get("/api/resolutions", async (req: Request, res: Response) => {
    const parsed = searchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Parametri de căutare invalizi" });
      return;
    }

    const { q, year } = parsed.data;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (q && q.length > 0) {
      params.push(q);
      conditions.push(
        `search_tsv @@ websearch_to_tsquery('romanian', immutable_unaccent($${params.length}))`
      );
    }
    if (year !== undefined) {
      params.push(year);
      conditions.push(`year = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const sql = `
      SELECT id, number, year, adopted_at, title, initiator, source_url
      FROM resolutions
      ${whereClause}
      ORDER BY adopted_at DESC, number DESC
      LIMIT 50
    `;

    const result = await pool.query<ResolutionDbRow>(sql, params);
    res.status(200).json({
      items: result.rows.map((row) => ({
        ...row,
        adopted_at: toIsoDate(row.adopted_at),
      })),
    });
  });

  router.get("/api/resolutions/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "ID hotărâre invalid" });
      return;
    }

    const atParam = typeof req.query.at === "string" ? req.query.at : undefined;
    const targetDate =
      atParam && /^\d{4}-\d{2}-\d{2}$/.test(atParam)
        ? atParam
        : new Date().toISOString().slice(0, 10);

    const resRows = await pool.query<ResolutionDbRow>(
      "SELECT id, number, year, adopted_at, title, initiator, source_url FROM resolutions"
    );
    const current = resRows.rows.find((r) => r.id === id);
    if (!current) {
      res.status(404).json({ error: "Hotărârea nu a fost găsită" });
      return;
    }

    const linkRows = await pool.query<LinkDbRow>(
      `SELECT id, source_resolution_id, target_resolution_id, raw_reference,
              target_number, target_year, relation_type, resolution_status,
              confidence, uncertainty_reason
       FROM resolution_links`
    );

    const lifecycleResolutions: LifecycleResolution[] = resRows.rows.map((r) => ({
      id: r.id,
      number: r.number,
      year: r.year,
      adoptedAt: toIsoDate(r.adopted_at),
      title: r.title,
    }));

    const lifecycleLinks: LifecycleLink[] = linkRows.rows.map((l) => ({
      id: l.id,
      sourceResolutionId: l.source_resolution_id,
      targetResolutionId: l.target_resolution_id,
      relationType: l.relation_type,
      resolutionStatus: l.resolution_status,
    }));

    const lifecycle = computeResolutionStateAt(
      id,
      targetDate,
      lifecycleResolutions,
      lifecycleLinks
    );

    res.status(200).json({
      resolution: { ...current, adopted_at: toIsoDate(current.adopted_at) },
      lifecycle,
    });
  });

  router.get(
    "/api/curator/uncertainties",
    requireRole("curator", "admin"),
    async (_req: Request, res: Response) => {
      const result = await pool.query<LinkDbRow>(
        `SELECT id, source_resolution_id, target_resolution_id, raw_reference,
                target_number, target_year, relation_type, resolution_status,
                confidence, uncertainty_reason
         FROM resolution_links
         WHERE resolution_status = 'ambiguous'
         ORDER BY id ASC`
      );
      res.status(200).json({ items: result.rows });
    }
  );

  router.post(
    "/api/curator/uncertainties/:linkId/resolve",
    requireRole("curator", "admin"),
    async (req: Request, res: Response) => {
      const linkId = Number(req.params.linkId);
      if (!Number.isInteger(linkId) || linkId <= 0) {
        res.status(400).json({ error: "ID legătură invalid" });
        return;
      }

      const parsed = resolveLinkSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Date invalide pentru rezolvare" });
        return;
      }

      const { action, targetResolutionId } = parsed.data;
      if (action === "confirm" && !targetResolutionId) {
        res.status(400).json({ error: "targetResolutionId este obligatoriu la confirmare" });
        return;
      }

      const newStatus = action === "confirm" ? "confirmed" : "rejected";
      const updated = await pool.query<LinkDbRow>(
        `UPDATE resolution_links
         SET resolution_status = $1,
             target_resolution_id = COALESCE($2, target_resolution_id),
             confirmed_by = $3
         WHERE id = $4
         RETURNING id, source_resolution_id, target_resolution_id, raw_reference,
                   target_number, target_year, relation_type, resolution_status,
                   confidence, uncertainty_reason`,
        [newStatus, targetResolutionId ?? null, req.user!.sub, linkId]
      );

      if (updated.rowCount === 0) {
        res.status(404).json({ error: "Legătura nu a fost găsită" });
        return;
      }

      res.status(200).json({ link: updated.rows[0] });
    }
  );

  return router;
}
