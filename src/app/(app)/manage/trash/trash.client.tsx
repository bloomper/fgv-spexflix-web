"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@bloomper/fgv-web-ui/ui/button";
import { formatInstant } from "@/utils/format";
import {
  deleteCollectionAction,
  deleteVideoAction,
  emptyTrashAction,
  trashCollectionAction,
  trashVideoAction,
} from "@/app/(app)/manage/actions.server";
import { useDialogs } from "@bloomper/fgv-web-ui/shell/dialogs";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";

type Item = { id: string; title: string; trashedAt?: string | null; detail?: string };

/**
 * Trashed videos and collections: editors restore, admins delete for good, which deletes a video's files. The videos of
 * a collection stay.
 */
export function TrashList({ videos, collections, admin }: { videos: Item[]; collections: Item[]; admin: boolean }) {
  const t = useTranslations("Trash");
  const { confirm } = useDialogs();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (work: () => Promise<{ ok: boolean; message?: string }>) =>
    startTransition(async () => {
      const result = await work();

      if (result.ok) {
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });

  const list = (items: Item[], kind: "video" | "collection") => (
    <ul className="divide-y rounded-lg border">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center gap-3 px-3 py-2"
        >
          <div className="min-w-0 flex-1">
            <div className="font-medium">{item.title}</div>
            <div className="text-muted-foreground text-xs">
              {[item.detail, item.trashedAt ? t("trashedAt", { date: formatInstant(item.trashedAt) ?? "" }) : null]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              run(() => (kind === "video" ? trashVideoAction(item.id, false) : trashCollectionAction(item.id, false)))
            }
          >
            {t("restore")}
          </Button>
          {admin && (
            <Button
              variant="destructive"
              size="sm"
              disabled={pending}
              onClick={async () => {
                if (
                  await confirm({
                    title: t(kind === "video" ? "confirmDelete" : "confirmDeleteCollection", { title: item.title }),
                    confirmLabel: t("delete"),
                    destructive: true,
                  })
                ) {
                  run(() => (kind === "video" ? deleteVideoAction(item.id) : deleteCollectionAction(item.id)));
                }
              }}
            >
              {t("delete")}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );

  if (videos.length === 0 && collections.length === 0) {
    return (
      <DataEmpty
        title={t("empty")}
        description={null}
      />
    );
  }
  return (
    <div className="space-y-6">
      {admin && (
        <Button
          variant="destructive"
          disabled={pending}
          onClick={async () =>
            (await confirm({
              title: t("confirmEmpty"),
              confirmLabel: t("emptyTrash"),
              destructive: true,
            })) && run(emptyTrashAction)
          }
        >
          {t("emptyTrash")}
        </Button>
      )}
      {videos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t("videos")}</h2>
          {list(videos, "video")}
        </section>
      )}
      {collections.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t("collections")}</h2>
          {list(collections, "collection")}
        </section>
      )}
    </div>
  );
}
