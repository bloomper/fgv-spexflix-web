import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { CreditName } from "@/components/credit-name";
import { VideoGrid } from "@/components/video/video-grid";
import { spexregisterSpexareUrl } from "@/lib/spexregister.server";
import { getCreditSpexare, getSpexareCreditVideos } from "@/lib/video/video.server";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The videos a spexare takes part in, newest first, each with what they do or play there, under the name Spexregister
 * has for them. Those who can open Spexregister get a link to the spexare there, as on Spexipedia.
 */
export default async function SpexareCreditPage({ params }: { params: Promise<{ id: string }> }) {
  return withPolicyPage(Policies.app.requireAccess, async () => {
    const { id } = await params;

    if (!ID.test(id)) {
      notFound();
    }

    const t = await getTranslations("Credits");
    const [spexare, entries, spexregisterUrl] = await Promise.all([
      getCreditSpexare(id),
      getSpexareCreditVideos(id),
      spexregisterSpexareUrl(id),
    ]);

    if (!spexare && entries.length === 0) {
      notFound();
    }

    const roles = new Map(entries.map((entry) => [entry.video.id, entry.role]));

    return (
      <Page variant="content">
        <PageHeader
          title={spexare ? <CreditName name={spexare.name} /> : t("unnamedSpexare")}
          eyebrow={
            <Link
              href="/credits"
              className="text-link hover:text-link/80"
            >
              {t("all")}
            </Link>
          }
          description={t("videos", { count: entries.length })}
          actions={
            spexregisterUrl && (
              <a
                href={spexregisterUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link hover:text-link/80 inline-flex items-center gap-1 text-sm"
              >
                {t("inSpexregister")}
                <ExternalLink
                  className="size-3.5"
                  aria-hidden
                />
              </a>
            )
          }
        />
        {entries.length === 0 ? (
          <DataEmpty
            title={t("nothing")}
            description={null}
          />
        ) : (
          <VideoGrid
            videos={entries.map((entry) => entry.video)}
            label={(video) => roles.get(video.id) ?? null}
          />
        )}
      </Page>
    );
  });
}
