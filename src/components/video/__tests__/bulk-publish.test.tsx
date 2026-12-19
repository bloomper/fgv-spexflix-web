import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const publishVideosAction = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
  usePathname: () => "/manage/publish",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ children, href, className }: { children?: ReactNode; href: string; className?: string }) => (
    <a
      href={href}
      className={className}
    >
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/app/(app)/manage/actions.server", () => ({ publishVideosAction }));

import { BulkPublish } from "@/components/video/bulk-publish.client";
import { DialogsProvider } from "@bloomper/fgv-web-ui/shell/dialogs";

const VIDEOS = [
  { id: "v1", title: "Cleopatra", detail: "2024 · Föreställning" },
  { id: "v2", title: "Napoleon", detail: null },
  { id: "v3", title: "Nobel", detail: "1975" },
];

const show = (videos = VIDEOS, notReady = 0) =>
  render(
    <DialogsProvider>
      <BulkPublish
        videos={videos}
        notReady={notReady}
      />
    </DialogsProvider>
  );
const confirm = async () =>
  userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "publish" }));

describe("BulkPublish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    publishVideosAction.mockResolvedValue({ ok: true, data: 2 });
  });

  it("publishes the selected videos after a confirmation", async () => {
    show();

    expect(screen.getByRole("button", { name: /^publishSelected/ })).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: 'select:{"title":"Cleopatra"}' }));
    await userEvent.click(screen.getByRole("checkbox", { name: 'select:{"title":"Nobel"}' }));
    await userEvent.click(screen.getByRole("button", { name: 'publishSelected:{"count":2}' }));
    expect(await screen.findByText('confirmSelected:{"count":2}')).toBeInTheDocument();
    await confirm();
    await waitFor(() => expect(publishVideosAction).toHaveBeenCalledWith(["v1", "v3"]));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('published:{"count":2}'));
    expect(refresh).toHaveBeenCalled();
  });

  it("selects all, and publishes every unpublished one only when the editor confirms", async () => {
    show();

    await userEvent.click(screen.getByRole("checkbox", { name: "selectAll" }));
    expect(screen.getByRole("button", { name: 'publishSelected:{"count":3}' })).toBeEnabled();

    await userEvent.click(screen.getByRole("button", { name: 'publishAll:{"count":3}' }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: /cancel/i }));
    expect(publishVideosAction).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: 'publishAll:{"count":3}' }));
    await confirm();
    await waitFor(() => expect(publishVideosAction).toHaveBeenCalledWith(null));
  });

  it("publishes only what matches while filtered, from every page", async () => {
    render(
      <DialogsProvider>
        <BulkPublish
          videos={VIDEOS}
          notReady={0}
          filtered
          page={2}
          pageSize={2}
          pages={2}
        />
      </DialogsProvider>
    );

    expect(screen.getByRole("link", { name: "Nobel" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Cleopatra" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: 'publishMatching:{"count":3}' }));
    await confirm();
    await waitFor(() => expect(publishVideosAction).toHaveBeenCalledWith(["v1", "v2", "v3"]));
  });

  it("shows the server's message when publishing fails", async () => {
    publishVideosAction.mockResolvedValue({ ok: false, code: "FORBIDDEN", message: "Nej" });
    show();

    await userEvent.click(screen.getByRole("button", { name: 'publishAll:{"count":3}' }));
    await confirm();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nej"));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("says how many are not ready yet, also when nothing can be published", () => {
    show([], 4);

    expect(screen.getByText("none")).toBeInTheDocument();
    expect(screen.getByText(/^notReady:\{"count":4\}/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "queue" })).toHaveAttribute("href", "/manage/queue");
    expect(screen.queryByRole("button", { name: /^publishAll/ })).not.toBeInTheDocument();
  });
});
