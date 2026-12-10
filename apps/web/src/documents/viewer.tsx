import {
  Button,
  DialogPopup,
  DialogRoot,
  IconButton,
  X,
} from "@home-hub/ui-web";
import { useEffect, useState } from "react";
import { ImageViewer } from "../media/image-viewer";
import type { MediaSession } from "../media/session";
import { useBlockAppUpdate } from "../updates/activity";
import { readDocument } from "./api";

export function DocumentViewer({
  householdId,
  documentId,
  title,
  contentType,
  session,
  onClose,
}: {
  householdId: string;
  documentId: string;
  title: string;
  contentType: string;
  session: MediaSession;
  onClose: () => void;
}) {
  const [file, setFile] = useState<Awaited<ReturnType<typeof readDocument>>>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [downloadError, setDownloadError] = useState(false);
  const image = (file?.contentType ?? contentType).startsWith("image/")
    ? { id: documentId, width: null, height: null }
    : undefined;
  useBlockAppUpdate(true);

  const { accessToken, onSessionExpired, userId } = session;

  useEffect(() => {
    void attempt;

    let alive = true;
    setError(false);
    setFile(undefined);
    void readDocument(
      { accessToken, onSessionExpired, userId },
      householdId,
      documentId,
      "inline",
    ).then(
      (f) => {
        if (alive) {
          setFile(f);
        }
      },
      () => {
        if (alive) {
          setError(true);
        }
      },
    );

    return () => {
      alive = false;
    };
  }, [accessToken, onSessionExpired, userId, householdId, documentId, attempt]);

  if (image) {
    return (
      <ImageViewer
        image={image}
        images={[image]}
        thumbnailUrl={undefined}
        viewerUrl={file?.url}
        error={error}
        alt={title}
        canDelete={false}
        deleting={false}
        deleteDescription=""
        actionError={
          downloadError ? "Unable to download this document." : undefined
        }
        onSelect={() => {}}
        onDelete={() => {}}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
        actions={
          <>
            {file && (
              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center rounded-md bg-raised px-3 text-sm text-foreground hover:bg-surface focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                Open file
              </a>
            )}
            {error && (
              <Button
                size="compact"
                variant="secondary"
                onClick={() => setAttempt((n) => n + 1)}
              >
                Retry preview
              </Button>
            )}
            <Button
              size="compact"
              variant="secondary"
              onClick={() => {
                setDownloadError(false);
                void downloadDocument(session, householdId, documentId).catch(
                  () => setDownloadError(true),
                );
              }}
            >
              Download
            </Button>
          </>
        }
      />
    );
  }

  return (
    <DialogRoot
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogPopup
        title={title}
        size="large"
        appearance="bare"
        className="rounded-sm border border-border bg-canvas p-4"
      >
        <div className="mb-3 flex items-center gap-3">
          <h2 className="min-w-0 flex-1 truncate text-sm font-medium">
            {title}
          </h2>
          <IconButton aria-label="Close document preview" onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
          </IconButton>
        </div>
        {error ? (
          <div role="alert">
            <p>Unable to preview this file.</p>
            <Button variant="ghost" onClick={() => setAttempt((n) => n + 1)}>
              Retry preview
            </Button>
          </div>
        ) : !file ? (
          <p className="text-sm text-muted">Loading document…</p>
        ) : (
          <>
            <div className="grid min-h-40 place-items-center">
              {file.contentType === "application/pdf" ? (
                <iframe
                  title={title}
                  src={file.url}
                  className="h-[70dvh] w-full border-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <p>This file is available as a download.</p>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                Open file
              </a>
              <Button
                size="compact"
                variant="ghost"
                onClick={() =>
                  void downloadDocument(session, householdId, documentId).catch(
                    () => setError(true),
                  )
                }
              >
                Download
              </Button>
            </div>
          </>
        )}
      </DialogPopup>
    </DialogRoot>
  );
}

export async function downloadDocument(
  session: MediaSession,
  householdId: string,
  documentId: string,
) {
  const file = await readDocument(
    session,
    householdId,
    documentId,
    "attachment",
  );
  const a = document.createElement("a");
  a.href = file.url;
  a.download = file.filename;
  a.rel = "noreferrer";
  document.body.append(a);
  a.click();
  a.remove();
}
