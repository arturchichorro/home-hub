import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { refreshAccessToken } from "../auth/api";
import { watchZeroAuthRefresh } from "./zero-auth-refresh";

vi.mock("../auth/api", () => ({ refreshAccessToken: vi.fn() }));

const refresh = vi.mocked(refreshAccessToken);
let page: EventTarget & { visibilityState: DocumentVisibilityState };
let network: { onLine: boolean; locks?: object };
let browser: EventTarget;
let stop: (() => void) | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-04T08:00:00Z"));
  page = Object.assign(new EventTarget(), {
    visibilityState: "visible" as const,
  });
  browser = new EventTarget();
  network = { onLine: true, locks: {} };
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", Object.assign(browser, { setTimeout, clearTimeout }));
  vi.stubGlobal("navigator", network);
  refresh
    .mockReset()
    .mockResolvedValue({ kind: "success", accessToken: "renewed" });
});

afterEach(() => {
  stop?.();
  stop = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function watch(needsAuth = false, accessToken?: string) {
  const exp = Date.now() / 1000 + 600;
  const onAccessTokenRefreshed = vi.fn();
  const onSessionExpired = vi.fn();
  stop = watchZeroAuthRefresh(
    {
      accessToken:
        accessToken ??
        `header.${btoa(JSON.stringify({ exp })).replace(/=+$/, "")}.signature`,
      onAccessTokenRefreshed,
      onSessionExpired,
    },
    needsAuth,
  );
  return { onAccessTokenRefreshed, onSessionExpired };
}

it("renews once before expiry while the app stays active", async () => {
  const { onAccessTokenRefreshed } = watch();
  await vi.advanceTimersByTimeAsync(569_999);
  expect(refresh).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(onAccessTokenRefreshed).toHaveBeenCalledWith("renewed");
  browser.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(60_000);
  expect(refresh).toHaveBeenCalledOnce();
});

it("waits through a hidden, offline resume, then applies the token when online", async () => {
  watch();
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(601_000);
  network.onLine = false;
  page.visibilityState = "visible";
  page.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(10_000);
  expect(refresh).not.toHaveBeenCalled();
  network.onLine = true;
  browser.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(1);
  expect(refresh).toHaveBeenCalledOnce();
});

it("retries a transient failure and ignores a late result after cleanup", async () => {
  let finish: (value: { kind: "success"; accessToken: string }) => void =
    () => {};
  refresh.mockRejectedValueOnce(new Error("offline")).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const { onAccessTokenRefreshed } = watch();
  await vi.advanceTimersByTimeAsync(574_999);
  expect(refresh).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(1);
  expect(refresh).toHaveBeenCalledTimes(2);
  stop?.();
  finish({ kind: "success", accessToken: "late" });
  await Promise.resolve();
  expect(onAccessTokenRefreshed).not.toHaveBeenCalled();
});

it("keeps reactive recovery for offline bootstrap without Web Locks", async () => {
  delete network.locks;
  expect(
    watchZeroAuthRefresh(
      {
        accessToken: "",
        onAccessTokenRefreshed: vi.fn(),
        onSessionExpired: vi.fn(),
      },
      false,
    ),
  ).toBeUndefined();
  refresh.mockResolvedValueOnce({ kind: "unauthorized" });
  const { onSessionExpired } = watch(true, "");
  await vi.advanceTimersByTimeAsync(1);
  expect(onSessionExpired).toHaveBeenCalledOnce();
});
