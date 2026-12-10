import { describe, expect, it } from "vitest";
import {
  computeResolutionStateAt,
  type LifecycleLink,
  type LifecycleResolution,
} from "../src/domain/hclLifecycle";

const resolutions: LifecycleResolution[] = [
  { id: 1, number: 45, year: 2022, adoptedAt: "2022-05-10", title: "Taxe locale" },
  { id: 2, number: 10, year: 2024, adoptedAt: "2024-02-01", title: "Modificare taxe" },
  { id: 3, number: 70, year: 2024, adoptedAt: "2024-06-15", title: "Abrogare taxe" },
];

const links: LifecycleLink[] = [
  {
    id: 101,
    sourceResolutionId: 2,
    targetResolutionId: 1,
    relationType: "modifies",
    resolutionStatus: "confirmed",
  },
  {
    id: 102,
    sourceResolutionId: 3,
    targetResolutionId: 1,
    relationType: "repeals",
    resolutionStatus: "auto_resolved",
  },
];

describe("computeResolutionStateAt", () => {
  it("returns in_vigoare before any modification", () => {
    const state = computeResolutionStateAt(1, "2023-12-01", resolutions, links);
    expect(state.status).toBe("in_vigoare");
    expect(state.chain).toHaveLength(0);
  });

  it("returns modificata_partial in March 2024 after HCL 10/2024", () => {
    const state = computeResolutionStateAt(1, "2024-03-15", resolutions, links);
    expect(state.status).toBe("modificata_partial");
    expect(state.chain).toHaveLength(1);
    expect(state.chain[0].sourceResolutionId).toBe(2);
  });

  it("returns abrogata in July 2024 after HCL 70/2024", () => {
    const state = computeResolutionStateAt(1, "2024-07-01", resolutions, links);
    expect(state.status).toBe("abrogata");
    expect(state.chain).toHaveLength(2);
  });

  it("ignores ambiguous or rejected links but reports them as uncertainties", () => {
    const mixedLinks: LifecycleLink[] = [
      {
        id: 201,
        sourceResolutionId: 3,
        targetResolutionId: 1,
        relationType: "repeals",
        resolutionStatus: "ambiguous",
      },
    ];
    const state = computeResolutionStateAt(1, "2024-07-01", resolutions, mixedLinks);
    expect(state.status).toBe("in_vigoare");
    expect(state.uncertainties).toHaveLength(1);
    expect(state.uncertainties[0].linkId).toBe(201);
  });

  it("handles apparent cycles safely without infinite recursion", () => {
    const cyclicLinks: LifecycleLink[] = [
      {
        id: 301,
        sourceResolutionId: 2,
        targetResolutionId: 1,
        relationType: "modifies",
        resolutionStatus: "confirmed",
      },
      {
        id: 302,
        sourceResolutionId: 1,
        targetResolutionId: 2,
        relationType: "modifies",
        resolutionStatus: "confirmed",
      },
    ];
    const state = computeResolutionStateAt(1, "2025-01-01", resolutions, cyclicLinks);
    expect(state.status).toBe("modificata_partial");
    expect(state.cycleDetected).toBe(true);
  });
});
