import { describe, expect, it } from "vitest";
import { canSplit } from "../restructure-collection.client";

describe("canSplit", () => {
  it("needs at least one video to move and at least one to stay", () => {
    expect(canSplit(0, 4)).toBe(false);
    expect(canSplit(1, 4)).toBe(true);
    expect(canSplit(3, 4)).toBe(true);
    expect(canSplit(4, 4)).toBe(false);
  });
});
