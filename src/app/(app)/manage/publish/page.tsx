import { getLocale, getTranslations } from "next-intl/server";
import { getVideos } from "@/lib/video/video.server";
import { kindName } from "@/utils/format";
import { formatDuration } from "@/utils/duration";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";
import { BulkPublish } from "@/components/video/bulk-publish.client";

/**
 * Unpublished videos, e.g. after an import, to publish several or all at once. Only READY videos can be published;
 * the others are counted.
 */
export default async function BulkPublishPage() {
  return withPolicyPage(Policies.editor.requireEditor, async () => {
    const t = await getTranslations("BulkPublish");
    const locale = await getLocale();
    const data = await getVideos({ includeUnpublished: true });
    const unpublished = (data?.videos ?? []).filter((video) => !video.published);
    const ready = unpublished.filter((video) => video.status === "READY");

    return (
      <Page variant="content">
        <PageHeader
          title={t("title")}
          description={t("description")}
        />
        <BulkPublish
          videos={ready.map((video) => ({
            id: video.id,
            title: video.title,
            detail: [
              video.year,
              kindName(video.kind, locale),
              video.durationMs ? formatDuration(video.durationMs / 1000) : null,
            ]
              .filter(Boolean)
              .join(" · "),
          }))}
          notReady={unpublished.length - ready.length}
        />
      </Page>
    );
  });
}
