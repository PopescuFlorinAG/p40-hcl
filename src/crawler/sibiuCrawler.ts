import type { Pool } from "pg";
import {
  extractReferences,
  resolveReference,
  type CatalogResolution,
} from "../domain/referenceParser";
import type { FetchFn } from "./robots";
import {
  SIBIU_BASE_URL,
  buildSibiuSearchUrl,
  parseSibiuDetailPage,
  parseSibiuSearchResults,
} from "./sibiuParser";

export interface CrawlSibiuOptions {
  pool: Pool;
  fetcher: FetchFn;
  years: number[];
  limit?: number;
  baseUrl?: string;
  onProgress?: (info: { year: number; number: number; title: string }) => void;
}

export interface CrawlSummary {
  fetched: number;
  upserted: number;
  linksCreated: number;
  errors: Array<{ url: string; message: string }>;
}

async function fetchText(fetcher: FetchFn, url: string): Promise<string> {
  const response = await fetcher(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return response.text();
}

async function syncLinksForResolution(
  pool: Pool,
  source: CatalogResolution,
  rawText: string,
  catalog: CatalogResolution[]
): Promise<number> {
  const refs = extractReferences(rawText);
  await pool.query(
    `DELETE FROM resolution_links
     WHERE source_resolution_id = $1 AND confirmed_by IS NULL`,
    [source.id]
  );

  let created = 0;
  for (const ref of refs) {
    const resolved = resolveReference(ref, source, catalog);
    await pool.query(
      `INSERT INTO resolution_links (
         source_resolution_id,
         target_resolution_id,
         raw_reference,
         target_number,
         target_year,
         relation_type,
         resolution_status,
         confidence,
         uncertainty_reason
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        source.id,
        resolved.targetResolutionId,
        ref.rawReference,
        ref.targetNumber,
        resolved.resolvedYear ?? ref.targetYear,
        ref.relationType,
        resolved.status,
        resolved.confidence,
        resolved.uncertaintyReason,
      ]
    );
    created += 1;
  }

  return created;
}

/**
 * Crawls Sibiu HCL search & detail pages politely, upserts resolutions,
 * and extracts/resolves inter-resolution references.
 */
export async function crawlSibiuResolutions(
  options: CrawlSibiuOptions
): Promise<CrawlSummary> {
  const baseUrl = options.baseUrl ?? SIBIU_BASE_URL;
  const summary: CrawlSummary = {
    fetched: 0,
    upserted: 0,
    linksCreated: 0,
    errors: [],
  };

  const ingested: Array<{ source: CatalogResolution; rawText: string }> = [];

  for (const year of options.years) {
    let page = 1;
    let totalPages = 1;

    while (page <= totalPages) {
      if (options.limit !== undefined && summary.fetched >= options.limit) {
        break;
      }

      const searchUrl = buildSibiuSearchUrl(year, page, baseUrl);
      const searchHtml = await fetchText(options.fetcher, searchUrl);
      const parsedPage = parseSibiuSearchResults(searchHtml);
      totalPages = parsedPage.totalPages;

      if (parsedPage.items.length === 0) {
        break;
      }

      for (const item of parsedPage.items) {
        if (options.limit !== undefined && summary.fetched >= options.limit) {
          break;
        }

        const detailUrl = new URL(item.detailUrl, baseUrl).toString();
        try {
          const detailHtml = await fetchText(options.fetcher, detailUrl);
          summary.fetched += 1;

          const detail = parseSibiuDetailPage(detailHtml, {
            number: item.number,
            year: item.year,
            title: item.title,
            sourceUrl: detailUrl,
          });

          const upsertRes = await options.pool.query<{ id: number }>(
            `INSERT INTO resolutions (number, year, adopted_at, title, initiator, source_url, raw_text)
             VALUES ($1, $2, $3::date, $4, $5, $6, $7)
             ON CONFLICT (number, year) DO UPDATE SET
               adopted_at = EXCLUDED.adopted_at,
               title = EXCLUDED.title,
               initiator = EXCLUDED.initiator,
               source_url = EXCLUDED.source_url,
               raw_text = EXCLUDED.raw_text,
               updated_at = NOW()
             RETURNING id`,
            [
              detail.number,
              detail.year,
              detail.adoptedAt,
              detail.title,
              detail.initiator,
              detail.sourceUrl,
              detail.rawText,
            ]
          );

          summary.upserted += 1;
          ingested.push({
            source: {
              id: upsertRes.rows[0].id,
              number: detail.number,
              year: detail.year,
              adoptedAt: detail.adoptedAt,
            },
            rawText: detail.rawText,
          });

          options.onProgress?.({
            year: detail.year,
            number: detail.number,
            title: detail.title,
          });
        } catch (err) {
          summary.errors.push({
            url: detailUrl,
            message: err instanceof Error ? err.message : String(err),
          });
        }
      }

      page += 1;
    }
  }

  if (ingested.length > 0) {
    const catalogRes = await options.pool.query<{
      id: number;
      number: number;
      year: number;
      adopted_at: string;
    }>("SELECT id, number, year, adopted_at::text FROM resolutions");

    const catalog: CatalogResolution[] = catalogRes.rows.map((r) => ({
      id: r.id,
      number: r.number,
      year: r.year,
      adoptedAt: r.adopted_at,
    }));

    for (const item of ingested) {
      summary.linksCreated += await syncLinksForResolution(
        options.pool,
        item.source,
        item.rawText,
        catalog
      );
    }
  }

  return summary;
}
