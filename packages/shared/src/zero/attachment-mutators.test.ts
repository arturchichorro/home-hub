import type { Transaction } from "@rocicorp/zero";
import { expect, it, vi } from "vitest";
import { attachmentMutators } from "./attachment-mutators";
import type { Schema } from "./schema.gen";

const id = "10000000-0000-4000-8000-000000000001";
const base = {
  householdId: id,
  parentId: id,
  attachmentId: id,
  optimisticTimestamp: 10,
};
const ctx = { userId: id };

function fixture(results: unknown[]) {
  const update = vi.fn(async () => undefined);
  const tx = {
    location: "client",
    run: vi.fn(async () => results.shift()),
    mutate: Object.fromEntries(
      ["recipeMedia", "calendarMedia", "listMedia", "exerciseMedia"].map(
        (name) => [name, { update }],
      ),
    ),
  } as unknown as Transaction<Schema>;
  return { tx, update };
}

it.each(["recipe", "calendar", "moodboard", "exercise"] as const)(
  "optimistically unlinks %s metadata without touching stored media",
  async (kind) => {
    const { tx, update } = fixture([{ id }]);
    await attachmentMutators.remove.fn({ tx, ctx, args: { ...base, kind } });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ id, deletedAt: 10, updatedAt: 10 }),
    );
  },
);

it("leaves an uncached or already removed attachment alone during client replay", async () => {
  const { tx, update } = fixture([undefined]);
  await attachmentMutators.remove.fn({
    tx,
    ctx,
    args: { ...base, kind: "recipe" },
  });
  expect(update).not.toHaveBeenCalled();
});
