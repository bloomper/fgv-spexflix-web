"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { Button } from "@bloomper/fgv-web-ui/ui/button";
import { Checkbox } from "@bloomper/fgv-web-ui/ui/checkbox";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { ServerPagination } from "@bloomper/fgv-web-ui/shell/server-pagination";
import { useDialogs } from "@bloomper/fgv-web-ui/shell/dialogs";
import { publishVideosAction } from "@/app/(app)/manage/actions.server";
import { track } from "@bloomper/fgv-web-ui/shell/track";

export type BulkPublishItem = { id: string; title: string; detail?: string | null };

/**
 * Unpublished videos that are ready, with checkboxes to publish the selected ones, or all of them, after a
 * confirmation. The selection spans the pages, but never reaches outside the filter. Also says how many unpublished ones are not ready yet, which cannot be published.
 */
export function BulkPublish({
  videos,
  notReady,
  filtered = false,
  page = 1,
  pageSize = videos.length,
  pages = 1,
}: {
  /** Every one that matches the filter, of all pages. */
  videos: BulkPublishItem[];
  notReady: number;
  /** Whether `videos` are only some of those waiting; "all" then means all of these. */
  filtered?: boolean;
  page?: number;
  pageSize?: number;
  pages?: number;
}) {
  const t = useTranslations("BulkPublish");
  const { confirm } = useDialogs();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Only what is still listed counts: a refresh leaves out what was published
  const chosen = videos.filter((video) => selected.has(video.id)).map((video) => video.id);
  const shown = videos.slice((page - 1) * pageSize, page * pageSize);
  const allSelected = videos.length > 0 && chosen.length === videos.length;

  const run = async (ids: string[] | null, question: string) => {
    if (
      !(await confirm({
        title: question,
        description: t("confirmText"),
        confirmLabel: t("publish"),
      }))
    ) {
      return;
    }
    startTransition(async () => {
      const result = await publishVideosAction(ids);

      if (result.ok) {
        track("videos-publish", { count: result.data, all: ids === null });
        toast.success(t("published", { count: result.data }));
        setSelected(new Set());
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  };

  const waiting =
    notReady > 0 ? (
      <p className="text-muted-foreground text-sm">
        {t("notReady", { count: notReady })}{" "}
        <Link
          href="/manage/queue"
          className="text-link hover:text-link/80"
        >
          {t("queue")}
        </Link>
      </p>
    ) : null;

  if (videos.length === 0) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <DataEmpty
          title={filtered ? t("noneMatching") : t("none")}
          description={null}
        />
        {waiting}
      </div>
    );
  }
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">
          {t("videos")} <span className="text-muted-foreground text-sm tabular-nums">{videos.length}</span>
        </h2>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || chosen.length === 0}
          onClick={() => run(chosen, t("confirmSelected", { count: chosen.length }))}
        >
          <Send aria-hidden /> {t("publishSelected", { count: chosen.length })}
        </Button>
        <Button
          size="sm"
          disabled={pending}
          onClick={() =>
            filtered
              ? run(
                  videos.map((video) => video.id),
                  t("confirmSelected", { count: videos.length })
                )
              : run(null, t("confirmAll", { count: videos.length }))
          }
        >
          <Send aria-hidden /> {t(filtered ? "publishMatching" : "publishAll", { count: videos.length })}
        </Button>
      </div>
      {waiting}
      <ul className="divide-border border-border bg-card divide-y rounded-lg border text-sm">
        <li className="flex items-center gap-3 px-3 py-2">
          <label className="text-muted-foreground flex items-center gap-2">
            <Checkbox
              checked={allSelected}
              indeterminate={!allSelected && chosen.length > 0}
              onCheckedChange={(checked) => setSelected(new Set(checked ? videos.map((video) => video.id) : []))}
            />
            {t("selectAll")}
          </label>
        </li>
        {shown.map((video) => (
          <li
            key={video.id}
            className="flex flex-wrap items-center gap-3 px-3 py-2"
          >
            <Checkbox
              aria-label={t("select", { title: video.title })}
              checked={selected.has(video.id)}
              onCheckedChange={(checked) =>
                setSelected((current) => {
                  const next = new Set(current);

                  if (checked) {
                    next.add(video.id);
                  } else {
                    next.delete(video.id);
                  }
                  return next;
                })
              }
            />
            <Link
              href={`/manage/videos/${video.id}`}
              className="hover:text-link font-medium"
            >
              {video.title}
            </Link>
            {video.detail && <span className="text-muted-foreground text-xs">{video.detail}</span>}
          </li>
        ))}
      </ul>
      <ServerPagination
        page={page}
        pageSize={pageSize}
        pages={pages}
      />
    </section>
  );
}
