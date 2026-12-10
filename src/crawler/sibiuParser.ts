export const SIBIU_BASE_URL = "https://e-serviciielectronice.sibiu.ro";

export interface SibiuSearchItem {
  number: number;
  year: number;
  title: string;
  detailUrl: string;
}

export interface SibiuSearchPage {
  totalResults: number;
  totalPages: number;
  items: SibiuSearchItem[];
}

export interface ParsedHclDetail {
  number: number;
  year: number;
  title: string;
  adoptedAt: string;
  initiator: string | null;
  rawText: string;
  sourceUrl: string;
}

const NAMED_ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&laquo;": "«",
  "&raquo;": "»",
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(nbsp|amp|lt|gt|quot|apos|laquo|raquo);|#39;/g, (m) =>
      NAMED_ENTITIES[m] ?? m
    )
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}

function stripTagsAndNormalize(html: string, preserveNewlines = false): string {
  let text = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ");

  if (preserveNewlines) {
    text = text
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|h[1-6]|tr|li)>/gi, "\n");
  }

  text = decodeHtmlEntities(text.replace(/<[^>]+>/g, " "));

  if (!preserveNewlines) {
    return text.replace(/\s+/g, " ").trim();
  }

  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && arr[idx - 1].length > 0))
    .join("\n")
    .trim();
}

/**
 * Builds the internal RegistruHCLResults search URL for a given year and page.
 */
export function buildSibiuSearchUrl(
  year: number,
  page = 1,
  baseUrl = SIBIU_BASE_URL
): string {
  const url = new URL("/Registratura/RegistruHCLResults", baseUrl);
  url.searchParams.set(
    "jsonQuery",
    JSON.stringify({
      Type: "Advanced",
      selAn: String(year),
      CurrentPage: String(page),
    })
  );
  return url.toString();
}

/**
 * Parses a RegistruHCLResults HTML fragment into items and pagination metadata.
 */
export function parseSibiuSearchResults(html: string): SibiuSearchPage {
  const totalMatch = html.match(/Rezultate:\s*(\d+)/i);
  const totalResults = totalMatch ? Number(totalMatch[1]) : 0;

  let maxPage = 1;
  const pageRegex = /data-page="(\d+)"/g;
  let pageMatch: RegExpExecArray | null;
  while ((pageMatch = pageRegex.exec(html)) !== null) {
    const p = Number(pageMatch[1]);
    if (p > maxPage) maxPage = p;
  }
  const totalPages = Math.max(maxPage, Math.ceil(totalResults / 20), 1);

  const items: SibiuSearchItem[] = [];
  const linkRegex =
    /<a[^>]*class="[^"]*se-hot-detaliu-link[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const detailUrl = decodeHtmlEntities(match[1].trim());
    const title = stripTagsAndNormalize(match[2], false);
    const nrMatch = detailUrl.match(/[?&]nr=(\d+)/i);
    const anMatch = detailUrl.match(/[?&]an=(\d{4})/i);

    if (nrMatch && anMatch) {
      items.push({
        number: Number(nrMatch[1]),
        year: Number(anMatch[1]),
        title,
        detailUrl,
      });
    }
  }

  return { totalResults, totalPages, items };
}

function parseAdoptedDate(text: string, fallbackYear: number): string {
  const adoptedMatch = text.match(
    /Adoptat[aă]\s+[îi]n\s+Sibiu\s+la\s+data\s+de\s+(\d{2})\.(\d{2})\.(\d{4})/i
  );
  const fallbackMatch = text.match(/din\s+data\s+de\s+(\d{2})\.(\d{2})\.(\d{4})/i);
  const match = adoptedMatch ?? fallbackMatch;

  if (!match) {
    return `${fallbackYear}-01-01`;
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function parseInitiator(text: string): string | null {
  const match = text.match(
    /(?:întocmit\s+de\s+ini[tț]iator|ini[tț]iator)\s+([^\r\n,;.]+)/i
  );
  return match ? match[1].trim() : null;
}

/**
 * Parses a DetaliuHCL HTML page into structured resolution metadata and plain text.
 */
export function parseSibiuDetailPage(
  html: string,
  fallback: {
    number: number;
    year: number;
    title?: string;
    sourceUrl: string;
  }
): ParsedHclDetail {
  const titleMatch = html.match(/<h2[^>]*class="[^"]*se-hot-titlu[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
  const title = titleMatch
    ? stripTagsAndNormalize(titleMatch[1], false)
    : fallback.title ?? `Hotărârea nr. ${fallback.number} din ${fallback.year}`;

  const detailMatch = html.match(
    /<div[^>]*class="[^"]*se-hot-detaliu[^"]*"[^>]*>([\s\S]*?)<\/div>/i
  );
  const rawHtmlBody = detailMatch ? detailMatch[1] : html;
  const rawText = stripTagsAndNormalize(rawHtmlBody, true);

  return {
    number: fallback.number,
    year: fallback.year,
    title,
    adoptedAt: parseAdoptedDate(rawText, fallback.year),
    initiator: parseInitiator(rawText),
    rawText,
    sourceUrl: fallback.sourceUrl,
  };
}
