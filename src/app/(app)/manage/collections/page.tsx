import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { Button } from "@bloomper/fgv-web-ui/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@bloomper/fgv-web-ui/ui/table";
import { getCollections } from "@/lib/video/video.server";
import { formatInstant } from "@/utils/format";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";
import { ServerPagination } from "@bloomper/fgv-web-ui/shell/server-pagination";
import { FilterBar, FilterReset, FilterSearch } from "@bloomper/fgv-web-ui/shell/url-filters";
import { matches, pageOfList, searchOf } from "@/utils/paging";

type Search = { q?: string; page?: string; size?: string };

/** The collections for editors, searched by title and by the videos in them, and paged. */
export default async function ManageCollectionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return withPolicyPage(Policies.editor.requireEditor, async () => {
    const t = await getTranslations("Collections");
    const tm = await getTranslations("Manage");
    const search = await searchParams;
    const q = searchOf(search.q);
    const collections = (await getCollections()).filter((collection) =>
      matches(q, collection.title, ...collection.videos.map((video) => video.title))
    );
    const { shown, page, pageSize, pages } = pageOfList(collections, search);

    return (
      <Page variant="content">
        <PageHeader
          title={t("manageTitle")}
          actions={
            <Button
              nativeButton={false}
              render={<Link href="/manage/collections/new" />}
            >
              <Plus />
              {t("new")}
            </Button>
          }
        />
        <p className="text-muted-foreground max-w-prose text-sm">{t("manageText")}</p>
        <FilterBar
          label={t("filter")}
          values={{ q, size: search.size }}
        >
          <FilterSearch
            name="q"
            label={t("search")}
          />
          <FilterReset
            names={["q"]}
            label={tm("resetFilters")}
          />
        </FilterBar>
        {shown.length === 0 ? (
          <DataEmpty
            title={q ? t("noneMatching") : t("none")}
            description={null}
          />
        ) : (
          <div>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("titleLabel")}</TableHead>
                    <TableHead>{t("videosLabel")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("changed")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((collection) => (
                    <TableRow key={collection.id}>
                      <TableCell className="whitespace-normal">
                        <Link
                          href={`/manage/collections/${collection.id}`}
                          className="hover:text-link font-medium"
                        >
                          {collection.title}
                        </Link>
                      </TableCell>
                      <TableCell className="tabular-nums">{collection.videos.length}</TableCell>
                      <TableCell className="hidden tabular-nums sm:table-cell">
                        {formatInstant(collection.lastModifiedAt ?? collection.createdAt)?.slice(0, 10)}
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
