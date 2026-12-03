import { expect, it } from "vitest";
import { httpOperation } from "./http-operations";

it.each([
  ["POST", "/api/households/:householdId/invites", "households.invite_create"],
  ["POST", "/api/households/invites/accept", "households.invite_accept"],
  ["POST", "/api/zero/mutate", "zero.mutate"],
  ["POST", "/api/zero/query", "zero.query"],
  [
    "POST",
    "/api/households/:householdId/calendar/items/:itemId/media/uploads",
    "calendar.media_upload",
  ],
  [
    "POST",
    "/api/households/:householdId/calendar/items/:itemId/media/:attachmentId/confirm",
    "calendar.media_confirm",
  ],
  [
    "POST",
    "/api/households/:householdId/calendar/items/media/read-urls",
    "calendar.media_read",
  ],
  [
    "POST",
    "/api/households/:householdId/contacts/profiles/:itemId/media/uploads",
    "contacts.media_upload",
  ],
  [
    "POST",
    "/api/households/:householdId/contacts/entries/:itemId/media/:attachmentId/confirm",
    "contacts.media_confirm",
  ],
  [
    "POST",
    "/api/households/:householdId/contacts/profiles/media/read-urls",
    "contacts.media_read",
  ],
])(
  "classifies current %s %s without recording entity values",
  (method, route, expected) => {
    expect(httpOperation(method, route)).toBe(expected);
  },
);
