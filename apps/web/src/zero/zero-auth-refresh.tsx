import { useConnectionState } from "@rocicorp/zero/react";
import { useEffect } from "react";
import { refreshAccessToken } from "../auth/api";

const refreshLeadMs = 30_000;

function refreshDeadline(accessToken: string): number | undefined {
  const payload = accessToken.split(".")[1];
  if (!payload) {
    return;
  }

  try {
    // The JWT is only decoded to schedule renewal, never to authorize access.
    const { exp } = JSON.parse(
      atob(payload.replaceAll("-", "+").replaceAll("_", "/")),
    );
    if (typeof exp === "number" && Number.isSafeInteger(exp * 1000)) {
      return exp * 1000 - refreshLeadMs;
    }
  } catch {
    // The reactive needs-auth path still handles missing or invalid tokens.
  }
}

type ZeroAuthRefreshProps = {
  accessToken: string;
  onAccessTokenRefreshed: (accessToken: string) => void;
  onSessionExpired: () => void;
};

export function watchZeroAuthRefresh(
  {
    accessToken,
    onAccessTokenRefreshed,
    onSessionExpired,
  }: ZeroAuthRefreshProps,
  needsAuth: boolean,
) {
  // Don't add proactive cookie rotations if tabs can't coordinate them.
  const deadline = needsAuth
    ? Date.now()
    : navigator.locks && refreshDeadline(accessToken);
  if (deadline === undefined) {
    return;
  }

  let due = deadline;
  let retryMs = 5_000;
  let active = true;
  let refreshing = false;
  let timer: number | undefined;
  const eligible = () =>
    active &&
    !refreshing &&
    navigator.onLine &&
    (needsAuth || document.visibilityState === "visible");

  function schedule() {
    window.clearTimeout(timer);
    if (eligible()) {
      timer = window.setTimeout(
        renew,
        Math.min(2_147_483_647, Math.max(0, due - Date.now())),
      );
    }
  }

  function renew() {
    if (!eligible()) {
      return;
    }
    if (Date.now() < due) {
      schedule();
      return;
    }

    refreshing = true;
    void refreshAccessToken().then(
      (result) => {
        if (!active) {
          return;
        }
        // A successful renewal gets a new watcher when its token is applied.
        if (result.kind === "unauthorized") {
          onSessionExpired();
        } else {
          onAccessTokenRefreshed(result.accessToken);
        }
      },
      () => {
        refreshing = false;
        due = Date.now() + retryMs;
        retryMs = Math.min(retryMs * 2, 30_000);
        schedule();
      },
    );
  }

  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("online", schedule);
  window.addEventListener("focus", schedule);
  schedule();

  return () => {
    active = false;
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", schedule);
    window.removeEventListener("online", schedule);
    window.removeEventListener("focus", schedule);
  };
}

export function ZeroAuthRefresh({
  accessToken,
  onAccessTokenRefreshed,
  onSessionExpired,
}: ZeroAuthRefreshProps) {
  const needsAuth = useConnectionState().name === "needs-auth";
  useEffect(
    () =>
      watchZeroAuthRefresh(
        { accessToken, onAccessTokenRefreshed, onSessionExpired },
        needsAuth,
      ),
    [accessToken, needsAuth, onAccessTokenRefreshed, onSessionExpired],
  );

  return null;
}
