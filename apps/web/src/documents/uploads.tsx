import {
  documentFormats,
  documentUploadSchema,
} from "@home-hub/shared/documents";
import { Button, IconButton, Plus, Upload } from "@home-hub/ui-web";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAppHeaderRightComponent } from "../app-header-right-component";
import type { MediaSession } from "../media/session";
import { useZeroMutationEnabled } from "../zero/use-zero-mutation-enabled";
import {
  beginDocumentUpload,
  confirmDocumentUpload,
  type UploadSession,
  uploadDocumentBytes,
} from "./api";
import { DocumentWorkGuard } from "./work-guard";

type UploadJob = {
  id: string;
  file: File;
  pending?: UploadSession;
  uploaded?: boolean;
  started?: number;
  error?: string | undefined;
};

export function DocumentUpload({
  session,
  householdId,
  documentId,
  onWork,
  onSaved,
  trigger,
}: {
  session: MediaSession;
  householdId: string;
  documentId?: string;
  onWork?: (key: string, busy: boolean) => void;
  onSaved?: () => void;
  trigger?: (props: { choose: () => void; disabled: boolean }) => ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const mounted = useRef(true);
  const latestSession = useRef(session);
  latestSession.current = session;
  const enabled = useZeroMutationEnabled();
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [active, setActive] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [phase, setPhase] = useState("");
  const [completed, setCompleted] = useState(0);
  const key = `${documentId ?? "new"}:upload`;
  const chooseFile = useCallback(() => input.current?.click(), []);
  const dirty = jobs.length > 0;
  const disabled = !enabled || dirty || busy;

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    onWork?.(key, dirty || busy);

    return () => onWork?.(key, false);
  }, [onWork, key, dirty, busy]);

  function discard(id?: string) {
    if (!lock.current) {
      setJobs((current) => (id ? current.filter((job) => job.id !== id) : []));
    }
  }

  async function run(batch: UploadJob[], add = false) {
    if (!batch.length || lock.current || !enabled) {
      return;
    }

    lock.current = true;
    setBusy(true);
    setCompleted(0);
    if (add) {
      setJobs(batch);
    }

    let succeeded = 0;
    let expired = false;
    const uploadSession = (): MediaSession => ({
      ...latestSession.current,
      onSessionExpired: () => {
        expired = true;
        latestSession.current.onSessionExpired();
      },
    });

    try {
      for (const original of batch) {
        if (!mounted.current) {
          return;
        }
        const job = { ...original, error: undefined };
        setActive(job.id);
        setPercent(0);
        setPhase("Preparing");
        if (expired) {
          setJobs((current) =>
            current.map((item) =>
              item.id === job.id
                ? { ...job, error: "Session expired. Retry after signing in." }
                : item,
            ),
          );
          continue;
        }

        try {
          const validation = documentUploadSchema.safeParse({
            filename: job.file.name,
            byteSize: job.file.size,
            ...(documentId ? { documentId } : {}),
          });
          if (!validation.success) {
            throw Error("Choose a supported document up to 50 MiB.");
          }

          if (
            !job.pending ||
            (!job.uploaded && Date.now() - (job.started ?? 0) > 240000)
          ) {
            job.pending = await beginDocumentUpload(
              uploadSession(),
              householdId,
              job.file,
              documentId,
            );
            job.started = Date.now();
            job.uploaded = false;
          }

          if (!job.uploaded) {
            setPhase("Uploading");
            await uploadDocumentBytes(job.file, job.pending.url, (n) => {
              if (mounted.current) {
                setPercent(n);
              }
            });
            job.uploaded = true;
          }

          setPhase("Checking file");
          await confirmDocumentUpload(
            uploadSession(),
            householdId,
            job.pending.fileId,
          );
          if (mounted.current) {
            succeeded += 1;
            setJobs((current) => current.filter((item) => item.id !== job.id));
            onSaved?.();
          }
        } catch (error) {
          if (mounted.current) {
            setJobs((current) =>
              current.map((item) =>
                item.id === job.id
                  ? {
                      ...job,
                      error:
                        error instanceof Error
                          ? error.message
                          : "Unable to upload this document.",
                    }
                  : item,
              ),
            );
          }
        }
      }
    } finally {
      lock.current = false;
      if (mounted.current) {
        setActive(undefined);
        setBusy(false);
        setCompleted(succeeded);
      }
    }
  }

  return (
    <div className={documentId ? "" : "contents"}>
      <input
        ref={input}
        className="sr-only"
        type="file"
        aria-label={
          documentId ? "Choose replacement file" : "Choose document files"
        }
        accept={Object.keys(documentFormats)
          .map((e) => `.${e}`)
          .join(",")}
        multiple={!documentId}
        disabled={disabled}
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = "";
          if (!disabled) {
            const chosen = documentId ? files.slice(0, 1) : files;
            void run(
              chosen.map((file) => ({ id: crypto.randomUUID(), file })),
              true,
            );
          }
        }}
      />
      {trigger ? (
        trigger({ choose: chooseFile, disabled })
      ) : documentId ? (
        <IconButton
          aria-label="Replace document file"
          className="size-7!"
          disabled={disabled}
          onClick={chooseFile}
        >
          <Upload aria-hidden="true" className="size-4" />
        </IconButton>
      ) : (
        <DocumentUploadHeaderAction disabled={disabled} choose={chooseFile} />
      )}
      {dirty && (
        <ul
          aria-label="Document uploads"
          className={
            documentId
              ? "mt-2 max-w-64 text-xs"
              : "max-h-56 divide-y divide-border overflow-y-auto border-b border-border text-sm"
          }
        >
          {jobs.map((job) => (
            <li
              key={job.id}
              className="min-w-0 py-2"
              aria-busy={job.id === active || undefined}
            >
              <p className="wrap-anywhere">{job.file.name}</p>
              <p className="text-muted" aria-live="polite">
                {job.id === active
                  ? `${phase}${phase === "Uploading" ? ` ${percent}%` : ""}…`
                  : (job.error ?? "Waiting…")}
              </p>
              {job.error && job.id !== active && (
                <div className="flex gap-2">
                  <Button
                    size="compact"
                    variant="ghost"
                    disabled={!enabled || busy}
                    onClick={() => void run([job])}
                  >
                    Retry
                  </Button>
                  <Button
                    size="compact"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => discard(job.id)}
                  >
                    Discard
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {completed > 0 && !documentId && (
        <span role="status" className="sr-only">
          {completed === 1
            ? "Document uploaded."
            : `${completed} documents uploaded.`}
        </span>
      )}
      {(dirty || busy) && (
        <DocumentWorkGuard
          dirty={dirty}
          busy={busy}
          discard={() => discard()}
        />
      )}
    </div>
  );
}

// Register only the control in the header; upload/draft state stays on the page.
function DocumentUploadHeaderAction({
  choose,
  disabled,
}: {
  choose: () => void;
  disabled: boolean;
}) {
  const action = useMemo(
    () => (
      <IconButton
        aria-label="Upload documents"
        title="Upload documents"
        className="size-7!"
        disabled={disabled}
        onClick={choose}
      >
        <Plus aria-hidden="true" className="size-4" />
      </IconButton>
    ),
    [choose, disabled],
  );
  useAppHeaderRightComponent(action);

  return null;
}
