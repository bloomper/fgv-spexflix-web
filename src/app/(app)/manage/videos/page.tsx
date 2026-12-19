import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { Button } from "@bloomper/fgv-web-ui/ui/button";
import { Badge } from "@bloomper/fgv-web-ui/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@bloomper/fgv-web-ui/ui/table";
import { getVideos } from "@/lib/video/video.server";
import { kindName } from "@/utils/format";
import { formatDuration } from "@/utils/duration";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";
import { ServerPagination } from "@bloomper/fgv-web-ui/shell/server-pagination";
import { FilterBar, FilterReset, FilterSearch, FilterSelect } from "@bloomper/fgv-web-ui/shell/url-filters";
import { matches, pageOfList, searchOf } from "@/utils/paging";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ["published", "unpublished", "notReady"] as const;
const FILTERS = ["q", "category", "kind", "year", "status"];

type Search = {
  q?: string;
  category?: string;
  kind?: string;
  year?: string;
  status?: string;
  page?: string;
  size?: string;
};

/**
 * Every video, published or not, for editors: narrowed by text, spex category, kind, year and status, in the address
 * like the other applications' lists, and paged.
 */
export default async function ManageVideosPage({ searchParams }: { searchParams: Promise<Search> }) {
  return withPolicyPage(Policies.editor.requireEditor, async () => {
    const t = await getTranslations("Manage");
    const tv = await getTranslations("Video");
    const locale = await getLocale();
    const search = await searchParams;
    const q = searchOf(search.q);
    const categoryId = search.category && ID.test(search.category) ? search.category : undefined;
    const kindId = search.kind && ID.test(search.kind) ? search.kind : undefined;
    const year = /^\d{4}$/.test(search.year ?? "") ? Number(search.year) : undefined;
    const status = STATUSES.find((candidate) => candidate === search.status);
    const data = await getVideos({ includeUnpublished: true, categoryId, kindId, year });
    const videos = (data?.videos ?? []).filter(
      (video) =>
        matches(q, video.title, ...video.spex.map((spex) => spex.title)) &&
        (!status || (status === "notReady" ? video.status !== "READY" : video.published === (status === "published")))
    );
    const { shown, page, pageSize, pages } = pageOfList(videos, search);
    const filtered = Boolean(q || categoryId || kindId || year || status);

    return (
      <Page variant="content">
        <PageHeader
          title={t("videos")}
          description={t("videoCount", { count: videos.length })}
          actions={
            <Button
              nativeButton={false}
              render={<Link href="/manage/videos/new" />}
            >
              <Plus />
              {t("newVideo")}
            </Button>
          }
        />
        <FilterBar
          label={t("filterVideos")}
          values={{
            q,
            category: categoryId,
            kind: kindId,
            year: year ? String(year) : undefined,
            status,
            size: search.size,
          }}
        >
          <FilterSearch
            name="q"
            label={t("searchVideos")}
          />
          <FilterSelect
            name="category"
            label={t("category")}
            allLabel={t("allCategories")}
            options={data?.categories.map((item) => ({ value: item.id, label: item.name })) ?? []}
          />
          <FilterSelect
            name="kind"
            label={t("kind")}
            allLabel={t("allKinds")}
            options={data?.videoKinds.map((item) => ({ value: item.id, label: kindName(item, locale) })) ?? []}
          />
          <FilterSelect
            name="year"
            label={t("year")}
            allLabel={t("allYears")}
            options={data?.years.map((item) => ({ value: String(item), label: String(item) })) ?? []}
          />
          <FilterSelect
            name="status"
            label={t("status")}
            allLabel={t("allStatuses")}
            options={STATUSES.map((value) => ({ value, label: t(value) }))}
          />
          <FilterReset
            names={FILTERS}
            label={t("resetFilters")}
          />
        </FilterBar>
        {shown.length === 0 ? (
          <DataEmpty
            title={filtered ? t("noMatchingVideos") : t("noVideos")}
            description={null}
          />
        ) : (
          <div>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("title")}</TableHead>
                    <TableHead>{t("year")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("kind")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("length")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((video) => (
                    <TableRow key={video.id}>
                      <TableCell className="whitespace-normal">
                        <Link
                          href={`/manage/videos/${video.id}`}
                          className="hover:text-link font-medium"
                        >
                          {video.title}
                        </Link>
                      </TableCell>
                      <TableCell className="tabular-nums">{video.year}</TableCell>
                      <TableCell className="hidden sm:table-cell">{kindName(video.kind, locale)}</TableCell>
                      <TableCell className="hidden tabular-nums sm:table-cell">
                        {video.durationMs ? formatDuration(video.durationMs / 1000) : ""}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <div className="flex flex-wrap gap-1">
                          {video.status !== "READY" && (
                            <Badge variant={video.status === "FAILED" ? "destructive" : "secondary"}>
                              {tv(`status.${video.status}`)}
                            </Badge>
                          )}
                          {video.published ? (
                            <Badge variant="secondary">{t("published")}</Badge>
                          ) : (
                            <Badge variant="outline">{t("unpublished")}</Badge>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ServerPagination
              page={page}
              pageSize={pageSize}
              pages={pages}
            />
          </div>
        )}
      </Page>
    );
  });
}
