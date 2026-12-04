import { describe, expect, it, vi } from "vitest";

import { type CreateAppInput, createApp } from "./app";
import { signAccessToken } from "./auth/access-token";
import type { StructuredLogger, StructuredLogRecord } from "./observability";
import type { ZeroDbProvider } from "./zero/db-provider";

const dbProvider = {} as ZeroDbProvider;

const jwtSecret = "test-jwt-secret";

const silentLogger: StructuredLogger = {
  info() {},

  error() {},
};

const defaultInput: CreateAppInput = {
  auth: {
    signup: async () => ({ kind: "forbidden" }),

    login: async () => ({ kind: "invalid_credentials" }),

    refresh: async () => ({ kind: "invalid_token" }),

    logout: async () => undefined,

    getMe: async () => ({ kind: "not_found" }),
  },
  households: {
    acceptHouseholdInvite: async () => ({ kind: "invalid_invite" }),
    createHouseholdInvite: async () => ({ kind: "forbidden" }),
  },
  exerciseMedia: {
    createUpload: async () => ({ kind: "forbidden" }),

    confirmUpload: async () => ({ kind: "forbidden" }),

    deleteAttachment: async () => ({ kind: "forbidden" }),

    readUrls: async () => ({ kind: "forbidden" }),
  },
  recipeImages: {
    confirmRecipeImageUpload: async () => ({ kind: "forbidden" }),

    createRecipeImageReadUrl: async () => ({ kind: "forbidden" }),

    createRecipeImageReadUrls: async () => ({ kind: "forbidden" }),

    createRecipeImageUpload: async () => ({ kind: "forbidden" }),
  },
  infrastructure: {
    zeroDbProvider: dbProvider,
    jwtSecret,
    isProduction: false,
    logger: silentLogger,

    readinessCheck: async () => undefined,
  },
};

type CreateTestAppOverrides = {
  [Group in keyof CreateAppInput]?: Partial<CreateAppInput[Group]>;
};

function createTestApp(overrides: CreateTestAppOverrides = {}) {
  return createApp({
    auth: { ...defaultInput.auth, ...overrides.auth },
    households: { ...defaultInput.households, ...overrides.households },
    recipeImages: { ...defaultInput.recipeImages, ...overrides.recipeImages },
    exerciseMedia: {
      ...defaultInput.exerciseMedia,
      ...overrides.exerciseMedia,
    },
    infrastructure: {
      ...defaultInput.infrastructure,
      ...overrides.infrastructure,
    },
  });
}

function createMemoryLogger() {
  const infoRecords: StructuredLogRecord[] = [];
  const errorRecords: StructuredLogRecord[] = [];

  return {
    logger: {
      info: (record) => infoRecords.push(record),

      error: (record) => errorRecords.push(record),
    } satisfies StructuredLogger,
    infoRecords,
    errorRecords,
  };
}

describe("app", () => {
  it("returns a successful health response", async () => {
    const app = createTestApp();

    const response = await app.request("/api/health");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("reports readiness when required infrastructure responds", async () => {
    const readinessCheck = vi.fn(async () => undefined);
    const app = createTestApp({ infrastructure: { readinessCheck } });

    const response = await app.request("/api/ready");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    expect(readinessCheck).toHaveBeenCalledOnce();
  });

  it("reports unready without exposing infrastructure errors", async () => {
    const readinessCheck = vi.fn(async () => {
      throw new Error("postgres://user:secret@database/home_hub");
    });
    const app = createTestApp({ infrastructure: { readinessCheck } });

    const response = await app.request("/api/ready");

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ ok: false });
    expect(readinessCheck).toHaveBeenCalledOnce();
  });

  it("samples successful Docker probes without hiding readiness failures or manual checks", async () => {
    const { logger, infoRecords, errorRecords } = createMemoryLogger();
    const readinessCheck = vi.fn(async () => undefined);
    const app = createTestApp({ infrastructure: { logger, readinessCheck } });
    const probe = () =>
      app.request("/api/ready", {
        headers: { "X-Home-Hub-Probe": "container-readiness" },
      });
    const clock = vi.spyOn(performance, "now").mockReturnValue(0);

    try {
      expect((await probe()).status).toBe(200);
      clock.mockReturnValue(10_000);
      const suppressedProbe = await probe();
      expect(suppressedProbe.status).toBe(200);
      expect(suppressedProbe.headers.get("X-Request-ID")).toBeTruthy();
      expect(infoRecords).toHaveLength(1);

      readinessCheck.mockRejectedValueOnce(new Error("unavailable"));
      expect((await probe()).status).toBe(503);
      expect(errorRecords).toEqual([
        expect.objectContaining({
          operation: "database.readiness",
          status: 503,
        }),
      ]);
      expect((await app.request("/api/ready")).status).toBe(200);
      expect((await app.request("/api/health")).status).toBe(200);
      expect(infoRecords).toHaveLength(3);

      clock.mockReturnValue(60_000);
      expect((await probe()).status).toBe(200);
      expect(infoRecords).toHaveLength(4);
      expect(readinessCheck).toHaveBeenCalledTimes(5);
    } finally {
      clock.mockRestore();
    }
  });

  it("logs completed requests with a returned request ID", async () => {
    const { logger, infoRecords, errorRecords } = createMemoryLogger();
    const app = createTestApp({ infrastructure: { logger } });

    const response = await app.request("/api/health", {
      headers: { "X-Request-Id": "147db701-6b85-42f9-b09d-aa39784bf1ca" },
    });

    expect(response.headers.get("x-request-id")).toBe(
      "147db701-6b85-42f9-b09d-aa39784bf1ca",
    );
    expect(errorRecords).toEqual([]);
    expect(infoRecords).toHaveLength(1);
    expect(infoRecords[0]).toEqual({
      event: "http_request",
      requestId: "147db701-6b85-42f9-b09d-aa39784bf1ca",
      method: "GET",
      route: "/api/health",
      operation: "http.health",
      status: 200,
      durationMs: expect.any(Number),
    });
  });

  it("logs expected authorization failures without error details", async () => {
    const { logger, infoRecords, errorRecords } = createMemoryLogger();
    const app = createTestApp({ infrastructure: { logger } });

    const response = await app.request("/api/households/invites/accept", {
      method: "POST",
      headers: { "X-Request-Id": "247db701-6b85-42f9-b09d-aa39784bf1ca" },
    });

    expect(response.status).toBe(401);
    expect(errorRecords).toEqual([]);
    expect(infoRecords).toHaveLength(1);
    expect(infoRecords[0]).toEqual(
      expect.objectContaining({
        event: "http_request",
        requestId: "247db701-6b85-42f9-b09d-aa39784bf1ca",
        method: "POST",
        status: 401,
      }),
    );
    expect(infoRecords[0]).not.toHaveProperty("error");
  });

  it("logs unexpected errors once without exposing secret-bearing messages", async () => {
    const secret =
      "password=hunter2 token=secret-token signedUrl=https://example.test/?signature=secret";
    const { logger, infoRecords, errorRecords } = createMemoryLogger();
    const acceptHouseholdInvite = async () => {
      const error = new Error(secret);
      error.name = secret;

      throw error;
    };
    const app = createTestApp({
      households: { acceptHouseholdInvite },
      infrastructure: { logger },
    });
    const accessToken = signAccessToken({
      userId: "9f8a6942-f721-499d-957d-7bb3ed1158db",
      jwtId: "49ef297e-ed36-44b0-913f-0ef66e81887d",
      secret: jwtSecret,
    });

    const response = await app.request("/api/households/invites/accept", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Request-Id": "347db701-6b85-42f9-b09d-aa39784bf1ca",
      },
      body: JSON.stringify({ token: "a".repeat(43) }),
    });
    const responseBody = await response.json();

    expect(response.status).toBe(500);
    expect(responseBody).toEqual({
      error: "Internal server error",
      requestId: "347db701-6b85-42f9-b09d-aa39784bf1ca",
    });
    expect(infoRecords).toEqual([]);
    expect(errorRecords).toHaveLength(1);
    expect(errorRecords[0]).toEqual(
      expect.objectContaining({
        event: "http_request",
        requestId: "347db701-6b85-42f9-b09d-aa39784bf1ca",
        method: "POST",
        status: 500,
        durationMs: expect.any(Number),
        error: expect.objectContaining({ name: "Error" }),
      }),
    );
    expect(JSON.stringify(errorRecords)).not.toContain(secret);
    expect(JSON.stringify(responseBody)).not.toContain(secret);
  });

  it("does not mount retired household CRUD", async () => {
    const app = createTestApp();
    expect(
      (await app.request("/api/households", { method: "POST" })).status,
    ).toBe(404);
  });

  it("does not mount retired Shopping endpoints", async () => {
    const householdId = "d92e5c4e-1c68-4942-9cc9-710207661bca";
    const app = createTestApp();
    const accessToken = signAccessToken({
      userId: "9f8a6942-f721-499d-957d-7bb3ed1158db",
      jwtId: "49ef297e-ed36-44b0-913f-0ef66e81887d",
      secret: jwtSecret,
    });

    const response = await app.request(
      `/api/households/${householdId}/shopping/items`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "Milk" }),
      },
    );

    expect(response.status).toBe(404);
  });
});
