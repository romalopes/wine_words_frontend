import { runCheck, runWriteFlow } from "./healthRunner";
import type { ApiCheck } from "./apiHealthConfig";

const emailCheck: ApiCheck = {
  id: "email-send-test",
  category: "Email Diagnostics",
  name: "Send Test E-mail",
  method: "POST",
  url: "/health/email/test",
  expectedStatus: 200,
  requiresAuth: true,
};

const publicCheck: ApiCheck = {
  id: "system-liveness",
  category: "System",
  name: "Public Liveness Check",
  method: "GET",
  url: "/health",
  expectedStatus: 200,
  requiresAuth: false,
};

const jsonResponse = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("runCheck", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("forwards a supplied JSON body to authenticated POST checks", async () => {
    const body = JSON.stringify({
      to: "ops@example.com",
      content: "Email delivery diagnostic",
      subject: "Test message",
    });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: "delivered" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      runCheck(emailCheck, { getAuthToken: () => "test-token", body }),
    ).resolves.toMatchObject({ passed: true, status: 200 });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/health\/email\/test$/),
      expect.objectContaining({
        method: "POST",
        body,
        headers: expect.objectContaining({
          Accept: "application/json",
          Authorization: "Bearer test-token",
          "Content-Type": "application/json",
        }),
      }),
    );
  });

  // The SPA and the API share a Devise session (CORS allows credentials), and
  // the health checks must be able to authenticate through it exactly like the
  // shared request() transport does — without the cookie a stale Bearer token
  // 401s with "Signature has expired" while the rest of the app still works.
  it("sends cookies on every request (credentials: include)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);

    await runCheck(publicCheck, {});

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/health$/),
      expect.objectContaining({ credentials: "include" }),
    );
  });

  // The private test-access gate covers every /api/v1 route — including public
  // checks — so the header goes out whenever the app holds a token, exactly
  // like the shared request() transport does.
  it("attaches the test-access token even to checks that need no auth", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);

    await runCheck(publicCheck, { getTestAccessToken: () => "gate-token" });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        headers: expect.objectContaining({ "X-Test-Access-Token": "gate-token" }),
      }),
    );
  });

  it("omits the test-access header when no token is held", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);

    await runCheck(publicCheck, { getTestAccessToken: () => null });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["X-Test-Access-Token"]).toBeUndefined();
  });

  // Guard checks that must prove rejection with no credentials at all override
  // the default: with the shared session cookie attached the API authenticates
  // the request (200), so "no Authorization header" alone proves nothing.
  it("honours credentialsMode omit for credential-less guard checks", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: "x" }, 401));
    vi.stubGlobal("fetch", fetchMock);

    await runCheck({ ...publicCheck, id: "auth-me-rejected", credentialsMode: "omit" }, {});

    expect(fetchMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ credentials: "omit" }),
    );
  });
});

describe("runWriteFlow", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("authenticates the create/delete pair with Bearer, gate header and cookies", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: 42 }, 201))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      runWriteFlow(
        {
          ...publicCheck,
          id: "write-producer-create-delete",
          method: "POST",
          url: "/producers",
          expectedStatus: 201,
          requiresAuth: true,
        },
        {
          getAuthToken: () => "test-token",
          getTestAccessToken: () => "gate-token",
        },
      ),
    ).resolves.toMatchObject({ passed: true, status: 201 });

    const [createUrl, createInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(createUrl).toMatch(/\/producers$/);
    expect((createInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-token",
    );
    expect((createInit.headers as Record<string, string>)["X-Test-Access-Token"]).toBe(
      "gate-token",
    );
    expect(createInit.credentials).toBe("include");

    const [deleteUrl, deleteInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(deleteUrl).toMatch(/\/producers\/42$/);
    expect(deleteInit.credentials).toBe("include");
  });
});