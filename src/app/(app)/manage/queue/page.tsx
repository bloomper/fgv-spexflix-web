import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Badge } from "@bloomper/fgv-web-ui/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@bloomper/fgv-web-ui/ui/table";
import { getQueue } from "@/lib/admin/admin.server";
import { formatInstant } from "@/utils/format";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";
import { ServerPagination } from "@bloomper/fgv-web-ui/shell/server-pagination";
import { FilterBar, FilterReset, FilterSearch, FilterSelect } from "@bloomper/fgv-web-ui/shell/url-filters";
import { matches, pageOfList, searchOf } from "@/utils/paging";

const STATUSES = ["QUEUED", "RUNNING", "DONE", "FAILED"] as const;
const FILTERS = ["q", "status"];

type Search = { q?: string; status?: string; page?: string; size?: string };

/** What is being processed, waits or is done, for editors: narrowed by video and status, and paged. */
export default async function QueuePage({ searchParams }: { searchParams: Promise<Search> }) {
  return withPolicyPage(Policies.editor.requireEditor, async () => {
    const t = await getTranslations("Queue");
    const tm = await getTranslations("Manage");
    const search = await searchParams;
    const q = searchOf(search.q);
    const status = STATUSES.find((candidate) => candidate === search.status);
    const jobs = (await getQueue()).filter((job) => matches(q, job.videoTitle) && (!status || job.status === status));
    const { shown, page, pageSize, pages } = pageOfList(jobs, search);

    return (
      <Page variant="content">
        <PageHeader
          title={t("title")}
          description={t("text")}
        />
        <FilterBar
          label={t("filter")}
          values={{ q, status, size: search.size }}
        >
          <FilterSearch
            name="q"
            label={tm("searchVideos")}
          />
          <FilterSelect
            name="status"
            label={t("status")}
            allLabel={tm("allStatuses")}
            options={STATUSES.map((value) => ({ value, label: t(`statuses.${value}`) }))}
          />
          <FilterReset
            names={FILTERS}
            label={tm("resetFilters")}
          />
        </FilterBar>
        {shown.length === 0 ? (
          <DataEmpty
            title={q || status ? tm("noMatchingVideos") : t("none")}
            description={null}
          />
        ) : (
          <div>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("video")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                    <TableHead>{t("progress")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("queuedAt")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("finishedAt")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>
                        <Link
                          href={`/manage/videos/${job.videoId}`}
                          className="hover:text-link font-medium"
                        >
                          {job.videoTitle}
                        </Link>
                        {job.error && <div className="text-destructive text-xs">{job.error}</div>}
                      </TableCell>
                      <TableCell>
                        <Badge variant={job.status === "FAILED" ? "destructive" : "secondary"}>
                          {t(`statuses.${job.status}`)}
                        </Badge>
                      </TableCell>
                      <TableCell className="tabular-nums">{job.progress} %</TableCell>
                      <TableCell className="hidden whitespace-nowrap tabular-nums md:table-cell">
                        {formatInstant(job.createdAt)}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap tabular-nums md:table-cell">
                        {formatInstant(job.finishedAt)}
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
