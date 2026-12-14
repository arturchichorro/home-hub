import { afterEach, describe, expect, it, vi } from "vitest";
import {
  batchExerciseImageUrl,
  confirmExerciseImage,
  type ExerciseImageIdentity,
  requestExerciseImageUpload,
} from "./exercise-media-api";

const identity: ExerciseImageIdentity = {
  accessToken: "test-access",
  userId: crypto.randomUUID(),
  householdId: crypto.randomUUID(),
  exerciseId: crypto.randomUUID(),
  attachmentId: crypto.randomUUID(),
  variant: "thumbnail",
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function accessToken(exp: number) {
  return `header.${btoa(JSON.stringify({ exp })).replace(/=+$/u, "")}.signature`;
}

describe("exercise media API", () => {
  it("requests server-controlled uploads and validates the response", async () => {
    const response = {
      attachmentId: identity.attachmentId,
      upload: {
        url: "https://upload.example/object",
        expiresInSeconds: 300,
        requiredHeaders: { "Content-Type": "image/png" },
      },
    };
    const fetch = vi.fn(async () => Response.json(response));
    vi.stubGlobal("fetch", fetch);
    expect(
      await requestExerciseImageUpload({
        ...identity,
        contentType: "image/png",
        byteSize: 42,
        width: 1,
        height: 1,
      }),
    ).toEqual({ kind: "success", ...response });
    expect(fetch).toHaveBeenCalledWith(
      `/api/households/${identity.householdId}/workouts/exercises/${identity.exerciseId}/media/uploads`,
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer test-access",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contentType: "image/png",
          byteSize: 42,
          width: 1,
          height: 1,
        }),
      }),
    );
  });
  it("handles invalid uploads", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 422 }));
    vi.stubGlobal("fetch", fetch);
    expect(await confirmExerciseImage(identity)).toEqual({
      kind: "invalid_upload",
    });
  });
  it("batches thumbnails across exercises, bounds batches and omits missing entries", async () => {
    const fetch = vi.fn(async (_url: unknown, init: RequestInit) => {
      const { requests } = JSON.parse(init.body as string);

      return Response.json({
        reads: requests
          .filter((_: unknown, i: number) => i !== 0)
          .map((request: unknown) => ({
            ...(request as object),
            url: "https://images.example/photo",
            expiresInSeconds: 3600,
          })),
      });
    });
    vi.stubGlobal("fetch", fetch);

    const results = await Promise.all(
      Array.from({ length: 101 }, (_, i) =>
        batchExerciseImageUrl({
          ...identity,
          exerciseId: crypto.randomUUID(),
          attachmentId: crypto.randomUUID(),
          variant: i % 2 ? "viewer" : "thumbnail",
        }),
      ),
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(
      JSON.parse(fetch.mock.calls[0]?.[1].body as string).requests,
    ).toHaveLength(100);
    expect(results.filter((r) => r.kind === "not_found")).toHaveLength(2);
    expect(results.filter((r) => r.kind === "success")).toHaveLength(99);
  });
  it("never batches different accounts, tokens or households together", async () => {
    const fetch = vi.fn(async () => Response.json({ reads: [] }));
    vi.stubGlobal("fetch", fetch);
    await Promise.all(
      [
        identity,
        { ...identity, userId: crypto.randomUUID() },
        { ...identity, accessToken: "refreshed" },
        { ...identity, householdId: crypto.randomUUID() },
      ].map(batchExerciseImageUrl),
    );
    expect(fetch).toHaveBeenCalledTimes(4);
  });
  it("coalesces reads queued by separate thumbnail timers", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => Response.json({ reads: [] }));
    vi.stubGlobal("fetch", fetch);
    const reads = Array.from(
      { length: 20 },
      (_, i) =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve(
                batchExerciseImageUrl({
                  ...identity,
                  attachmentId: crypto.randomUUID(),
                }),
              ),
            i,
          );
        }),
    );
    await vi.runAllTimersAsync();
    await Promise.all(reads);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("requests session refresh without sending expired, almost expired, or offline bootstrap tokens", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T12:00:00Z"));
    const now = Math.floor(Date.now() / 1000);
    const fetch = vi.fn(async () => Response.json({ reads: [] }));
    vi.stubGlobal("fetch", fetch);
    const reads = [accessToken(now - 1), accessToken(now + 3), ""].map(
      (accessToken) => batchExerciseImageUrl({ ...identity, accessToken }),
    );
    await vi.runAllTimersAsync();
    expect(await Promise.all(reads)).toEqual(
      Array(3).fill({ kind: "unauthorized" }),
    );
    expect(fetch).not.toHaveBeenCalled();

    const renewed = batchExerciseImageUrl({
      ...identity,
      accessToken: accessToken(now + 600),
    });
    await vi.runAllTimersAsync();
    await expect(renewed).resolves.toEqual({ kind: "not_found" });
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("passes authentication failures through and rejects malformed read contracts", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ reads: [{ url: "bad" }] }));
    vi.stubGlobal("fetch", fetch);
    expect(await batchExerciseImageUrl(identity)).toEqual({
      kind: "unauthorized",
    });
    await expect(batchExerciseImageUrl(identity)).rejects.toThrow();
  });
});
