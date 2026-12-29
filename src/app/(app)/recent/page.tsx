import { getTranslations } from "next-intl/server";
import { VideoGrid } from "@/components/video/video-grid";
import { getRecentlyWatched } from "@/lib/video/video.server";
import { formatDate } from "@/utils/format";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";

/**
 * The videos the user watched lately, some of them or to the end, most recent first.
 */
export default async function RecentPage() {
  return withPolicyPage(Policies.app.requireAccess, async () => {
    const t = await getTranslations("Recent");
    const videos = await getRecentlyWatched();

    return (
      <Page variant="content">
        <PageHeader title={t("title")} />
        {videos.length > 0 ? (
          <VideoGrid
            videos={videos}
            label={(video) => {
              const date = formatDate(videos.find((item) => item.id === video.id)?.lastWatchedAt);

              return date ? t("lastWatched", { date }) : null;
            }}
          />
        ) : (
          <DataEmpty
            title={t("empty")}
            description={null}
          />
        )}
      </Page>
    );
  });
}
