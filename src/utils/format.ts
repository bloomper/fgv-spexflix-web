export { formatInstant } from "@bloomper/fgv-web-ui/shell/format";

export type KindName = { nameSv: string; nameEn: string };

/**
 * A video kind's name in the given language: English for "en", otherwise Swedish.
 */
export function kindName(kind: KindName, locale: string): string {
  return locale === "en" ? kind.nameEn : kind.nameSv;
}
