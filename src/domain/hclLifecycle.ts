import type { RelationType } from "./referenceParser";

export type ResolutionStatus = "in_vigoare" | "modificata_partial" | "abrogata";

export interface LifecycleResolution {
  id: number;
  number: number;
  year: number;
  adoptedAt: string;
  title: string;
}

export interface LifecycleLink {
  id: number;
  sourceResolutionId: number;
  targetResolutionId: number | null;
  relationType: RelationType;
  resolutionStatus: "auto_resolved" | "ambiguous" | "confirmed" | "rejected";
}

export interface LifecycleChainEntry {
  linkId: number;
  sourceResolutionId: number;
  sourceNumber: number;
  sourceYear: number;
  adoptedAt: string;
  relationType: RelationType;
}

export interface LifecycleUncertainty {
  linkId: number;
  sourceResolutionId: number;
  relationType: RelationType;
  resolutionStatus: string;
}

export interface ResolutionStateResult {
  resolutionId: number;
  asOfDate: string;
  status: ResolutionStatus;
  chain: LifecycleChainEntry[];
  uncertainties: LifecycleUncertainty[];
  cycleDetected: boolean;
}

/**
 * Computes the legal status of a resolution as of `targetDate` (YYYY-MM-DD)
 * from confirmed/auto-resolved incoming links, with cycle protection.
 */
export function computeResolutionStateAt(
  resolutionId: number,
  targetDate: string,
  resolutions: LifecycleResolution[],
  links: LifecycleLink[]
): ResolutionStateResult {
  const byId = new Map(resolutions.map((r) => [r.id, r]));
  const uncertainties: LifecycleUncertainty[] = [];
  const activeEntries: LifecycleChainEntry[] = [];

  for (const link of links) {
    if (link.targetResolutionId !== resolutionId) {
      continue;
    }
    const source = byId.get(link.sourceResolutionId);
    if (!source || source.adoptedAt > targetDate) {
      continue;
    }
    if (
      link.resolutionStatus === "ambiguous" ||
      link.resolutionStatus === "rejected"
    ) {
      if (link.resolutionStatus === "ambiguous") {
        uncertainties.push({
          linkId: link.id,
          sourceResolutionId: link.sourceResolutionId,
          relationType: link.relationType,
          resolutionStatus: link.resolutionStatus,
        });
      }
      continue;
    }

    activeEntries.push({
      linkId: link.id,
      sourceResolutionId: source.id,
      sourceNumber: source.number,
      sourceYear: source.year,
      adoptedAt: source.adoptedAt,
      relationType: link.relationType,
    });
  }

  activeEntries.sort((a, b) => a.adoptedAt.localeCompare(b.adoptedAt));

  let status: ResolutionStatus = "in_vigoare";
  for (const entry of activeEntries) {
    if (entry.relationType === "repeals") {
      status = "abrogata";
    } else if (status !== "abrogata") {
      status = "modificata_partial";
    }
  }

  const cycleDetected = detectCycle(resolutionId, links);

  return {
    resolutionId,
    asOfDate: targetDate,
    status,
    chain: activeEntries,
    uncertainties,
    cycleDetected,
  };
}

function detectCycle(startId: number, links: LifecycleLink[]): boolean {
  const adjacency = new Map<number, number[]>();
  for (const link of links) {
    if (
      link.targetResolutionId === null ||
      link.resolutionStatus === "rejected" ||
      link.resolutionStatus === "ambiguous"
    ) {
      continue;
    }
    const list = adjacency.get(link.targetResolutionId) ?? [];
    list.push(link.sourceResolutionId);
    adjacency.set(link.targetResolutionId, list);
  }

  const visited = new Set<number>();
  const stack = [...(adjacency.get(startId) ?? [])];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === startId) {
      return true;
    }
    if (visited.has(current)) {
      continue;
    }
    visited.add(current);
    for (const next of adjacency.get(current) ?? []) {
      stack.push(next);
    }
  }

  return false;
}
