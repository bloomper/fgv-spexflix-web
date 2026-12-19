import { getLocale, getTranslations } from "next-intl/server";
import { getVideos } from "@/lib/video/video.server";
import { kindName } from "@/utils/format";
import { formatDuration } from "@/utils/duration";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";
import { FilterBar, FilterReset, FilterSearch, FilterSelect } from "@bloomper/fgv-web-ui/shell/url-filters";
import { matches, pageOfList, searchOf } from "@/utils/paging";
import { BulkPublish } from "@/components/video/bulk-publish.client";

const FILTERS = ["q", "kind", "year"];

type Search = { q?: string; kind?: string; year?: string; page?: string; size?: string };

/**
 * Unpublished videos, e.g. after an import, to publish several or all at once. Only READY videos can be published;
 * the others are counted. Narrowed by text, kind and year, and paged; what is selected stays so from page to page.
 */
export default async function BulkPublishPage({ searchParams }: { searchParams: Promise<Search> }) {
  return withPolicyPage(Policies.editor.requireEditor, async () => {
    const t = await getTranslations("BulkPublish");
    const locale = await getLocale();
    const tm = await getTranslations("Manage");
    const search = await searchParams;
    const q = searchOf(search.q);
    const data = await getVideos({ includeUnpublished: true });
    const unpublished = (data?.videos ?? []).filter((video) => !video.published);
    const ready = unpublished.filter((video) => video.status === "READY");
    // What there is to choose from is what waits: a kind or year that only published videos have is left out
    const kinds = (data?.videoKinds ?? []).filter((kind) => ready.some((video) => video.kind.id === kind.id));
    const years = (data?.years ?? []).filter((year) => ready.some((video) => video.year === year));
    const kindId = kinds.find((kind) => kind.id === search.kind)?.id;
    const year = years.find((value) => String(value) === search.year);
    const matching = ready.filter(
      (video) =>
        matches(q, video.title, ...video.spex.map((spex) => spex.title)) &&
        (!kindId || video.kind.id === kindId) &&
        (!year || video.year === year)
    );
    const { page, pageSize, pages } = pageOfList(matching, search);

    return (
      <Page variant="content">
        <PageHeader
          title={t("title")}
          description={t("description")}
        />
        {ready.length > 0 && (
          <FilterBar
            label={tm("filterVideos")}
            values={{ q, kind: kindId, year: year ? String(year) : undefined, size: search.size }}
          >
            <FilterSearch
              name="q"
              label={tm("searchVideos")}
            />
            <FilterSelect
              name="kind"
              label={tm("kind")}
              allLabel={tm("allKinds")}
              options={kinds.map((kind) => ({ value: kind.id, label: kindName(kind, locale) }))}
            />
            <FilterSelect
              name="year"
              label={tm("year")}
              allLabel={tm("allYears")}
              options={years.map((value) => ({ value: String(value), label: String(value) }))}
            />
            <FilterReset
              names={FILTERS}
              label={tm("resetFilters")}
            />
          </FilterBar>
        )}
        <BulkPublish
          filtered={Boolean(q || kindId || year)}
          page={page}
          pageSize={pageSize}
          pages={pages}
          videos={matching.map((video) => ({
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
