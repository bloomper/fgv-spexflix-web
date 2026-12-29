"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@bloomper/fgv-web-ui/ui/button";
import { CollectionForm, type CollectionVideoOption } from "@/components/video/collection-form.client";
import {
  createCollectionAction,
  trashCollectionAction,
  updateCollectionAction,
} from "@/app/(app)/manage/actions.server";
import { useDialogs } from "@bloomper/fgv-web-ui/shell/dialogs";
import { track } from "@bloomper/fgv-web-ui/shell/track";

type Props = {
  collection?: { id: string; title: string; description?: string | null; videoIds: string[] };
  videos: CollectionVideoOption[];
};

/**
 * Creates a collection, or changes one or moves it to the trash. The new collection's form starts over after saving, as
 * Cache Components keep the page mounted.
 */
export function CollectionEditor({ collection, videos }: Props) {
  const t = useTranslations("Collections");
  const router = useRouter();
  const { confirm } = useDialogs();
  const [generation, setGeneration] = useState(0);

  return (
    <div className="space-y-6">
      <CollectionForm
        // Merging and splitting change what the form shows: it starts over with the new videos, or saving would undo them
        key={`${generation}:${collection?.description ?? ""}:${collection?.videoIds.join() ?? ""}`}
        videos={videos}
        submitLabel={collection ? t("save") : t("create")}
        initial={
          collection
            ? {
                title: collection.title,
                description: collection.description,
                videoIds: collection.videoIds,
              }
            : undefined
        }
        onSubmit={async (input) => {
          const result = collection
            ? await updateCollectionAction(collection.id, input)
            : await createCollectionAction(input);

          if (!result.ok) {
            toast.error(result.message);
            return false;
          }
          if (collection) {
            toast.success(t("saved"));
            router.refresh();
          } else {
            track("collection-create", { videos: input.videoIds.length });
            router.push(`/manage/collections/${result.data}`);
            setGeneration((current) => current + 1);
          }
          return true;
        }}
      />
      {collection && (
        <section className="border-destructive/40 space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">{t("trash")}</h2>
          <p className="text-muted-foreground text-sm">{t("trashText")}</p>
          <Button
            variant="destructive"
            onClick={async () => {
              if (
                !(await confirm({
                  title: t("confirmTrash", { title: collection.title }),
                  confirmLabel: t("toTrash"),
                  destructive: true,
                }))
              ) {
                return;
              }

              const result = await trashCollectionAction(collection.id, true);

              if (result.ok) {
                toast.success(t("trashed"));
                router.push("/manage/collections");
              } else {
                toast.error(result.message);
              }
            }}
          >
            <Trash2 />
            {t("toTrash")}
          </Button>
        </section>
      )}
    </div>
  );
}
