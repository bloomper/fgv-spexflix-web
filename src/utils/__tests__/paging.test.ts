import { describe, expect, it } from "vitest";
import { matches, pageOfList, searchOf } from "@/utils/paging";

describe("a list that is paged here", () => {
  it("shows the page asked for, or the last there is", () => {
    const items = Array.from({ length: 23 }, (_, i) => i);

    expect(pageOfList(items, { page: "2", size: "10" })).toMatchObject({
      page: 2,
      pages: 3,
      shown: items.slice(10, 20),
    });
    expect(pageOfList(items, { page: "9", size: "10" })).toMatchObject({ page: 3, shown: [20, 21, 22] });
    expect(pageOfList([], {})).toMatchObject({ page: 1, pages: 1, shown: [] });
  });

  it("finds every word of the search in any of the texts", () => {
    expect(matches("NOBEL 1975", "Nobel", null, "Premiären 1975")).toBe(true);
    expect(matches("nobel 1976", "Nobel 1975")).toBe(false);
    expect(matches(undefined, "Nobel")).toBe(true);
    expect(searchOf("   ")).toBeUndefined();
  });
});
