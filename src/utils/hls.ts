/**
 * Whether a video element is to play an HLS address itself rather than through hls.js: only in Safari (macOS, iOS,
 * iPadOS), whose own HLS is what HLS is made for and the only way to AirPlay. Chrome says it can play HLS too since it
 * got HLS of its own, but that stalls on Spexflix's renditions (it says it plays, has buffered, and decodes not a
 * frame), so Chrome, like every other browser with Media Source Extensions, goes through hls.js. Where hls.js is not
 * supported either, the element gets the address as a last resort.
 */
export function playsHlsNatively(element: HTMLMediaElement): boolean {
  return (
    typeof window !== "undefined" &&
    "WebKitPlaybackTargetAvailabilityEvent" in window &&
    element.canPlayType("application/vnd.apple.mpegurl") !== ""
  );
}
