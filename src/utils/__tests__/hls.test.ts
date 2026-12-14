import { afterEach, describe, expect, it, vi } from "vitest";
import { playsHlsNatively } from "@/utils/hls";

const element = (answer: CanPlayTypeResult) => {
  const video = document.createElement("video");

  vi.spyOn(video, "canPlayType").mockReturnValue(answer);
  return video;
};

describe("playsHlsNatively", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("plays natively in Safari", () => {
    vi.stubGlobal("WebKitPlaybackTargetAvailabilityEvent", class {});
    expect(playsHlsNatively(element("maybe"))).toBe(true);
  });

  it("leaves Chrome to hls.js, although Chrome says it can play HLS", () => {
    expect(playsHlsNatively(element("maybe"))).toBe(false);
  });

  it("leaves a browser that cannot play HLS to hls.js", () => {
    vi.stubGlobal("WebKitPlaybackTargetAvailabilityEvent", class {});
    expect(playsHlsNatively(element(""))).toBe(false);
    vi.unstubAllGlobals();
    expect(playsHlsNatively(element(""))).toBe(false);
  });
});
