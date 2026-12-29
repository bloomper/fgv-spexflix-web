import { formatInstant } from "@bloomper/fgv-web-ui/shell/format";

export { formatInstant };

/** The day of an instant, as yyyy-mm-dd in Swedish time. */
export function formatDate(value: string | Date | null | undefined): string | null {
  return formatInstant(value)?.slice(0, 10) ?? null;
}

export type KindName = { nameSv: string; nameEn: string };

/**
 * A video kind's name in the given language: English for "en", otherwise Swedish.
 */
export function kindName(kind: KindName, locale: string): string {
  return locale === "en" ? kind.nameEn : kind.nameSv;
}
