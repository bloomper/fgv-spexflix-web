import { pageOf, pageSizeOf } from "@bloomper/fgv-web-ui/shell/pagination";

const DEFAULT_PAGE_SIZE = 25;

/** The page of a list the address asks for, of one that is paged here and not in the server. */
export function pageOfList<T>(items: readonly T[], search: { page?: string; size?: string }) {
  const pageSize = pageSizeOf(search.size, DEFAULT_PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(pageOf(search.page), pages);

  return { shown: items.slice((page - 1) * pageSize, page * pageSize), page, pageSize, pages };
}

/** The search text of the address, or undefined for none. */
export const searchOf = (q: string | undefined) => q?.trim().slice(0, 100) || undefined;

/** Whether every word of the search is in one of the texts, whatever the case. */
export function matches(q: string | undefined, ...texts: (string | null | undefined)[]): boolean {
  const text = texts.filter(Boolean).join(" ").toLocaleLowerCase("sv");

  return (q ?? "")
    .toLocaleLowerCase("sv")
    .split(/\s+/)
    .every((word) => text.includes(word));
}
