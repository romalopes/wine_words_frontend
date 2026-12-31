import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { Mock } from "vitest";
import ApiHealth from "./ApiHealth";
import { APP_VERSION } from "../../constants/versions";
import { API_CHECKS, isWriteCheck } from "../../services/apiHealth/apiHealthConfig";
import type { ApiCheck } from "../../services/apiHealth/apiHealthConfig";
import type { HealthCheckOptions } from "../../services/apiHealth/healthRunner";

// Mock the health runner so the component receives canned results instead of
// making real HTTP requests. `runWriteFlow` must be present too: the component
// imports it, and Vitest throws when a mocked module is missing a named export
// the importer asks for.
const mockRunCheck: Mock = vi.fn();
const mockRunWriteFlow: Mock = vi.fn();

vi.mock("../../services/apiHealth/healthRunner", () => ({
  runCheck: (check: ApiCheck, options?: HealthCheckOptions) =>
    mockRunCheck(check, options),
  runWriteFlow: (check: ApiCheck, options?: HealthCheckOptions) =>
    mockRunWriteFlow(check, options),
}));

// Mock the token getters so no real localStorage/network is touched. Both are
// handed to the runner: the Bearer token for `requiresAuth` checks, and the
// test-access gate token which the gate expects on EVERY /api/v1 request.
vi.mock("../../services/api", () => ({
  getAuthToken: () => "fake-token",
  getTestAccessToken: () => "fake-test-access-token",
}));

// Mock the auth context so the component doesn't try to talk to a real API.
// The user must be an Admin, otherwise the component renders the
// "no permission" message instead of the diagnostics UI.
vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: 1, email: "admin@example.com", roles: ["Admin"] },
    isAuthenticated: true,
    loading: false,
  }),
}));

// The detailed check result is keyed by check id "system-detailed".
const detailedResult = {
  id: "system-detailed",
  name: "Detailed Infrastructure Health",
  category: "System",
  passed: true,
  status: 200,
  expectedStatus: 200,
  latencyMs: 120,
  latencyRating: "excellent",
  payload: { status: "ok", version: "0.0.23", service: "wine-api" },
  requestHeaders: {},
  error: null,
  retried: false,
};

const mismatchResult = {
  ...detailedResult,
  payload: { status: "ok", version: "0.0.22", service: "wine-api" },
};

// The process-memory report is keyed by check id "system-processes" and feeds
// the RSS / GC section of the infrastructure panel.
const processesResult = {
  id: "system-processes",
  name: "Process Memory (Puma + Solid Queue)",
  category: "System",
  passed: true,
  status: 200,
  expectedStatus: 200,
  latencyMs: 90,
  latencyRating: "excellent",
  payload: {
    generated_at: "2026-12-30T16:51:32Z",
    hostname: "srv-123",
    current: {
      pid: 36,
      ppid: 1,
      rss_kb: 204_800,
      rss_mb: 200,
      threads: 6,
      kind: "puma",
      gc: {
        count: 120,
        minor_gc_count: 117,
        major_gc_count: 3,
        heap_live_slots: 500_000,
        heap_free_slots: 200_000,
        heap_allocated_pages: 900,
        total_allocated_objects: 1_500_000,
        total_freed_objects: 1_000_000,
        malloc_increase_bytes: 0,
        time_ms: 132.6,
      },
    },
    processes: [
      { pid: 36, ppid: 1, rss_kb: 204_800, rss_mb: 200, threads: 6, kind: "puma", name: null },
      {
        pid: 63,
        ppid: 52,
        rss_kb: 102_400,
        rss_mb: 100,
        threads: 3,
        kind: "solid_queue_worker",
        name: "worker-abc",
      },
    ],
    totals: { process_count: 2, rss_kb: 307_200, rss_mb: 300 },
  },
  requestHeaders: {},
  error: null,
  retried: false,
};

// Locate the "Test" button that belongs to a given check row. Each row renders
// the check name and its action buttons inside the same `div[class*='row']`
// element, so we pick the button whose row text contains the check name. This
// avoids depending on DOM order or on the exact CSS-module class hashes.
function testButtonFor(checkName: string) {
  const buttons = screen.getAllByRole("button", { name: /^Test$/i });
  const button = buttons.find((b) =>
    b.closest("div[class*='row']")?.textContent?.includes(checkName),
  );
  if (!button) throw new Error(`No Test button found for "${checkName}"`);
  return button;
}

describe("ApiHealth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the health interface heading", () => {
    render(
      <MemoryRouter>
        <ApiHealth />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: /API Health/i }),
    ).toBeInTheDocument();
  });

  it("displays the backend/API version from the detailed check payload", async () => {
    mockRunCheck.mockResolvedValueOnce(detailedResult);

    render(
      <MemoryRouter>
        <ApiHealth />
      </MemoryRouter>,
    );

    await userEvent.click(testButtonFor("Detailed Infrastructure Health"));

    // The backend version should appear in the version notice.
    await waitFor(() => {
      expect(screen.getByText(/backend 0\.0\.23/i)).toBeInTheDocument();
    });

    // The runner must be handed a token getter that reads the *persisted*
    // token, not a value from React state — plus the test-access gate token,
    // because the gate covers every /api/v1 request the runner fires.
    const call = mockRunCheck.mock.calls[0];
    if (!call) throw new Error("runCheck was never called");
    const options = call[1] as HealthCheckOptions;
    if (!options.getAuthToken) throw new Error("no token getter was passed");
    expect(options.getAuthToken()).toBe("fake-token");
    if (!options.getTestAccessToken) {
      throw new Error("no test-access token getter was passed");
    }
    expect(options.getTestAccessToken()).toBe("fake-test-access-token");
  });

  it("displays backend version 0.0.22 when the API reports 0.0.22, even though React is 0.0.23", async () => {
    mockRunCheck.mockResolvedValueOnce(mismatchResult);

    render(
      <MemoryRouter>
        <ApiHealth />
      </MemoryRouter>,
    );

    await userEvent.click(testButtonFor("Detailed Infrastructure Health"));

    // Wait for the async update — the backend version must come from the API
    // response (0.0.22), not from APP_VERSION (0.0.23).
    await waitFor(() => {
      expect(
        screen.getByText(
          /Version mismatch: backend reports 0\.0\.22 but frontend expects 0\.0\.23/i,
        ),
      ).toBeInTheDocument();
    });

    // The header meta renders the backend version inside a <code> element.
    expect(
      screen.getByText("0.0.22", { selector: "code" }),
    ).toBeInTheDocument();

    // It must not claim the backend is on the frontend's version.
    expect(
      screen.queryByText(/Version match: backend 0\.0\.23/i),
    ).not.toBeInTheDocument();
  });

  it("the version match check validates against APP_VERSION", () => {
    const versionCheck = API_CHECKS.find(
      (c) => c.id === "system-version-match",
    );
    if (!versionCheck) throw new Error("the version match check is missing");
    // Only this check validates; without a validator the assertion is vacuous.
    if (!versionCheck.validate) throw new Error("the check has no validator");
    expect(versionCheck.validate({ version: APP_VERSION })).toBe(true);
    expect(versionCheck.validate({ version: "0.0.22" })).toBe(false);
  });

  // The unauthenticated-rejection guard must drop EVERY credential. Since the
  // runner started sharing the Devise session cookie, a cookie-less Bearer
  // header is no longer "unauthenticated" — without the omit the API answers
  // 200 for the signed-in admin and the guard proves nothing.
  it("the unauthenticated-rejection guard sends no credentials at all", () => {
    const guard = API_CHECKS.find((c) => c.id === "auth-me-rejected");
    if (!guard) throw new Error("the unauthenticated-rejection check is missing");
    expect(guard.credentialsMode).toBe("omit");
    expect(guard.expectedStatus).toBe(401);
  });

  // --- Notification test sandbox ---------------------------------------------

  it("renders the Send Test Notification sandbox", () => {
    render(
      <MemoryRouter>
        <ApiHealth />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: /Send Test Notification/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Send Test Notification/i }),
    ).toBeInTheDocument();
  });

  it("sends the test notification and shows the unread count the bell will display", async () => {
    mockRunCheck.mockResolvedValueOnce({
      id: "notifications-send-test",
      name: "Send Test Notification",
      category: "Notifications",
      passed: true,
      status: 200,
      expectedStatus: 200,
      latencyMs: 80,
      latencyRating: "excellent",
      payload: {
        status: "delivered",
        notification_id: 42,
        notification_type: "health_test",
        message: "API Health test notification",
        unread_count: 2,
        delivered_at: "2026-01-11T00:00:00.000Z",
      },
      requestHeaders: {},
      error: null,
      retried: false,
    });

    render(
      <MemoryRouter>
        <ApiHealth />
      </MemoryRouter>,
    );

    await userEvent.click(
      screen.getByRole("button", { name: /Send Test Notification/i }),
    );

    // The bell's badge number must be surfaced: "the new notification is
    // reflected in the bell" is verified against the real unread count.
    await waitFor(() => {
      expect(screen.getByText(/^2$/)).toBeInTheDocument();
      expect(screen.getByText(/Unread \(bell badge\)/i)).toBeInTheDocument();
    });
    expect(
      screen.getByRole("link", { name: /View notifications/i }),
    ).toHaveAttribute("href", "/notifications");

    // The runner must be handed the notification check with the persisted
    // token getter, mirroring how every other manual diagnostic runs.
    const call = mockRunCheck.mock.calls[0];
    if (!call) throw new Error("runCheck was never called");
    const check = call[0] as ApiCheck;
    expect(check.id).toBe("notifications-send-test");
    const options = call[1] as HealthCheckOptions;
    if (!options.getAuthToken) throw new Error("no token getter was passed");
    expect(options.getAuthToken()).toBe("fake-token");
  });

  // --- Process memory report -------------------------------------------------

  it("renders per-process RSS and GC counters from the process memory check", async () => {
    mockRunCheck.mockResolvedValueOnce(processesResult);

    render(
      <MemoryRouter>
        <ApiHealth />
      </MemoryRouter>,
    );

    await userEvent.click(testButtonFor("Process Memory (Puma + Solid Queue)"));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /Process memory \(RSS\)/i }),
      ).toBeInTheDocument();
    });

    // Totals and the serving process's GC counters.
    expect(screen.getByText("Total RSS (MB)")).toBeInTheDocument();
    expect(screen.getByText("Heap live slots")).toBeInTheDocument();
    expect(screen.getByText("500000")).toBeInTheDocument();
    expect(screen.getByText("3 / 117")).toBeInTheDocument();
    expect(screen.getByText("132.6")).toBeInTheDocument();

    // Every process of the hierarchy is listed with its own RSS.
    expect(screen.getByText("100 MB · 3 threads")).toBeInTheDocument();
    expect(screen.getAllByText("200 MB · 6 threads").length).toBeGreaterThan(0);
    expect(screen.getByText(/solid queue worker · pid 63/i)).toBeInTheDocument();
  });

  // --- Probe load ------------------------------------------------------------

  it("runs the checks in small batches instead of one burst", async () => {
    let inFlight = 0;
    let peak = 0;
    mockRunCheck.mockImplementation(async (check: ApiCheck) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 1));
      inFlight -= 1;
      return {
        id: check.id,
        name: check.name,
        category: check.category,
        passed: true,
        status: 200,
        expectedStatus: 200,
        latencyMs: 1,
        latencyRating: "excellent",
        payload: {},
        requestHeaders: {},
        error: null,
        retried: false,
      };
    });

    render(
      <MemoryRouter>
        <ApiHealth />
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByRole("button", { name: /Run All Checks/i }));

    const regularChecks = API_CHECKS.filter((check) => !isWriteCheck(check));
    await waitFor(() =>
      expect(mockRunCheck).toHaveBeenCalledTimes(regularChecks.length),
    );
    // A single Promise.all over every check queues all ~30 requests on Puma's
    // 3 threads; the page must never be the load it is measuring.
    expect(peak).toBeLessThanOrEqual(4);
  });
});
