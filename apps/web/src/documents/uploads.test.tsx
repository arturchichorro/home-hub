import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DocumentUpload } from "./uploads";

vi.mock("../zero/use-zero-mutation-enabled", () => ({
  useZeroMutationEnabled: () => true,
}));

const session = {
  accessToken: "fixture",
  userId: crypto.randomUUID(),
  onSessionExpired: vi.fn(),
};

it("selects multiple new documents, but only one replacement for an existing document", () => {
  const render = (documentId?: string) =>
    renderToStaticMarkup(
      <DocumentUpload
        {...(documentId ? { documentId } : {})}
        session={session}
        householdId={crypto.randomUUID()}
        trigger={() => null}
      />,
    );
  expect(render()).toContain('multiple=""');
  const replacement = render(crypto.randomUUID());
  expect(replacement).toContain('aria-label="Choose replacement file"');
  expect(replacement).not.toContain('multiple=""');
});
