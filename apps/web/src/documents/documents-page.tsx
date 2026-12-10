import { mutators } from "@home-hub/shared/zero/mutators";
import { queries } from "@home-hub/shared/zero/queries";
import type { Schema } from "@home-hub/shared/zero/schema";
import {
  Button,
  IconButton,
  InlineAlert,
  Input,
  MessageSquare,
} from "@home-hub/ui-web";
import type { Row } from "@rocicorp/zero";
import { useQuery, useZero } from "@rocicorp/zero/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type MediaSession, useMediaSession } from "../media/session";
import { acknowledgeMutation } from "../zero/acknowledge-mutation";
import { useZeroMutationEnabled } from "../zero/use-zero-mutation-enabled";
import { DocumentActions } from "./document-actions";
import { DocumentText } from "./document-text";
import { DocumentFileTypeIcon } from "./file-type-icon";
import { type DocumentTag, DocumentTagPicker, tagClasses } from "./tag-picker";
import { DocumentThumbnail, DocumentThumbnailProvider } from "./thumbnail";
import { DocumentUpload } from "./uploads";
import { DocumentViewer, downloadDocument } from "./viewer";

type Work = (key: string, busy: boolean) => void;

export function DocumentsPage({ householdId }: { householdId: string }) {
  const session = useMediaSession();

  return session ? (
    <DocumentsWorkspace
      key={householdId}
      householdId={householdId}
      session={session}
    />
  ) : null;
}

function DocumentsWorkspace({
  householdId,
  session,
}: {
  householdId: string;
  session: MediaSession;
}) {
  const [search, setSearch] = useState("");
  const [tagIds, setTags] = useState<string[]>([]);
  const [untagged, setUntagged] = useState(false);
  const [sort, setSort] = useState<"title" | "documentDate">("documentDate");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [limit, setLimit] = useState(50);
  const [focused, setFocused] = useState<string>();
  const [work, setWork] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<{
    id: string;
    title: string;
    contentType: string;
  }>();
  const [rows, result] = useQuery(
    queries.documents.page({
      householdId,
      search,
      tagIds,
      sort,
      direction,
      limit: limit + 1,
    }),
  );
  const [tags, tagResult] = useQuery(queries.documents.tags({ householdId }));
  const cached = useRef(
    new Map<string, { row: (typeof rows)[number]; index: number }>(),
  );
  const dirtyIds = new Set(
    Object.entries(work)
      .filter(([, v]) => v)
      .map(([key]) => key.split(":")[0] ?? ""),
  );

  if (focused) {
    dirtyIds.add(focused);
  }

  // Zero frames the ordered page and includes only active tag assignments.
  // Its client cannot materialize a NOT EXISTS predicate.
  const visibleRows = rows
    .slice(0, limit)
    .filter((row) => !untagged || row.tags.length === 0);
  const hasMore = rows.length > limit;
  visibleRows.forEach((row, index) => {
    cached.current.set(row.id, {
      row,
      index: dirtyIds.has(row.id)
        ? (cached.current.get(row.id)?.index ?? index)
        : index,
    });
  });

  const display = visibleRows.filter((row) => !dirtyIds.has(row.id));

  for (const id of dirtyIds) {
    const cachedRow = cached.current.get(id);

    if (cachedRow) {
      display.splice(
        Math.min(cachedRow.index, display.length),
        0,
        cachedRow.row,
      );
    }
  }

  for (const id of cached.current.keys()) {
    if (!dirtyIds.has(id) && !display.some((d) => d.id === id)) {
      cached.current.delete(id);
    }
  }

  const onWork = useCallback<Work>(
    (key, busy) =>
      setWork((prev) => {
        if (!!prev[key] === busy) {
          return prev;
        }

        const next = { ...prev };

        if (busy) {
          next[key] = true;
        } else {
          delete next[key];
        }

        return next;
      }),
    [],
  );
  const busy = Object.values(work).some(Boolean);

  function changeOrder(field: "title" | "documentDate") {
    if (busy) {
      return;
    }

    setSort(field);
    setDirection(
      sort === field
        ? direction === "asc"
          ? "desc"
          : "asc"
        : field === "title"
          ? "asc"
          : "desc",
    );
    setLimit(50);
  }

  useEffect(() => {
    if (tagResult.type === "complete") {
      setTags((ids) => {
        const next = ids.filter((id) => tags.some((t) => t.id === id));

        return next.length === ids.length ? ids : next;
      });
    }
  }, [tags, tagResult.type]);

  return (
    <DocumentThumbnailProvider session={session} householdId={householdId}>
      <section aria-label="Documents" className="grid min-w-0 gap-3">
        <DocumentUpload
          session={session}
          householdId={householdId}
          onWork={onWork}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Input
            appearance="seamless"
            aria-label="Search documents"
            placeholder="Search documents"
            className="min-w-0 flex-1"
            maxLength={200}
            value={search}
            disabled={busy}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(50);
            }}
          />
          <DocumentTagPicker
            householdId={householdId}
            tags={tags}
            onWork={onWork}
          />
        </div>
        {tags.length ? (
          <div
            className="flex flex-wrap items-center gap-2"
            role="toolbar"
            aria-label="Filter documents by tags"
          >
            {tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                disabled={busy}
                aria-pressed={tagIds.includes(tag.id)}
                className={`rounded-sm border px-2 py-1 text-xs ${tagIds.includes(tag.id) ? "border-foreground" : "border-transparent"} ${tagClasses[tag.color]}`}
                onClick={() => {
                  setUntagged(false);
                  setTags((ids) =>
                    ids.includes(tag.id)
                      ? ids.filter((id) => id !== tag.id)
                      : [...ids, tag.id],
                  );
                  setLimit(50);
                }}
              >
                {tag.name}
              </button>
            ))}
            <button
              type="button"
              disabled={busy}
              aria-pressed={untagged}
              className={`rounded-sm border px-2 py-1 text-xs text-muted ${untagged ? "border-foreground" : "border-transparent"}`}
              onClick={() => {
                setTags([]);
                setUntagged((v) => !v);
                setLimit(50);
              }}
            >
              Untagged
            </button>
            {tagIds.length || untagged ? (
              <Button
                size="compact"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setTags([]);
                  setUntagged(false);
                  setLimit(50);
                }}
              >
                Clear tags
              </Button>
            ) : null}
          </div>
        ) : null}
        <div className="flex items-center gap-3 border-b border-border pb-2 text-xs text-muted">
          <span>Sort by</span>
          <button
            type="button"
            disabled={busy}
            aria-label="Sort documents by title"
            onClick={() => changeOrder("title")}
          >
            Title {sort === "title" ? (direction === "asc" ? "↑" : "↓") : ""}
          </button>
          <button
            type="button"
            disabled={busy}
            aria-label="Sort documents by date"
            onClick={() => changeOrder("documentDate")}
          >
            Date{" "}
            {sort === "documentDate" ? (direction === "asc" ? "↑" : "↓") : ""}
          </button>
        </div>
        {result.type === "error" ? (
          <InlineAlert variant="danger" role="alert">
            Unable to load documents.
          </InlineAlert>
        ) : null}
        <ul className="min-w-0 divide-y divide-border">
          {display.map((row) => (
            <DocumentRow
              key={row.id}
              row={row}
              tags={tags}
              householdId={householdId}
              session={session}
              work={work}
              onWork={onWork}
              onFocus={() => setFocused(row.id)}
              onBlur={() =>
                setFocused((id) => (id === row.id ? undefined : id))
              }
              onPreview={(file) =>
                setSelected({
                  id: row.id,
                  title: row.title,
                  contentType: file.contentType,
                })
              }
            />
          ))}
        </ul>
        {!display.length ? (
          <p className="text-sm text-muted">
            {result.type !== "complete"
              ? "Loading documents…"
              : untagged && hasMore
                ? "No untagged documents in the loaded rows."
                : search || tagIds.length || untagged
                  ? "No matching documents."
                  : "Upload a document to get started."}
          </p>
        ) : null}
        {hasMore ? (
          <Button
            variant="ghost"
            disabled={busy || limit >= 999}
            onClick={() => setLimit((n) => Math.min(n + 50, 999))}
          >
            {limit >= 999 ? "Refine your search to see more" : "Show more"}
          </Button>
        ) : null}
        {selected ? (
          <DocumentViewer
            key={selected.id}
            session={session}
            householdId={householdId}
            documentId={selected.id}
            title={selected.title}
            contentType={selected.contentType}
            onClose={() => setSelected(undefined)}
          />
        ) : null}
      </section>
    </DocumentThumbnailProvider>
  );
}

type PageRow = Row<Schema["tables"]["documents"]> & {
  file: Row<Schema["tables"]["documentFiles"]> | undefined;
  tags: readonly (Row<Schema["tables"]["documentTagAssignments"]> & {
    tag: DocumentTag | undefined;
  })[];
};

function DocumentRow({
  row,
  tags,
  householdId,
  session,
  work,
  onWork,
  onFocus,
  onBlur,
  onPreview,
}: {
  row: PageRow;
  tags: readonly DocumentTag[];
  householdId: string;
  session: MediaSession;
  work: Record<string, boolean>;
  onWork: Work;
  onFocus: () => void;
  onBlur: () => void;
  onPreview: (file: NonNullable<PageRow["file"]>) => void;
}) {
  const zero = useZero();
  const enabled = useZeroMutationEnabled();
  const [note, setNote] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const blocked =
    busy ||
    Object.entries(work).some(([key, v]) => v && key.startsWith(`${row.id}:`));
  const file = row.file;
  const uploadedAt = row.uploadedAt ?? row.createdAt ?? 0;
  const assigned = row.tags.flatMap((a) => (a.tag ? [a.tag] : []));
  const preview =
    file &&
    (file.contentType === "application/pdf" ||
      file.contentType.startsWith("image/"));

  async function remove() {
    if (blocked || !enabled) {
      return;
    }

    setBusy(true);
    setError(undefined);

    try {
      const result = await acknowledgeMutation(
        zero.mutate(
          mutators.documents.delete({ householdId, documentId: row.id }),
        ),
      );

      if (result.type !== "success") {
        throw Error();
      }
    } catch {
      setError("Unable to remove this document.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li
      className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 py-2"
      data-document-id={row.id}
      onFocusCapture={(e) => {
        if (e.target instanceof HTMLInputElement) {
          onFocus();
        }
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          onBlur();
        }
      }}
    >
      <button
        type="button"
        aria-label={`Open document: ${row.title}`}
        title={`Open ${row.title}`}
        disabled={!file}
        className="relative row-span-2 size-12 overflow-hidden rounded-md bg-raised/40 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-focus-ring"
        onClick={() => {
          if (preview) {
            onPreview(file);
          } else {
            void downloadDocument(session, householdId, row.id).catch(() =>
              setError("Unable to open this document."),
            );
          }
        }}
      >
        <DocumentFileTypeIcon contentType={file?.contentType ?? ""} />
        {file?.contentType.startsWith("image/") ? (
          <DocumentThumbnail
            documentId={row.id}
            fileId={file.id}
            title={row.title}
          />
        ) : null}
      </button>
      <div className="col-start-2 row-start-1 min-w-0">
        <DocumentText
          householdId={householdId}
          documentId={row.id}
          field="title"
          value={row.title}
          onWork={onWork}
        />
      </div>
      <div className="col-span-2 col-start-2 row-start-2 min-w-0">
        {(note || row.description !== null) && (
          <div className="mb-1 min-w-0">
            <DocumentText
              householdId={householdId}
              documentId={row.id}
              field="description"
              value={row.description ?? ""}
              onWork={onWork}
              focus={note}
            />
          </div>
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {assigned.map((tag) => (
            <span
              key={tag.id}
              className={`max-w-full wrap-anywhere rounded-sm px-2 py-0.5 text-xs ${tagClasses[tag.color]}`}
            >
              {tag.name}
            </span>
          ))}
          <div
            className="min-w-0"
            title={`File uploaded ${new Date(uploadedAt).toLocaleString()}`}
          >
            <DocumentText
              householdId={householdId}
              documentId={row.id}
              field="documentDate"
              value={
                row.documentDate ??
                new Date(uploadedAt).toISOString().slice(0, 10)
              }
              onWork={onWork}
            />
          </div>
          {!note && row.description === null && (
            <IconButton
              aria-label="Add document description"
              title="Add description"
              className="size-7!"
              disabled={!enabled}
              onClick={() => setNote(true)}
            >
              <MessageSquare aria-hidden="true" className="size-4" />
            </IconButton>
          )}
        </div>
      </div>
      <DocumentUpload
        session={session}
        householdId={householdId}
        documentId={row.id}
        onWork={onWork}
        trigger={({ choose, disabled }) => (
          <div className="col-start-3 row-start-1 flex items-center">
            <DocumentTagPicker
              householdId={householdId}
              documentId={row.id}
              tags={tags}
              selected={assigned.map((tag) => tag.id)}
              onWork={onWork}
            />
            <DocumentActions
              title={row.title}
              replaceDisabled={disabled}
              removeDisabled={!enabled || blocked}
              onDownload={() =>
                void downloadDocument(session, householdId, row.id).catch(() =>
                  setError("Unable to download this document."),
                )
              }
              onReplace={choose}
              onRemove={() => void remove()}
            />
          </div>
        )}
      />
      {error ? (
        <p
          role="alert"
          className="col-span-2 col-start-2 mt-1 text-xs text-danger"
        >
          {error}
        </p>
      ) : null}
    </li>
  );
}
