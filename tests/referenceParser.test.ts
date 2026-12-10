import { describe, expect, it } from "vitest";
import {
  extractReferences,
  resolveReference,
  type CatalogResolution,
} from "../src/domain/referenceParser";

const catalog: CatalogResolution[] = [
  { id: 1, number: 45, year: 2021, adoptedAt: "2021-04-10" },
  { id: 2, number: 45, year: 2023, adoptedAt: "2023-05-12" },
  { id: 3, number: 12, year: 2022, adoptedAt: "2022-02-01" },
  { id: 4, number: 88, year: 2024, adoptedAt: "2024-06-20" },
];

describe("extractReferences", () => {
  it("extracts HCL nr. X/YYYY with modifies relation", () => {
    const refs = extractReferences("Art. 1. Se modifică HCL nr. 45/2021 privind taxele locale.");
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({
      targetNumber: 45,
      targetYear: 2021,
      relationType: "modifies",
    });
  });

  it("extracts Hotărârea nr. X din YYYY with repeals relation", () => {
    const refs = extractReferences("Se abrogă Hotărârea nr. 12 din 2022 a Consiliului Local.");
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({
      targetNumber: 12,
      targetYear: 2022,
      relationType: "repeals",
    });
  });

  it("extracts H.C.L. X/YYYY with amends relation", () => {
    const refs = extractReferences("Se completează H.C.L. 45/2023 cu anexa 2.");
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({
      targetNumber: 45,
      targetYear: 2023,
      relationType: "amends",
    });
  });

  it("extracts reference without year", () => {
    const refs = extractReferences("Art. 2. Se modifică art. 3 din HCL nr. 45.");
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({
      targetNumber: 45,
      targetYear: null,
      relationType: "modifies",
    });
  });

  it("extracts multiple references from one text", () => {
    const refs = extractReferences(
      "Se modifică HCL nr. 12/2022 și se abrogă Hotărârea nr. 45/2021."
    );
    expect(refs).toHaveLength(2);
    expect(refs[0].relationType).toBe("modifies");
    expect(refs[1].relationType).toBe("repeals");
  });
});

describe("resolveReference", () => {
  const source: CatalogResolution = {
    id: 99,
    number: 100,
    year: 2024,
    adoptedAt: "2024-09-01",
  };

  it("resolves explicit number/year when found in catalog", () => {
    const [ref] = extractReferences("Se modifică HCL nr. 45/2021.");
    const res = resolveReference(ref, source, catalog);
    expect(res.status).toBe("auto_resolved");
    expect(res.targetResolutionId).toBe(1);
  });

  it("resolves missing year from nearby context year", () => {
    const [ref] = extractReferences(
      "Având în vedere reglementările din anul 2021, se abrogă art. 3 din HCL nr. 45."
    );
    const res = resolveReference(ref, source, catalog);
    expect(res.status).toBe("auto_resolved");
    expect(res.targetResolutionId).toBe(1);
    expect(res.resolvedYear).toBe(2021);
  });

  it("marks ambiguous when year is missing and 2+ candidates exist", () => {
    const [ref] = extractReferences("Se modifică art. 3 din HCL nr. 45.");
    const res = resolveReference(ref, source, catalog);
    expect(res.status).toBe("ambiguous");
    expect(res.targetResolutionId).toBeNull();
    expect(res.uncertaintyReason).toContain("multiple");
  });

  it("auto-resolves missing year when only one prior candidate exists", () => {
    const [ref] = extractReferences("Se completează HCL nr. 12.");
    const res = resolveReference(ref, source, catalog);
    expect(res.status).toBe("auto_resolved");
    expect(res.targetResolutionId).toBe(3);
  });

  it("marks ambiguous when no matching candidate exists in catalog", () => {
    const [ref] = extractReferences("Se abrogă HCL nr. 999/2020.");
    const res = resolveReference(ref, source, catalog);
    expect(res.status).toBe("ambiguous");
    expect(res.targetResolutionId).toBeNull();
  });
});
