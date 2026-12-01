import type { DiagnosticOperation } from "@home-hub/shared/diagnostics";

// Input is the router's registered template, NEVER c.req.path or a query string.
export function httpOperation(
  method: string,
  route: string,
): DiagnosticOperation {
  if (route === "/api/health") {
    return "http.health";
  }

  if (route === "/api/ready") {
    return "database.readiness";
  }

  for (const action of [
    "signup",
    "login",
    "refresh",
    "logout",
    "me",
  ] as const) {
    if (route === `/api/auth/${action}`) {
      return `auth.${action}`;
    }
  }

  if (route === "/api/zero/query") {
    return "zero.query";
  }

  if (route === "/api/zero/mutate") {
    return "zero.mutate";
  }

  if (route.startsWith("/api/households/:householdId/documents/")) {
    if (route.endsWith("/confirm")) {
      return "documents.confirm_upload";
    }

    if (route.endsWith("/read-url")) {
      return "documents.read_file";
    }

    if (route.endsWith("/uploads")) {
      return "documents.create_upload";
    }
  }

  const media = route.startsWith("/api/households/:householdId/recipes/")
    ? "recipes"
    : route.startsWith("/api/households/:householdId/lists/")
      ? "lists"
      : route.startsWith("/api/households/:householdId/workouts/exercises/")
        ? "workouts"
        : route.startsWith("/api/households/:householdId/calendar/items/")
          ? "calendar"
          : route.startsWith("/api/households/:householdId/contacts/")
            ? "contacts"
            : undefined;

  if (media) {
    if (route.endsWith("/confirm")) {
      return `${media}.media_confirm`;
    }

    if (route.endsWith("/uploads")) {
      return `${media}.media_upload`;
    }

    return `${media}.media_read`;
  }

  if (method === "POST") {
    if (route === "/api/households/:householdId/invites") {
      return "households.invite_create";
    }

    if (route === "/api/households/invites/accept") {
      return "households.invite_accept";
    }
  }

  if (route.startsWith("/api/households/")) {
    return "households.manage";
  }

  return "http.request";
}
