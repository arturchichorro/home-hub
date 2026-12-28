import { expect, it, vi } from "vitest";
import { signAccessToken } from "../auth/access-token";
import type { ListMediaServices } from "../lists/media";
import { createListMediaRoutes } from "../lists/routes";

const id = "10000000-0000-4000-8000-000000000001";
const jwtSecret = "fixture";

it("does not expose list attachment deletion over HTTP", async () => {
  const deleteAttachment = vi.fn(async () => ({ kind: "success" as const }));
  const routes = createListMediaRoutes({
    jwtSecret,
    services: { deleteAttachment } as unknown as ListMediaServices,
  });
  const token = signAccessToken({ userId: id, jwtId: id, secret: jwtSecret });
  const result = await routes.request(`/${id}/media/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(result.status).toBe(404);
  expect(deleteAttachment).not.toHaveBeenCalled();
});
