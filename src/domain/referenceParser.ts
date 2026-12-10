export type RelationType = "modifies" | "repeals" | "amends";

export interface ExtractedReference {
  rawReference: string;
  targetNumber: number;
  targetYear: number | null;
  relationType: RelationType;
  contextSnippet: string;
}

export interface CatalogResolution {
  id: number;
  number: number;
  year: number;
  adoptedAt: string;
}

export interface ResolvedReference {
  status: "auto_resolved" | "ambiguous";
  targetResolutionId: number | null;
  resolvedYear: number | null;
  confidence: number;
  uncertaintyReason: string | null;
}

const REF_PATTERN =
  /(?:H\.?C\.?L\.?|Hot[aă]r[aâ]rea(?:\s+Consiliului\s+Local)?)\s*(?:nr\.?\s*)?(\d+)(?:\s*(?:\/|\bdin\b)\s*(\d{4}))?/gi;

function inferRelationType(prefixText: string): RelationType {
  const lower = prefixText.toLowerCase();
  if (/abrog[aă]/.test(lower)) {
    return "repeals";
  }
  if (/completeaz[aă]|completare/.test(lower)) {
    return "amends";
  }
  return "modifies";
}

/**
 * Extracts HCL references and their relation types from raw Romanian text.
 */
export function extractReferences(text: string): ExtractedReference[] {
  const results: ExtractedReference[] = [];
  const regex = new RegExp(REF_PATTERN.source, "gi");

  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const start = Math.max(0, match.index - 80);
    const end = Math.min(text.length, match.index + match[0].length + 40);
    const prefix = text.slice(start, match.index);

    results.push({
      rawReference: match[0].trim(),
      targetNumber: Number(match[1]),
      targetYear: match[2] ? Number(match[2]) : null,
      relationType: inferRelationType(prefix),
      contextSnippet: text.slice(start, end),
    });
  }

  return results;
}

/**
 * Resolves an extracted reference against a catalog of known resolutions.
 * Never guesses when multiple candidates match a yearless reference.
 */
export function resolveReference(
  ref: ExtractedReference,
  source: CatalogResolution,
  catalog: CatalogResolution[]
): ResolvedReference {
  const priorCatalog = catalog.filter(
    (item) => item.id !== source.id && item.adoptedAt <= source.adoptedAt
  );

  if (ref.targetYear !== null) {
    const exact = priorCatalog.find(
      (item) => item.number === ref.targetNumber && item.year === ref.targetYear
    );
    if (exact) {
      return {
        status: "auto_resolved",
        targetResolutionId: exact.id,
        resolvedYear: exact.year,
        confidence: 0.98,
        uncertaintyReason: null,
      };
    }
    return {
      status: "ambiguous",
      targetResolutionId: null,
      resolvedYear: ref.targetYear,
      confidence: 0,
      uncertaintyReason: `HCL ${ref.targetNumber}/${ref.targetYear} nu a fost găsit în catalog`,
    };
  }

  const contextYears = Array.from(
    ref.contextSnippet.matchAll(/\b(19\d{2}|20\d{2})\b/g)
  ).map((m) => Number(m[1]));

  if (contextYears.length === 1) {
    const contextMatch = priorCatalog.find(
      (item) =>
        item.number === ref.targetNumber && item.year === contextYears[0]
    );
    if (contextMatch) {
      return {
        status: "auto_resolved",
        targetResolutionId: contextMatch.id,
        resolvedYear: contextMatch.year,
        confidence: 0.85,
        uncertaintyReason: null,
      };
    }
  }

  const candidates = priorCatalog.filter(
    (item) => item.number === ref.targetNumber
  );

  if (candidates.length === 1) {
    return {
      status: "auto_resolved",
      targetResolutionId: candidates[0].id,
      resolvedYear: candidates[0].year,
      confidence: 0.8,
      uncertaintyReason: null,
    };
  }

  if (candidates.length > 1) {
    const years = candidates.map((c) => c.year).join(", ");
    return {
      status: "ambiguous",
      targetResolutionId: null,
      resolvedYear: null,
      confidence: 0.3,
      uncertaintyReason: `An lipsă cu multiple candidate pentru HCL nr. ${ref.targetNumber} (${years})`,
    };
  }

  return {
    status: "ambiguous",
    targetResolutionId: null,
    resolvedYear: null,
    confidence: 0,
    uncertaintyReason: `Nu există niciun candidat pentru HCL nr. ${ref.targetNumber}`,
  };
}
