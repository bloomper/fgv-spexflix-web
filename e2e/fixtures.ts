import { expect, type Page, test as base } from "@playwright/test";
import { MOCK_URL } from "./constants";

type Persona = "admin" | "editor" | "viewer" | "noaccess";

let logins = 0;

/** A documentation address (RFC 5737) per login: 192.0.2.1, 192.0.2.2, … */
function nextClientIp() {
  logins = (logins % 254) + 1;
  return `192.0.2.${logins}`;
}

export const test = base.extend<{
  resetBackend: void;
  noNativeDialogs: void;
  loginAs: (persona: Persona) => Promise<void>;
  mock: Mock;
}>({
  resetBackend: [
    async ({ request }, provide) => {
      await request.post(`${MOCK_URL}/__reset`);
      await provide();
    },
    { auto: true },
  ],
  // The application asks in its own dialogs; a native confirm or prompt fails the test
  noNativeDialogs: [
    async ({ page }, provide) => {
      const native: string[] = [];

      page.on("dialog", (dialog) => {
        native.push(`${dialog.type()}: ${dialog.message()}`);
        void dialog.dismiss();
      });
      await provide();
      expect(native, "native dialogs").toEqual([]);
    },
    { auto: true },
  ],
  loginAs: async ({ page, request }, provide) => {
    await provide(async (persona: Persona) => {
      expect((await request.post(`${MOCK_URL}/__persona`, { data: { persona } })).status(), "persona set").toBe(204);
      // Better Auth limits requests per client IP. Every test comes from the same machine, so without an address
      // of its own each login would count against one shared limit, and a busy run gets "Too many requests"
      await page.setExtraHTTPHeaders({ "x-forwarded-for": nextClientIp() });
      // A second login in one test starts afresh too: c15t also remembers the dismissed notice in local storage
      if (page.url().startsWith("http")) {
        await page.evaluate(() => localStorage.clear());
        // Leave the page first: its own requests would otherwise start logins of their own once the cookies are
        // gone, and theirs replace this login's state cookie ("State mismatch", now and then a failed login)
        await page.goto("about:blank");
      }
      await page.context().clearCookies();
      await page.goto("/api/auth/login");
      await page.waitForURL((url) => !url.pathname.startsWith("/api/auth"));
      await page.getByRole("button", { name: "Jag förstår" }).click();
      await consentStored(page);
    });
  },
  mock: async ({ request }, provide) => {
    await provide({
      spexregister: async (up: boolean) => {
        await request.post(`${MOCK_URL}/__spexregister`, { data: { up } });
      },
      spexify: async (up: boolean) => {
        await request.post(`${MOCK_URL}/__spexify`, { data: { up } });
      },
      thisDay: async (premiered: boolean) => {
        await request.post(`${MOCK_URL}/__thisday`, { data: { premiered } });
      },
      failNext: async (operation: string, classification: string) => {
        await request.post(`${MOCK_URL}/__fail`, { data: { operation, classification } });
      },
      process: async (failure?: string) => {
        await request.post(`${MOCK_URL}/__process`, { data: { failure } });
      },
      progress: async (videoId: string, seconds: number) => {
        await request.post(`${MOCK_URL}/__progress`, { data: { videoId, seconds } });
      },
      state: async () => (await request.get(`${MOCK_URL}/__state`)).json() as Promise<MockState>,
    });
  },
});

type MockState = {
  uploads: number;
  kinds: { id: string; nameSv: string; nameEn: string; position: number }[];
  /** The viewer's ratings by video id. */
  ratings: Record<string, number>;
  progress: Record<string, number>;
  finished: string[];
  collections: {
    id: string;
    title: string;
    description: string | null;
    videoIds: string[];
    trashedAt?: string | null;
  }[];
  videos: {
    id: string;
    title: string;
    status: string;
    published: boolean;
    trashedAt: string | null;
    posterSeconds: number | null;
    chapters: { startSeconds: number; title: string; spexifyTrackId: string | null }[];
    subtitles: { language: string; label: string }[];
    jobStatus: string | null;
  }[];
};

type Mock = {
  /** Spexregister up or down: down makes spex searches fail with SPEXREGISTER_UNAVAILABLE. */
  spexregister: (up: boolean) => Promise<void>;
  /** Spexify up or down: down makes spexifyTracks empty, as the server answers. */
  spexify: (up: boolean) => Promise<void>;
  /** Whether Nobel premiered on today's date, for "Den här dagen"; it did not unless a test says so. */
  thisDay: (premiered: boolean) => Promise<void>;
  /** Makes the next call of a GraphQL operation, e.g. "VideoUpdate", fail with the classification, e.g. "CONFLICT". */
  failNext: (operation: string, classification: string) => Promise<void>;
  /** The worker finishes every queued job, or fails them with the message. */
  process: (failure?: string) => Promise<void>;
  /** Where the persona is in a video. */
  progress: (videoId: string, seconds: number) => Promise<void>;
  /** What the backend holds, for checking what the web sent. */
  state: () => Promise<MockState>;
};

/**
 * c15t stores the dismissed cookie notice after the click, so a page opened right away would show the banner again,
 * over the bottom right corner where sheets have their buttons.
 */
export async function consentStored(page: Page) {
  await expect
    .poll(async () => (await page.context().cookies()).some((cookie) => cookie.name === "c15t-notice"))
    .toBe(true);
}

/**
 * Waits until React has hydrated the element: a file chosen with {@code setInputFiles} before that is lost, since the
 * browser's change event fires before React listens.
 */
export async function hydrated(page: Page, selector: string) {
  await page.waitForFunction((css) => {
    const element = document.querySelector(css);

    return element !== null && Object.keys(element).some((key) => key.startsWith("__reactProps"));
  }, selector);
}

/**
 * Answers the application's own confirm dialog by clicking its button.
 */
export async function answerDialog(page: Page, button: string) {
  // A confirmation is an alert dialog, a prompt or a choice a plain one
  const dialog = page.getByRole("alertdialog").or(page.getByRole("dialog"));

  await dialog.getByRole("button", { name: button, exact: true }).click();
  await expect(dialog).toBeHidden();
}

export { expect } from "@playwright/test";
