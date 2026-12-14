import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreditsEditor } from "@/components/video/credits-editor.client";
import { creditHref } from "@/lib/credits";

const searchSpexareAction = vi.hoisted(() => vi.fn());
const setCreditsAction = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/app/(app)/manage/actions.server", () => ({ searchSpexareAction, setCreditsAction }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast }));

const BERTIL = { id: "0190a3c4-0000-7000-8000-00000000c0de", name: "Bertil ”Basen” Basson" };

describe("CreditsEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchSpexareAction.mockResolvedValue({ ok: true, data: [BERTIL] });
    setCreditsAction.mockResolvedValue({ ok: true, data: null });
  });

  it("credits a spexare picked from Spexregister by id, and anyone else by the name typed", async () => {
    render(
      <CreditsEditor
        videoId="v1"
        credits={[{ name: "Gästartist", role: "Sång", spexareId: null }]}
      />
    );

    await userEvent.click(screen.getByRole("button", { name: "add" }));
    await userEvent.type(screen.getAllByLabelText("name")[1], "basen");
    await waitFor(() => expect(searchSpexareAction).toHaveBeenLastCalledWith("basen"));
    await userEvent.click(await screen.findByRole("button", { name: /Bertil.*Basen.*Basson/ }));
    await userEvent.type(screen.getAllByLabelText("role")[1], "Regi");
    await userEvent.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() =>
      expect(setCreditsAction).toHaveBeenCalledWith("v1", [
        { name: "Gästartist", role: "Sång" },
        { spexareId: BERTIL.id, role: "Regi" },
      ])
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps a spexare Spexregister does not name, and unlinking makes the row free text", async () => {
    render(
      <CreditsEditor
        videoId="v1"
        credits={[
          { name: null, role: "Ljus", spexareId: "0190a3c4-0000-7000-8000-000000000001" },
          { name: BERTIL.name, role: null, spexareId: BERTIL.id },
        ]}
      />
    );

    expect(screen.getByText("unnamedSpexare")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: `unlink:${JSON.stringify({ name: BERTIL.name })}` }));
    // The unnamed spexare keeps their row; the unlinked one is now the only name to type
    await userEvent.type(screen.getByLabelText("name"), "Bertil Basson");
    await userEvent.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() =>
      expect(setCreditsAction).toHaveBeenCalledWith("v1", [
        { spexareId: "0190a3c4-0000-7000-8000-000000000001", role: "Ljus" },
        { name: "Bertil Basson", role: null },
      ])
    );
  });
});

describe("creditHref", () => {
  it("leads to a spexare's page by id and to anyone else's by name", () => {
    expect(creditHref({ name: BERTIL.name, spexareId: BERTIL.id })).toBe(`/credits/spexare/${BERTIL.id}`);
    expect(creditHref({ name: " Gäst Artist ", spexareId: null })).toBe("/credits/G%C3%A4st%20Artist");
  });
});
