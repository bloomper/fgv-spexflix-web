import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({ update: vi.fn() }));

vi.mock("@/app/(app)/manage/actions.server", () => ({
  createCollectionAction: vi.fn(),
  trashCollectionAction: vi.fn(),
  updateCollectionAction: mocks.update,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@bloomper/fgv-web-ui/shell/dialogs", () => ({ useDialogs: () => ({ confirm: vi.fn() }) }));

import { CollectionEditor } from "../collection-editor.client";

const VIDEOS = [
  { id: "v1", title: "Nobel", year: 1975, published: true },
  { id: "v2", title: "Cleopatra", year: 2024, published: true },
];
const COLLECTION = { id: "c1", title: "Bästa numren", description: null, videoIds: ["v1"] };

describe("CollectionEditor", () => {
  it("shows and saves the videos a merge added, also when the page stays open", async () => {
    mocks.update.mockResolvedValue({ ok: true, data: null });

    const { rerender } = render(
      <CollectionEditor
        collection={COLLECTION}
        videos={VIDEOS}
      />
    );

    // Merging refreshes the page's data, not the page itself
    rerender(
      <CollectionEditor
        collection={{ ...COLLECTION, videoIds: ["v1", "v2"] }}
        videos={VIDEOS}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith("c1", expect.objectContaining({ videoIds: ["v1", "v2"] }))
    );
  });
});
