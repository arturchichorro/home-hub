import {
  diagnosticZeroMutationSchema,
  diagnosticZeroQuerySchema,
} from "@home-hub/shared/diagnostics";
import { queries } from "@home-hub/shared/zero/queries";
import { getMutator, getQuery } from "@rocicorp/zero";
import type { TransactionProviderHooks } from "@rocicorp/zero/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { signAccessToken } from "../../auth/access-token";
import type { ZeroDbProvider } from "../db-provider";
import { serverMutators } from "../server-mutators";
import { createZeroRoutes } from "./index";

const jwtSecret = "test-jwt-secret";

const userId = "9f8a6942-f721-499d-957d-7bb3ed1158db";

const householdId = "d92e5c4e-1c68-4942-9cc9-710207661bca";

const itemId = "8d46a4c4-4845-4a6d-a937-139633ae1bb9";

const listId = "671874b1-df9d-4a91-8f3c-8055473e8aa2";

const dbProvider = {} as ZeroDbProvider;

afterEach(() => {
  vi.restoreAllMocks();
});

function createMutationTestProvider({
  membershipExists = true,
  moduleEnabled = true,
  lastMutationID = 1,
}: {
  membershipExists?: boolean;
  moduleEnabled?: boolean;
  lastMutationID?: number;
} = {}) {
  const results: unknown[] = !membershipExists
    ? [undefined]
    : moduleEnabled
      ? [
          { id: "membership-id" },
          { householdId, moduleKey: "lists", enabled: true },
          { id: listId, householdId, kind: "checklist" },
          { id: itemId, householdId },
        ]
      : [{ id: "membership-id" }, undefined];
  const run = vi.fn(async () => results.shift());
  const update = vi.fn(async () => undefined);
  const execute = vi.fn(async () => undefined);
  const serverTransaction = {
    clientID: "test-client",
    dbTransaction: { wrappedTransaction: { execute } },
    location: "server",
    mutate: {
      listItems: { update },
    },
    mutationID: 1,
    reason: "authoritative",
    run,
  };
  const hooks: TransactionProviderHooks = {
    updateClientMutationID: vi.fn(async () => ({ lastMutationID })),

    writeMutationResult: vi.fn(async () => undefined),

    deleteMutationResults: vi.fn(async () => undefined),
  };
  const transaction = vi.fn(
    async (
      callback: (
        tx: typeof serverTransaction,
        transactionHooks: TransactionProviderHooks,
      ) => unknown | Promise<unknown>,
    ) => callback(serverTransaction, hooks),
  );

  return {
    dbProvider: { transaction } as unknown as ZeroDbProvider,
    transaction,
    update,
    execute,
    run,
  };
}

function createAccessToken() {
  return signAccessToken({
    userId,
    jwtId: "49ef297e-ed36-44b0-913f-0ef66e81887d",
    secret: jwtSecret,
  });
}

type ZeroQueryResponse = {
  queries: Array<{ ast?: unknown }>;
};

function createQueryRequest(input?: { name?: string; householdId?: string }) {
  return [
    "transform",
    [
      {
        id: "query-1",
        name: input?.name ?? "lists.byHousehold",
        args: [{ householdId: input?.householdId ?? householdId }],
      },
    ],
  ];
}

function createMutationRequest(input?: {
  householdId?: string;
  itemId?: string;
}) {
  return {
    clientGroupID: "test-client-group",
    mutations: [
      {
        type: "custom",
        id: 1,
        clientID: "test-client",
        name: "lists.setItemStatus",
        args: [
          {
            householdId: input?.householdId ?? householdId,
            itemId: input?.itemId ?? itemId,
            listId,
            status: "crossed",
            optimisticUpdatedAt: 1_786_000_000_000,
          },
        ],
        timestamp: 1_786_000_000_000,
      },
    ],
    pushVersion: 1,
    timestamp: 1_786_000_000_000,
    requestID: "test-request",
  };
}

function postQuery(input: {
  app: ReturnType<typeof createZeroRoutes>;
  body: unknown;
  accessToken?: string;
}) {
  return input.app.request("/query", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(input.accessToken
        ? { Authorization: `Bearer ${input.accessToken}` }
        : {}),
    },
    body: JSON.stringify(input.body),
  });
}

describe("Zero routes", () => {
  it.each(["committed", "rolled back", "already processed"] as const)(
    "reports a saved action only after commit: %s",
    async (outcome) => {
      const fixture = createMutationTestProvider({
        lastMutationID: outcome === "already processed" ? 2 : 1,
      });
      const info = vi.fn();
      const transaction = fixture.transaction.getMockImplementation();
      if (!transaction) {
        throw Error("Missing test transaction");
      }

      fixture.transaction.mockImplementationOnce(async (callback) => {
        const receipt = await transaction(callback);
        expect(info).not.toHaveBeenCalled();

        if (outcome === "rolled back") {
          throw Object.assign(new Error("Private commit failure"), {
            code: "40001",
          });
        }

        return receipt;
      });
      const app = createZeroRoutes({
        dbProvider: fixture.dbProvider,
        jwtSecret,
        logger: { info, error: vi.fn() },
      });
      const response = await app.request(
        "/mutate?schema=zero_0&appID=home-hub",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${createAccessToken()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(createMutationRequest()),
        },
      );
      expect(response.status).toBe(200);
      const body = await response.json();

      if (outcome === "committed") {
        expect(body).toMatchObject({ mutations: [{ result: {} }] });
        expect(info).toHaveBeenCalledExactlyOnceWith({
          event: "zero_mutation_succeeded",
          operation: "zero.mutate",
          level: "info",
          zeroAction: "lists.setItemStatus",
          requestId: undefined,
        });
        expect(JSON.stringify(info.mock.calls)).not.toMatch(
          new RegExp(`${householdId}|${itemId}|${userId}|crossed|test-client`),
        );
      } else {
        expect(body).toMatchObject({
          mutations: [
            {
              result: {
                error:
                  outcome === "already processed" ? "alreadyProcessed" : "app",
              },
            },
          ],
        });
        expect(info).not.toHaveBeenCalled();
      }
    },
  );

  it("only allowlists names of registered queries and mutations for export", () => {
    for (const name of diagnosticZeroQuerySchema.options) {
      expect(getQuery(queries, name), name).toBeDefined();
    }
    for (const name of diagnosticZeroMutationSchema.options) {
      expect(getMutator(serverMutators, name), name).toBeDefined();
    }
  });

  it.each([
    ["calendar.habit", "calendar.habit"],
    ["calendar.privateCustomerName", undefined],
  ])(
    "logs only a safe action for a failed mutation: %s",
    async (name, action) => {
      const { dbProvider } = createMutationTestProvider({
        membershipExists: false,
      });
      const error = vi.fn();
      const app = createZeroRoutes({
        dbProvider,
        jwtSecret,
        logger: { error, info: vi.fn() },
      });
      const request = createMutationRequest();
      const response = await app.request(
        "/mutate?schema=zero_0&appID=home-hub",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${createAccessToken()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...request,
            mutations: request.mutations.map((m) => ({
              ...m,
              name,
              args: [
                {
                  householdId,
                  itemId,
                  timeZone: "UTC",
                  habitId: null,
                  optimisticTimestamp: 0,
                  privateNote: "private-mutation-argument",
                },
              ],
            })),
          }),
        },
      );
      expect(response.status).toBe(200);
      expect(error).toHaveBeenCalledOnce();
      const record = error.mock.calls[0]?.[0];
      expect(record).toMatchObject({
        event: "zero_mutation_error",
        operation: "zero.mutate",
      });
      expect(record.zeroAction).toBe(action);
      expect(JSON.stringify(record)).not.toMatch(
        /private-mutation-argument|privateCustomerName/,
      );
      expect(JSON.stringify(record)).not.toContain(householdId);
    },
  );
  it("rejects the retired bulk log writer before touching archived measurements", async () => {
    const provider = createMutationTestProvider();
    const app = createZeroRoutes({
      dbProvider: provider.dbProvider,
      jwtSecret,
    });
    const request = createMutationRequest();
    const body = {
      ...request,

      mutations: request.mutations.map((m) => ({
        ...m,
        name: "workouts.saveLog",
      })),
    };
    const response = await app.request("/mutate?schema=zero_0&appID=home-hub", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${createAccessToken()}`,
      },
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(200);
    expect(JSON.stringify(await response.json())).toContain(
      "Mutator not found",
    );
    expect(provider.run).not.toHaveBeenCalled();
    expect(provider.update).not.toHaveBeenCalled();
  });
  it("acquires the author/workout transaction lock before reading a new set's scope", async () => {
    const provider = createMutationTestProvider();
    const app = createZeroRoutes({
      dbProvider: provider.dbProvider,
      jwtSecret,
    });
    const request = createMutationRequest();
    const args = {
      householdId,
      workoutId: null,
      logId: itemId,
      sessionExerciseId: itemId,
      round: 1,
      name: "Test",
      note: "",
      exercises: [
        {
          id: itemId,
          catalogExerciseId: itemId,
          templateExerciseId: null,
          unit: "reps",
          load: "single",
          unilateral: false,
          isNew: true,
        },
      ],
      completedOn: "1970-01-01",
      optimisticTimestamp: 0,
      timeZone: "UTC",
      values: { weightKg: 8, amount: 12, rightAmount: null },
    };
    const body = {
      ...request,

      mutations: request.mutations.map((m) => ({
        ...m,
        name: "training.saveSet",
        args: [args],
      })),
    };
    await app.request("/mutate?schema=zero_0&appID=home-hub", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${createAccessToken()}`,
      },
      body: JSON.stringify(body),
    });
    expect(provider.execute).toHaveBeenCalledTimes(2);
    expect(provider.execute.mock.invocationCallOrder[1]).toBeLessThan(
      provider.run.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("rejects an unauthenticated request", async () => {
    const app = createZeroRoutes({ dbProvider, jwtSecret });

    const response = await postQuery({
      app,
      body: createQueryRequest(),
    });

    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toBe("Bearer");
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns an authorized query transformation", async () => {
    const app = createZeroRoutes({ dbProvider, jwtSecret });

    const response = await postQuery({
      app,
      body: createQueryRequest(),
      accessToken: createAccessToken(),
    });
    const body = (await response.json()) as ZeroQueryResponse;

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      kind: "QueryResponse",
      userID: userId,
      queries: [
        {
          id: "query-1",
          name: "lists.byHousehold",
        },
      ],
    });

    const transformedQuery = body.queries[0];
    expect(transformedQuery).toBeDefined();

    if (!transformedQuery) {
      throw new Error("Expected a transformed query");
    }

    const serializedAst = JSON.stringify(transformedQuery.ast);
    expect(serializedAst).toContain(householdId);
    expect(serializedAst).toContain(userId);
  });

  it("returns an application error for an invalid household ID", async () => {
    const error = vi.fn();
    const app = createZeroRoutes({
      dbProvider,
      jwtSecret,
      logger: { error, info: vi.fn() },
    });

    const response = await postQuery({
      app,
      body: createQueryRequest({ householdId: "not-a-uuid" }),
      accessToken: createAccessToken(),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      kind: "QueryResponse",
      userID: userId,
      queries: [
        {
          error: "app",
          id: "query-1",
          message: expect.stringContaining("Invalid UUID"),
          name: "lists.byHousehold",
        },
      ],
    });
    expect(error).toHaveBeenCalledWith(
      expect.objectContaining({
        zeroAction: "lists.byHousehold",
        operation: "zero.query",
      }),
    );
    expect(JSON.stringify(error.mock.calls)).not.toContain("not-a-uuid");
  });

  it("returns an application error for an unknown query", async () => {
    const error = vi.fn();
    const app = createZeroRoutes({
      dbProvider,
      jwtSecret,
      logger: { error, info: vi.fn() },
    });

    const response = await postQuery({
      app,
      body: createQueryRequest({ name: "lists.unknown" }),
      accessToken: createAccessToken(),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      kind: "QueryResponse",
      userID: userId,
      queries: [
        {
          error: "app",
          id: "query-1",
          message: "Query not found: lists.unknown",
          name: "lists.unknown",
        },
      ],
    });
    expect(error).toHaveBeenCalledOnce();
    expect(JSON.stringify(error.mock.calls)).not.toContain("lists.unknown");
  });

  it("rejects an unauthenticated mutation request before using the database provider", async () => {
    const app = createZeroRoutes({ dbProvider, jwtSecret });

    const response = await app.request("/mutate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toBe("Bearer");
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("executes an authenticated custom mutation and returns a Zero response", async () => {
    const authoritativeUpdatedAt = 1_786_000_001_000;
    vi.spyOn(Date, "now").mockReturnValue(authoritativeUpdatedAt);

    const { dbProvider, transaction, update } = createMutationTestProvider();
    const app = createZeroRoutes({ dbProvider, jwtSecret });

    const response = await app.request("/mutate?schema=zero_0&appID=home-hub", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${createAccessToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(createMutationRequest()),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      kind: "MutateResponse",
      userID: userId,
      mutations: [
        {
          id: { clientID: "test-client", id: 1 },
          result: {},
        },
      ],
    });
    expect(transaction).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith({
      id: itemId,
      status: "crossed",
      updatedAt: authoritativeUpdatedAt,
    });
  });

  it("rejects a forged household ID without updating the item", async () => {
    const forgedHouseholdId = "4972e6d6-802f-4c62-a904-91fb9025dba7";
    const { dbProvider, update } = createMutationTestProvider({
      membershipExists: false,
    });
    const app = createZeroRoutes({ dbProvider, jwtSecret });

    const response = await app.request("/mutate?schema=zero_0&appID=home-hub", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${createAccessToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        createMutationRequest({ householdId: forgedHouseholdId }),
      ),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      kind: "MutateResponse",
      userID: userId,
      mutations: [
        {
          id: { clientID: "test-client", id: 1 },
          result: {
            error: "app",
            message: "Household module mutation not allowed",
          },
        },
      ],
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects a mutation when the Lists module is disabled", async () => {
    const { dbProvider, update } = createMutationTestProvider({
      moduleEnabled: false,
    });
    const app = createZeroRoutes({ dbProvider, jwtSecret });

    const response = await app.request("/mutate?schema=zero_0&appID=home-hub", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${createAccessToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(createMutationRequest()),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      mutations: [
        {
          result: {
            error: "app",
            message: "Household module mutation not allowed",
          },
        },
      ],
    });
    expect(update).not.toHaveBeenCalled();
  });
});
