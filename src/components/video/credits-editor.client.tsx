"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Plus, UserRound, X } from "lucide-react";
import { Button } from "@bloomper/fgv-web-ui/ui/button";
import { Input } from "@bloomper/fgv-web-ui/ui/input";
import { Label } from "@bloomper/fgv-web-ui/ui/label";
import { searchSpexareAction, setCreditsAction } from "@/app/(app)/manage/actions.server";
import { CreditName } from "@/components/credit-name";

/**
 * A credit as the editor holds it: a spexare in Spexregister by id, shown by the name Spexregister has for them
 * (`label`, null when it does not name them), or someone outside FGV by the name typed.
 */
type Row = { name: string; role: string; spexareId: string | null; label: string | null };

type Hit = { id: string; name: string };

/**
 * Spexare in Spexregister matching what is typed in one row's name. Only the answer to the latest search is shown.
 */
function useSpexareSearch() {
  const [hits, setHits] = useState<{ index: number; hits: Hit[] } | null>(null);
  const [pending, startTransition] = useTransition();
  const latest = useRef(0);

  const search = (index: number, q: string) => {
    const asked = ++latest.current;

    if (q.trim().length < 2) {
      setHits(null);
      return;
    }
    startTransition(async () => {
      const result = await searchSpexareAction(q);

      if (asked === latest.current) {
        setHits({ index, hits: result.ok ? result.data : [] });
      }
    });
  };
  const clear = () => {
    latest.current++;
    setHits(null);
  };

  return { hits, pending, search, clear };
}

/**
 * Who takes part in a video ("Medverkande"), with what each does or plays, in the order shown on the video's page.
 * Typing a name searches Spexregister: picking a spexare credits them by id, so that they are always shown by the one
 * name Spexregister has for them; a name left as typed is someone outside FGV. Rows without either are left out when
 * saving.
 */
export function CreditsEditor({
  videoId,
  credits,
}: {
  videoId: string;
  credits: { name?: string | null; role?: string | null; spexareId?: string | null }[];
}) {
  const t = useTranslations("Credits");
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() =>
    credits.map((credit) =>
      credit.spexareId
        ? { name: "", role: credit.role ?? "", spexareId: credit.spexareId, label: credit.name ?? null }
        : { name: credit.name ?? "", role: credit.role ?? "", spexareId: null, label: null }
    )
  );
  const [pending, startTransition] = useTransition();
  const { hits, pending: searching, search, clear } = useSpexareSearch();
  const update = (index: number, changes: Partial<Row>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...changes } : row)));
  const change = (index: number, field: "name" | "role", value: string) => update(index, { [field]: value });
  const shown = (row: Row) => (row.spexareId ? (row.label ?? t("unnamedSpexare")) : row.name);
  const move = (from: number, to: number) =>
    setRows((current) => {
      const copy = [...current];
      const [moved] = copy.splice(from, 1);

      copy.splice(to, 0, moved);
      return copy;
    });

  const save = () =>
    startTransition(async () => {
      const result = await setCreditsAction(
        videoId,
        rows
          .filter((row) => row.spexareId || row.name.trim())
          .map((row) =>
            row.spexareId
              ? { spexareId: row.spexareId, role: row.role || null }
              : { name: row.name, role: row.role || null }
          )
      );

      if (result.ok) {
        toast.success(t("saved"));
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });

  return (
    <section
      className="space-y-3"
      aria-labelledby="credits-heading"
    >
      <h2
        id="credits-heading"
        className="text-lg font-semibold"
      >
        {t("title")}
      </h2>
      <p className="text-muted-foreground text-sm">{t("editText")}</p>
      <ol className="space-y-2">
        {rows.map((row, index) => (
          <li
            key={index}
            className="flex flex-wrap items-end gap-2"
          >
            <div className="relative min-w-48 flex-1 space-y-1">
              <Label
                htmlFor={`credit-name-${index}`}
                className="text-xs"
              >
                {t("name")}
              </Label>
              {row.spexareId ? (
                <div
                  id={`credit-name-${index}`}
                  className="border-input flex h-9 min-w-0 items-center gap-1.5 rounded-md border px-3 text-sm"
                  title={row.label ? t("fromSpexregister") : t("unnamedHelp")}
                >
                  <UserRound
                    className="text-muted-foreground size-3.5 shrink-0"
                    aria-label={t("fromSpexregister")}
                  />
                  <span className={row.label ? "min-w-0 truncate" : "text-muted-foreground min-w-0 truncate italic"}>
                    {row.label ? <CreditName name={row.label} /> : t("unnamedSpexare")}
                  </span>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground ml-auto shrink-0"
                    aria-label={t("unlink", { name: shown(row) })}
                    onClick={() => update(index, { spexareId: null, label: null, name: "" })}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ) : (
                <Input
                  id={`credit-name-${index}`}
                  value={row.name}
                  maxLength={255}
                  autoComplete="off"
                  onChange={(event) => {
                    change(index, "name", event.target.value);
                    search(index, event.target.value);
                  }}
                  onKeyDown={(event) => event.key === "Escape" && clear()}
                />
              )}
              {!row.spexareId && hits?.index === index && (hits.hits.length > 0 || searching) && (
                <ul className="border-border bg-popover absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border shadow-lg">
                  {hits.hits.map((hit) => (
                    <li key={hit.id}>
                      <button
                        type="button"
                        className="hover:bg-accent flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-sm"
                        onClick={() => {
                          update(index, { spexareId: hit.id, label: hit.name, name: "" });
                          clear();
                        }}
                      >
                        <UserRound
                          className="text-muted-foreground size-3.5 shrink-0"
                          aria-hidden
                        />
                        <CreditName name={hit.name} />
                      </button>
                    </li>
                  ))}
                  {searching && <li className="text-muted-foreground px-3 py-1.5 text-xs">{t("searching")}</li>}
                </ul>
              )}
            </div>
            <div className="min-w-40 flex-1 space-y-1">
              <Label
                htmlFor={`credit-role-${index}`}
                className="text-xs"
              >
                {t("role")}
              </Label>
              <Input
                id={`credit-role-${index}`}
                value={row.role}
                maxLength={255}
                placeholder={t("rolePlaceholder")}
                onChange={(event) => change(index, "role", event.target.value)}
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
              aria-label={t("moveUp", { name: shown(row) })}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={index === rows.length - 1}
              onClick={() => move(index, index + 1)}
              aria-label={t("moveDown", { name: shown(row) })}
            >
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("remove", { name: shown(row) })}
              onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
            >
              <X />
            </Button>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => setRows((current) => [...current, { name: "", role: "", spexareId: null, label: null }])}
        >
          <Plus />
          {t("add")}
        </Button>
        <Button
          disabled={pending}
          onClick={save}
        >
          {t("save")}
        </Button>
      </div>
    </section>
  );
}
