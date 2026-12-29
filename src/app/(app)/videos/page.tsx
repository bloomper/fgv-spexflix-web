import { Suspense } from "react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { VideoGrid } from "@/components/video/video-grid";
import { SortSelect } from "@/components/sort-select.client";
import { getVideos } from "@/lib/video/video.server";
import type { VideoSort } from "@/gql/graphql";
import { decadesOf, parseDecade } from "@/utils/decades";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { kindName } from "@/utils/format";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";
import { FilterBar, FilterReset, FilterSelect, FilterToggle } from "@bloomper/fgv-web-ui/shell/url-filters";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SORTS: VideoSort[] = ["YEAR_DESC", "YEAR_ASC", "TITLE", "PUBLISHED", "RATING", "LIKES", "WATCHED"];

type Params = {
  category?: string;
  year?: string;
  decade?: string;
  kind?: string;
  spex?: string;
  sort?: string;
  liked?: string;
  unwatched?: string;
};

export default async function VideosPage({ searchParams }: { searchParams: Promise<Params> }) {
  return withPolicyPage(Policies.app.requireAccess, async () => {
    const t = await getTranslations("Videos");
    const locale = await getLocale();
    const { category, year, decade, kind, spex, sort, liked, unwatched } = await searchParams;
    const categoryId = category && ID.test(category) ? category : null;
    const yearNumber = year && /^\d{4}$/.test(year) ? Number(year) : null;
    const decadeNumber = yearNumber ? null : parseDecade(decade);
    const kindValue = kind && ID.test(kind) ? kind : null;
    const spexId = spex && ID.test(spex) ? spex : null;
    const sortBy = SORTS.find((candidate) => candidate === sort) ?? "YEAR_DESC";
    const onlyLiked = liked === "1";
    const onlyUnwatched = unwatched === "1";
    const data = await getVideos({
      categoryId,
      year: yearNumber,
      kindId: kindValue,
      spexId,
      sort: sortBy,
      liked: onlyLiked || null,
      unwatched: onlyUnwatched || null,
      fromYear: decadeNumber ? decadeNumber : null,
      toYear: decadeNumber ? decadeNumber + 9 : null,
    });
    // The spex as the videos have it: the original when the filter is one, else the revival itself.
    const linked = data?.videos.flatMap((video) => video.spex);
    const spexTitle = spexId
      ? (linked?.find((item) => item.id === spexId)?.title ?? linked?.find((item) => item.familyId === spexId)?.title)
      : null;
    const filter = {
      category: categoryId ?? undefined,
      kind: kindValue ?? undefined,
      decade: decadeNumber ? String(decadeNumber) : undefined,
      year: yearNumber ? String(yearNumber) : undefined,
      liked: onlyLiked ? "1" : undefined,
      unwatched: onlyUnwatched ? "1" : undefined,
      spex: spexId ?? undefined,
      sort: sortBy === "YEAR_DESC" ? undefined : sortBy,
    };
    const withoutSpex = new URLSearchParams(
      Object.entries(filter).flatMap(([key, value]) => (value && key !== "spex" ? [[key, value]] : []))
    );
    const years = data?.years ?? [];

    return (
      <Page variant="content">
        <PageHeader
          title={t("title")}
          actions={
            <Suspense>
              <SortSelect
                label={t("sortLabel")}
                value={sortBy}
                options={SORTS.map((value) => ({ value, label: t(`sort.${value}`) }))}
              />
            </Suspense>
          }
        />
        {spexId && (
          <p className="flex flex-wrap items-baseline gap-x-3 text-sm">
            <span>{t("spexFilter", { title: spexTitle ?? "?" })}</span>
            <Link
              href={withoutSpex.size ? `/videos?${withoutSpex}` : "/videos"}
              className="text-link hover:text-link/80"
            >
              {t("clearSpex")}
            </Link>
          </p>
        )}
        <FilterBar
          label={t("filters")}
          values={filter}
        >
          <FilterSelect
            name="category"
            label={t("categories")}
            allLabel={t("allCategories")}
            options={data?.categories.map((item) => ({ value: item.id, label: item.name })) ?? []}
          />
          <FilterSelect
            name="kind"
            label={t("kinds")}
            allLabel={t("allKinds")}
            options={data?.videoKinds.map((item) => ({ value: item.id, label: kindName(item, locale) })) ?? []}
          />
          <FilterSelect
            name="decade"
            label={t("decades")}
            allLabel={t("allDecades")}
            options={decadesOf(years).map((item) => ({ value: String(item), label: t("decade", { decade: item }) }))}
            clears={["year"]}
          />
          <FilterSelect
            name="year"
            label={t("years")}
            allLabel={t("allYears")}
            options={years.map((item) => ({ value: String(item), label: String(item) }))}
            clears={["decade"]}
          />
          <FilterToggle
            name="liked"
            label={t("onlyLiked")}
          />
          <FilterToggle
            name="unwatched"
            label={t("onlyUnwatched")}
          />
          <FilterReset
            names={["category", "kind", "decade", "year", "liked", "unwatched", "spex"]}
            label={t("resetFilters")}
          />
        </FilterBar>
        {data && data.videos.length > 0 ? (
          <VideoGrid videos={data.videos} />
        ) : (
          <DataEmpty
            title={t("none")}
            description={null}
          />
        )}
      </Page>
    );
  });
}
