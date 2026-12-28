import Form from "next/form";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { SubmitButton } from "@bloomper/fgv-web-ui/shell/submit-button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@bloomper/fgv-web-ui/ui/empty";
import { Input } from "@bloomper/fgv-web-ui/ui/input";
import { VideoGrid } from "@/components/video/video-grid";
import { search } from "@/lib/video/video.server";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return withPolicyPage(Policies.app.requireAccess, async () => {
    const t = await getTranslations("Search");
    const q = ((await searchParams).q ?? "").slice(0, 200);
    const ready = q.trim().length >= 2;
    const tooShort = q.trim().length === 1;
    const videos = ready ? await search(q) : null;

    return (
      <Page variant="content">
        <PageHeader title={ready ? t("resultsFor", { q }) : t("title")} />
        <Form
          action="/search"
          role="search"
          className="flex max-w-xl gap-2"
        >
          <Input
            key={q}
            name="q"
            type="search"
            defaultValue={q}
            maxLength={200}
            placeholder={t("placeholder")}
            aria-label={t("query")}
            aria-invalid={tooShort || undefined}
            aria-describedby={tooShort ? "search-q-error" : undefined}
          />
          <SubmitButton>{t("title")}</SubmitButton>
        </Form>
        {tooShort && (
          <p
            id="search-q-error"
            className="text-destructive -mt-4 text-sm"
          >
            {t("tooShort")}
          </p>
        )}
        {!q.trim() && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Search />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("hint")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link
                href="/videos"
                className="text-link hover:text-link/80 text-sm"
              >
                {t("browse")}
              </Link>
            </EmptyContent>
          </Empty>
        )}
        {videos?.length === 0 && (
          <DataEmpty
            title={t("none")}
            description={null}
          />
        )}
        {videos && videos.length > 0 && <VideoGrid videos={videos} />}
      </Page>
    );
  });
}
