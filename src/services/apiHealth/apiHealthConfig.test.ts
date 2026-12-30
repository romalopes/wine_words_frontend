import { API_CHECKS } from "./apiHealthConfig";

// Paths served by `render_paginated`: without `page` the endpoint returns the
// whole table, so a probe that forgets the parameter turns "Run All Checks"
// into a full-catalogue request (305 wines, 2.1 s, in the 2026-12-30 log).
const PAGINATED_PATHS = [ "/wines", "/producers", "/regions", "/grapes" ];

describe("api health check configuration", () => {
  it("paginates every list probe", () => {
    const probes = API_CHECKS.filter(
      (check) =>
        check.method === "GET" &&
        PAGINATED_PATHS.includes(check.url.split("?")[0] ?? ""),
    );

    expect(probes.length).toBeGreaterThan(0);
    for (const probe of probes) {
      expect(probe.url).toContain("page=1");
      expect(probe.url).toMatch(/per_page=\d+/);
      expect(probe.validate).toBeTypeOf("function");
    }
  });

  it("validates the paginated envelope instead of a bare array", () => {
    const check = API_CHECKS.find((candidate) => candidate.id === "wines-list");

    expect(
      check?.validate?.({ items: [], page: 1, per_page: 5, total_count: 0, total_pages: 0 }),
    ).toBe(true);
    expect(check?.validate?.([ { id: 1 } ])).toBe(false);
    expect(check?.validate?.({ items: [] })).toBe(false);
  });
});
