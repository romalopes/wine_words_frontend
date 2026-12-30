import {
  isSearchIndexHealthy,
  isSearchIndexPayload,
  describeSearchIndexFailure,
  isNotificationTestDelivered,
  isProcessesPayload,
  describeProcessesFailure,
  isPaginatedListPayload,
  describePaginatedListFailure,
} from "./apiHealthValidators";

/**
 * The search-index check exists because the failure it catches is invisible:
 * an unbuilt tsvector answers every `?query=` with an empty list, so the API
 * looks healthy while search silently returns nothing.
 */
describe("search index health validators", () => {
  const healthy = {
    status: "ok",
    reviews: { total: 48, indexed: 48, missing: 0 },
    articles: { total: 12, indexed: 12, missing: 0 },
  };

  it("accepts a fully built index", () => {
    expect(isSearchIndexPayload(healthy)).toBe(true);
    expect(isSearchIndexHealthy(healthy)).toBe(true);
  });

  it("rejects a payload that is missing the vector counts", () => {
    expect(isSearchIndexPayload({ status: "ok" })).toBe(false);
    expect(isSearchIndexPayload(null)).toBe(false);
    expect(isSearchIndexHealthy({ status: "degraded" })).toBe(false);
  });

  it("fails when rows were never indexed", () => {
    const degraded = {
      status: "degraded",
      reviews: { total: 48, indexed: 0, missing: 48 },
      articles: { total: 12, indexed: 12, missing: 0 },
    };

    expect(isSearchIndexHealthy(degraded)).toBe(false);
  });

  it("names the unindexed counts and the repair command", () => {
    const degraded = {
      status: "degraded",
      reviews: { total: 48, indexed: 0, missing: 48 },
      articles: { total: 12, indexed: 0, missing: 12 },
    };

    expect(describeSearchIndexFailure(degraded)).toBe(
      "48 review(s) and 12 article(s) are not indexed, so search cannot find them — run `bin/rails search:reindex`",
    );
  });

  it("explains the expected shape when the payload is unrecognisable", () => {
    expect(describeSearchIndexFailure(null)).toContain("reviews: { total, missing }");
  });
});

/**
 * The send-test-notification diagnostic exists to prove a notification is not
 * just created but actually reflected in the bell, whose badge is driven by the
 * delivered-unread count. The validator therefore rejects any payload that does
 * not carry a positive integer unread count.
 */
describe("notification test health validator", () => {
  const delivered = {
    status: "delivered",
    notification_id: 42,
    notification_type: "health_test",
    message: "API Health test notification",
    unread_count: 2,
    delivered_at: "2026-01-11T00:00:00.000Z",
  };

  it("accepts a delivered notification whose unread count reaches the bell", () => {
    expect(isNotificationTestDelivered(delivered)).toBe(true);
  });

  it("rejects a payload that does not prove the bell will light up", () => {
    expect(isNotificationTestDelivered({ ...delivered, unread_count: 0 })).toBe(false);
    expect(isNotificationTestDelivered({ ...delivered, status: "failed" })).toBe(false);
    expect(
      isNotificationTestDelivered({
        ...delivered,
        notification_type: "wine_package_deadline",
      }),
    ).toBe(false);
    expect(isNotificationTestDelivered({ ...delivered, notification_id: "42" })).toBe(false);
    expect(isNotificationTestDelivered({ ...delivered, unread_count: 1.5 })).toBe(false);
    expect(isNotificationTestDelivered({ ...delivered, unread_count: "2" })).toBe(false);
    expect(isNotificationTestDelivered({ ...delivered, message: undefined })).toBe(false);
    expect(isNotificationTestDelivered(null)).toBe(false);
    expect(isNotificationTestDelivered("delivered")).toBe(false);
  });
});

/**
 * The process-memory report only helps when it names the processes and the GC
 * counters of the one that served the request: a payload without them cannot
 * attribute a restart to Puma or to a Solid Queue process.
 */
describe("process memory health validator", () => {
  const report = {
    generated_at: "2026-12-30T16:51:32Z",
    hostname: "srv-123",
    current: {
      pid: 36,
      ppid: 1,
      rss_kb: 204_800,
      rss_mb: 200,
      threads: 6,
      kind: "puma",
      gc: { count: 120, major_gc_count: 3, minor_gc_count: 117, heap_live_slots: 500_000, time_ms: 132.6 },
    },
    processes: [
      { pid: 36, ppid: 1, rss_kb: 204_800, rss_mb: 200, threads: 6, kind: "puma" },
      { pid: 63, ppid: 52, rss_kb: 102_400, rss_mb: 100, threads: 3, kind: "solid_queue_worker" },
    ],
    totals: { process_count: 2, rss_kb: 307_200, rss_mb: 300 },
  };

  it("accepts a report that names the processes and the serving process GC counters", () => {
    expect(isProcessesPayload(report)).toBe(true);
  });

  it("rejects a report that cannot attribute memory to a process", () => {
    expect(isProcessesPayload({ ...report, processes: [] })).toBe(false);
    expect(isProcessesPayload({ ...report, current: undefined })).toBe(false);
    expect(isProcessesPayload({ ...report, totals: undefined })).toBe(false);
    expect(isProcessesPayload({ ...report, processes: [{ kind: "puma" }] })).toBe(false);
    expect(isProcessesPayload(null)).toBe(false);
    expect(isProcessesPayload("[]")).toBe(false);
  });

  it("lists the process kinds in the failure description", () => {
    expect(describeProcessesFailure(report)).toContain("2 process(es)");
    expect(describeProcessesFailure(report)).toContain("solid_queue_worker");
  });

  it("explains the expected shape when the payload is unrecognisable", () => {
    expect(describeProcessesFailure(null)).toContain("processes: [{ pid, kind, rss_mb }]");
  });
});

/**
 * The list endpoints only bound their response when `page` is supplied. The
 * probes therefore validate the paginated envelope — a bare array means the
 * request went out unpaginated and pulled the whole table.
 */
describe("paginated list health validator", () => {
  const envelope = { items: [ { id: 1 } ], page: 1, per_page: 5, total_count: 42, total_pages: 9 };

  it("accepts a paginated envelope", () => {
    expect(isPaginatedListPayload(envelope)).toBe(true);
  });

  it("rejects the unpaginated bare array and incomplete envelopes", () => {
    expect(isPaginatedListPayload([ { id: 1 } ])).toBe(false);
    expect(isPaginatedListPayload({ items: [ { id: 1 } ] })).toBe(false);
    expect(isPaginatedListPayload({ ...envelope, total_pages: "9" })).toBe(false);
    expect(isPaginatedListPayload(null)).toBe(false);
  });

  it("names what is wrong with the payload", () => {
    expect(describePaginatedListFailure([ { id: 1 } ])).toContain("paginated envelope");
    expect(describePaginatedListFailure({ page: 1 })).toContain("`items`");
  });
});
