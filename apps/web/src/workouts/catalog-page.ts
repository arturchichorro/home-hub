export const catalogBatchSize = 50;

// Append-only disclosure, not virtualization: never evict an editing/draft row.
export function catalogPage<T extends { id: string }>(
  entries: readonly T[],
  count: number,
  pinnedId?: string,
  draftId?: string,
): T[] {
  return entries.filter(
    (entry, index) =>
      index < count || entry.id === pinnedId || entry.id === draftId,
  );
}

// Sparse ordering needs only the moved row and its immediate neighbors.
// Keep payloads bounded even after loading a catalog beyond the mutation cap.
export function reorderNeighborhood(
  ids: readonly string[],
  movedId: string,
): string[] {
  const index = ids.indexOf(movedId);

  return index < 0 ? [] : ids.slice(Math.max(0, index - 1), index + 2);
}

export function catalogDropNeighbors(
  full: readonly { id: string }[],
  visible: readonly { id: string }[],
  id: string,
  destination: number,
): string[] {
  const from = visible.findIndex((entry) => entry.id === id);
  const anchor = visible[destination]?.id;
  if (from < 0 || !anchor || anchor === id) {
    return [];
  }

  // A pinned row can be visible beyond a collapsed page. Anchor the drop
  // in the full order rather than treating the visible slice as contiguous.
  const ids = full.map((row) => row.id).filter((value) => value !== id);
  const anchorIndex = ids.indexOf(anchor);
  if (anchorIndex < 0 || ids.length === full.length) {
    return [];
  }
  ids.splice(anchorIndex + (destination > from ? 1 : 0), 0, id);
  return reorderNeighborhood(ids, id);
}
