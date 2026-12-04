import type { Hono } from "hono";
import { requestId } from "hono/request-id";
import { routePath } from "hono/route";
import {
  codeForStatus,
  diagnosticContext,
  diagnosticFor,
  diagnosticLocations,
  operationForError,
  safeErrorType,
} from "./diagnostics";
import { httpOperation } from "./http-operations";

export type StructuredLogRecord = { event: string; [key: string]: unknown };

export type StructuredLogger = {
  info: (record: StructuredLogRecord) => void;
  error: (record: StructuredLogRecord) => void;
};

function withBuildRevision(record: StructuredLogRecord) {
  const revision = process.env.HOME_HUB_REVISION ?? "";
  return {
    ...record,
    revision: /^[a-f0-9]{40}$/.test(revision) ? revision : "unknown",
  };
}

export const consoleStructuredLogger: StructuredLogger = {
  info(record) {
    console.info(JSON.stringify(withBuildRevision(record)));
  },

  error(record) {
    console.error(JSON.stringify(withBuildRevision(record)));
  },
};

export type ObservabilityEnv = { Variables: { requestStartedAt: number } };

function loggedRoute(c: Parameters<typeof routePath>[0]): string {
  const path = routePath(c, -1);

  return path && path !== "*" ? path : "unmatched";
}

export function serializeUnexpectedError(error: unknown) {
  return {
    name: safeErrorType(error),
    stackFrames: diagnosticLocations(error),
  };
}

export function installApiObservability(
  app: Hono<ObservabilityEnv>,
  { logger }: { logger: StructuredLogger },
) {
  let lastSuccessfulProbeAt = -Infinity;
  app.use(
    "*",
    requestId({
      headerName: "",
      generator: (c) => {
        const supplied = c.req.header("X-Request-ID");
        return supplied &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            supplied,
          )
          ? supplied
          : crypto.randomUUID();
      },
    }),
  );
  app.use("*", async (c, next) =>
    diagnosticContext.run({}, async () => {
      c.header("X-Request-ID", c.get("requestId"));
      const startedAt = performance.now();
      c.set("requestStartedAt", startedAt);
      await next();

      const route = loggedRoute(c);
      const status = c.res.status;
      // Docker probes every 10 seconds. Keep one routine success per minute;
      // failures and ordinary diagnostic requests always retain their records.
      if (
        route === "/api/ready" &&
        c.req.method === "GET" &&
        status === 200 &&
        c.req.header("X-Home-Hub-Probe") === "container-readiness"
      ) {
        if (startedAt - lastSuccessfulProbeAt < 60_000) {
          return;
        }
        lastSuccessfulProbeAt = startedAt;
      }
      const failure =
        status >= 400 ? diagnosticContext.getStore()?.failure : undefined;
      const error = c.error ?? failure?.error;
      const operation =
        (status >= 400 ? operationForError(error) : undefined) ??
        httpOperation(c.req.method, route);
      const diagnostic =
        status >= 400
          ? diagnosticFor(
              operation,
              error,
              operation === "database.readiness"
                ? "HH_DATABASE_FAILURE"
                : error && status >= 500
                  ? "HH_UNEXPECTED"
                  : codeForStatus(status),
            )
          : { operation };
      // Child router error handlers can return 409/503 without reaching onError.
      // Log the final response once, retaining safe source evidence for those too.
      const record = {
        event: "http_request",
        requestId: c.get("requestId"),
        method: c.req.method,
        route,
        status,
        durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
        ...diagnostic,
        ...(error ? { error: serializeUnexpectedError(error) } : {}),
      };

      if (status >= 500) {
        logger.error(record);
      } else {
        logger.info(record);
      }
    }),
  );
  app.onError((_error, c) =>
    c.json(
      { error: "Internal server error", requestId: c.get("requestId") },
      500,
    ),
  );
}
