<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read
the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next`
package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at
`node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted
change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Spexflix Web — project notes

Next.js 16 App Router + React 19 frontend for Spexflix, FGV's video service. It is backed by `fgv-spexflix-server`'s
GraphQL API and its plain HTTP endpoints for posters, subtitle and poster uploads and tus uploads; video itself comes
from the media server (nginx, `spexflix-media`) through signed addresses. Stack and setup: `README.md`. Product spec:
`fgv-spexflix-spec`. The scaffolding comes from `fgv-spexify-web` (and through it `fgv-revival-web`); keep them alike.

## Commands

- `npm run dev` (port 3003) / `build` / `start`
- `npm run lint`, `npm run typecheck` (covers `src/**` only)
- `npm run test` (Vitest), `npm run test:e2e` (Playwright on ports 3103/4103, `e2e/mock-backend.mjs` stands in for the server and Keycloak)
- `npm run gql-codegen` — regenerate `src/gql/` from a sibling `fgv-spexflix-server` checkout. Commit the result.

**Don't run `npm run format`**: `.prettierrc` uses 2 spaces and the code base 4.

## Conventions

- `"use client"` ⇔ `*.client.ts(x)`; `import "server-only"` and `"use server"` ⇔ `*.server.ts`. Exceptions:
  `src/auth.ts` and Next.js reserved file names.
- Cache Components is on. `(app)/layout.tsx` keeps `export const instant = false`. The root layout's metadata stays
  static.
- Cache Components keeps visited pages alive, so a client component that copies a server prop into state (an
  optimistic toggle or rating) uses `useServerState` (`@bloomper/fgv-web-ui/hooks/use-server-state`), never `useState(prop)`,
  which would show the old value when the page is shown again. Don't revalidate the video page being watched for such
  a change: each render signs a new playback address and the player starts over.
- Locale is a cookie (`sv` default); messages in `messages/{sv,en}.json`. The theme is dark by default.
- Auth: Better Auth + Keycloak, stateless. `getSessionContext()` in `src/utils/auth.server.ts` is the single entry
  point; roles come from `resource_access["fgv-spexflix"].roles`: `USER` (access), `EDITOR`, `ADMIN`. Gate pages with
  `withPolicyPage(Policies.<area>.require…)`. The server enforces every rule anyway.
- No `NEXT_PUBLIC_*` variables: read config on the server at request time and pass it as props.
- **The Content Security Policy is set in `src/proxy.ts`**, not `next.config.ts`, because it names the media hostname
  (`MEDIA_ORIGIN`), which differs per environment while `next.config.ts` headers are fixed at build time.

## Shared FGV UI

The theme, the shadcn components and the application shell come from `@bloomper/fgv-web-ui` (repo
`bloomper/fgv-web-ui`, published to GitHub Packages), shared by all eight FGV web applications:

- `@bloomper/fgv-web-ui/ui/<name>` for every shadcn component (`button`, `sidebar`, `dialog`, …). Don't add a local
  copy with `shadcn add`: the shell and the application must share one `SidebarProvider`, and a change that belongs in
  every application goes into the package.
- `shell/*`: `SiteHeader` (wrapped in `src/components/site-header.client.tsx` with Spexflix's own controls),
  `AppSwitcher`, `resolveApplications`, `SidebarBrand`, `NavMain`, `NavSecondary`, the toggles, `DataEmpty`, the
  status pages and the logos.
- **Pages** are a `Page` (`variant="content"` for articles and records, the default for lists and forms) with a
  `PageHeader` first (`title`, `description`, `actions`, `eyebrow`, `badges`), both from `shell/page-header`; a page's
  `loading.tsx` uses the same `Page`.
- **Confirmations** always ask in an alert dialog: `ConfirmButton` (`shell/confirm-button`), or
  `useDialogs().confirm` / `prompt` / `choose` (`shell/dialogs`, `DialogsProvider` in the `(app)` layout) inside a
  handler. Never `window.confirm` or `window.prompt`.
- `src/app/globals.css` imports `tailwindcss` and the package's `styles.css`, then only what is Spexflix's own. The brand
  colour on the page background (links, labels, active icons) is `text-link`; `primary` is for fills.
- The favicons in `src/app/` (`icon.svg`, `favicon.ico`, `apple-icon.png`) are Spexflix's switcher icon on the brand
  blue, generated in the package (`scripts/app-icons.mjs`).
- The shell's texts live in the package under `FgvUi`; `withFgvMessages` adds them wherever messages are loaded
  (`src/i18n/request.ts`, `src/app/layout.tsx`, `changeLocale` in `src/app/provider.client.tsx`), and
  `FgvShellProvider` there hands the shell `changeLocale` and Umami's `track`.
- What every application does alike is the package's too, never a local copy: `AppProvider` (wrapped in
  `src/app/provider.client.tsx`), `NavUser`, `LogoutButton`, the About, Support and error pages, `FormValidation`,
  `DatePicker`, `FileInput`, `SubmitButton`, `PeriodFilter`, `ChangeLog` (bound to this application's log in
  `src/components/audit/change-log.tsx`), `RunJobButton`, and in `server/` Umami, Gravatar and the login-error
  route. The package's README lists them. Roles, sessions and the GraphQL client are the application's own.
- Installing needs a token, even locally: `.npmrc` reads `NODE_AUTH_TOKEN` (a token with `read:packages`). CI uses
  `GITHUB_TOKEN`, and the image build gets it as the `npm_token` build secret.
- Vitest inlines the package (`server.deps.inline`) so the mocks in the setup file reach it.

## How Spexflix works in the web

- **Playing**: `VideoPlayer` (`src/components/video/video-player.client.tsx`) gets the signed master playlist from
  `playback(videoId)` and plays it natively in Safari, through hls.js elsewhere. It has controls of its own, in the
  page's language (the browser's follow the browser's language): play, ±10 s, volume (remembered in `localStorage`
  `spexflix.player`), a timeline with the chapters and the thumbnail sprites from the WebVTT index (`parseThumbnails`),
  subtitles (`<track>`, `crossOrigin="anonymous"`), a settings menu (speed, quality, shortcuts), AirPlay,
  picture-in-picture and full screen of the player's own box (so the controls stay; iPhone falls back to the video's
  own full screen). The controls hide after 3 s of playing without movement. Menus in the player portal into its box
  (`DropdownMenuContent container`) so they work in full screen. The timeline's hover box is kept inside the player, and
  the page grid uses `minmax(0,1fr)`, so the page never scrolls sideways. `endAt` stops a clip where its chapter ends
  and reports it as ended. Progress is saved every 15 seconds and
  on pause (`saveProgressAction`), and a page opened with `?t=` (seconds or m:ss) starts there, with `?autoplay=1` at
  once. With hls.js the viewer can pick a quality level (`-1` hands the choice back to hls.js); Safari shows an AirPlay
  button when a receiver is near. Keyboard shortcuts (`src/components/video/shortcuts.client.tsx`) work anywhere on the
  page except where the focused element uses the key; `?` lists them. A chapters menu in the controls lists the chapters
  like episodes, and `VideoPlayer`'s children (what plays next, the countdown) are drawn inside the player's box so they
  stay in full screen.
- **Chromecast** (`useCast` in `src/components/video/cast.client.ts`): where the browser is Chrome-like and
  `settings.castingEnabled` (an admin setting) is on, the player loads Google's Cast sender
  (`https://www.gstatic.com`, allowed in `src/utils/csp.ts`) and shows a cast button while a receiver is near. The
  Default Media Receiver plays the same signed master playlist with the subtitles as text tracks and the default
  `poster.jpg` beside it; the page is then its remote (timeline, chapters, play/pause, ±10 s, subtitles), progress is
  saved from the receiver's position, and when casting stops the browser goes on from there. The keyboard shortcuts
  control only the browser's video. With `?autoplay=1` and a receiver still connected, the next video plays there too.
  The media host must answer the receiver's CORS requests (`fgv-spexflix-deploy`'s `media/default.conf.template`).
- **What plays next** is `Video.next` (the next in a collection, else of the same spex): when a video ends, `Watch`
  counts down ten seconds and opens it with `?autoplay=1`, unless the viewer turned that off (`localStorage`
  `spexflix.autoplay`). The chapter list beside the player marks the chapter that plays.
- **Watched**: `setWatchedAction` marks a video watched (`videoMarkWatched`) or forgets the position (`progressClear`,
  which also takes it off "continue watching", where each card has a button for it). `/recent` (_Senast sett_) lists
  what the user has watched, some of it or to the end, or marked as watched, most recent first (`recentlyWatched`, with
  `lastWatchedAt`); it is Spexify's _Senast spelat_.
- **Collections** (`/collections`, edited under `/manage/collections`) are videos in an order of their own; listeners
  see only listed videos. EDITOR creates and changes them, merges and splits them, and moves them to
  the trash; ADMIN deletes one there for good. Collections merged into another go to the trash too. One in the trash is
  shown nowhere else (`trashedCollections`).
- **Only for participants** (`Video.participantsOnly`, the check box in `VideoForm`, only for a video about a spex): the
  server shows such a video only to members active in one of its spex (it asks Spexregister) and to editors, and
  leaves it out of every list for anyone else; the video page shows a _Bara för medverkande i spexet_ badge. Don't call
  it _Medverkande_: that is the credits. In the mock backend nobody was active in any spex.
- **Credits** (Medverkande): editors list who takes part with what each does or plays (`CreditsEditor` on the edit
  page, `creditsSet`). Typing a name searches Spexregister (`searchSpexareAction`); a picked spexare is stored by id and
  always shown by Spexregister's name, nicknames set off by `CreditName`; a name left as typed is someone outside FGV.
  A spexare Spexregister does not name reaches editors only, as _Okänd spexare_, and saving keeps them. The video page
  lists the credits, `/credits` everyone, and `creditHref` leads to `/credits/spexare/[id]` or `/credits/[name]`. A
  spexare's page links to them in Spexregister for users the switcher offers Spexregister (`spexregisterSpexareUrl`).
  In the mock backend Spexregister has two spexare, Bertil ”Basen” Basson and Cecilia Ceder.
- **Signed playback addresses** run out (the video's length plus four hours from when the page was rendered), and Next
  keeps visited pages alive. `Watch` therefore renews them with `playbackAction` when a page whose addresses are about
  to run out is looked at again, and `VideoPlayer` renews once (`onRenew`) when loading fails, before showing the
  error. Never revalidate the video page for this: it would restart the player.
- **Random video**: the start page's button (top right) opens a listed video at random (`randomVideoAction`), ones not
  watched to the end twice as likely.
- **Posters** come from `/api/poster/[id]` (uploaded, a frame, or the spex poster; 404 and `PosterImage`'s
  placeholder). Never `next/image`.
- **Uploads** use tus through `/api/uploads/[[...path]]`; `videoSetFile` queues the upload for the worker. The editor
  page refreshes every 3 seconds while a job is queued or running. Posters and subtitles (WebVTT or SubRip) are
  multipart forms through `/api/poster-upload/[id]` and `/api/subtitle-upload/[id]`.
- **Chapters** are edited as rows (start in m:ss, title, optional Spexify track from `spexifyTracks`) and saved
  together with `chaptersSet`. Viewers with Spexify access (`me.spexifyUser`) get _Listen in Spexify_ links.
- **Ratings** are each user's own, 1–5 (`videoRate`, 0 removes); every video card and the video page show everyone's
  average as stars (`AverageRating` in `src/components/rating.client.tsx`, shared with Spexify), and the start page
  what the user rated highest (`highestRated`). Show ratings as stars, never as text.
- **Likes** (a heart, "Gilla"/"Gillad", `videoLike`; `/liked` "Gillat") are separate from **Se senare** (the watch
  list, `/watchlist`), which is for watching later. Likes are never revalidated on the video page being watched.
- **Top list** (`/top`, Topplistan): `topVideos(by)` by `RATED` (weighted average), `LIKED` or `WATCHED`
  (`watchCount`), per category and decade, chosen with underlined tabs (`LinkTabs`, `src/components/link-tabs.tsx`,
  the same file as Spexify's); the cards are numbered and say the number they are ranked by. The playlist menus list
  five playlists, most recently changed first, and offer the rest through `useDialogs().choose`. `/videos` takes `category`, `kind`, `decade` or `year`, `liked=1`, `unwatched=1` and `sort`
  (`SortSelect`).
- **Playlists** (`/playlists`) are each user's own lists of whole videos and clips (a chapter, added with
  `AddToPlaylistMenu` beside each chapter, or the whole video from the button below the player). Others' public ones
  are played, not changed. A playlist plays through the video page with `?playlist=<id>&item=<itemId>`: the page finds
  the item, starts a clip at its chapter and stops it at `endSeconds`, shows the playlist beside the player, and the
  next item (not `Video.next`) follows after the countdown. Clips do not mark the video as watched.
- **The start page** looks like a streaming service's: a hero (`Hero`) with `featuredVideo` (an admin's pick in
  `/admin/settings`, else the newest show), then the greeting with the welcome text, then rows of cards that scroll
  sideways (`VideoRow`, `RowScroller`): continue watching, _Se senare_ (the watch list), recently published, _this
  day_ (`thisDayVideos`: videos of spex that premiered on today's date), the top list, one row per video kind (from
  `videoKinds`, never hardcoded: `groupByKind` in `src/utils/rows.ts`), liked, one per decade, one per collection, and
  what the user rated highest. A row with nothing in it is not shown.
- **Cards** (`VideoCard`) are 16:9 stills that grow on hover, keyboard focus or a long press (phones) and then show
  the year, kind, length, rating, progress and buttons to play (`?autoplay=1`), save in _Se senare_ and _more info_,
  which opens the main spex's title page. `VideoGrid` stays for the list pages (videos, search, top list, liked).
- **Title pages**: `/spex/[id]` (a family: the original and its revivals; `/spex` lists them all) and
  `/collections/[id]` show a `Backdrop`, _Play_ (`TitlePlay`: goes on with what was started, else the first not
  watched) and the videos as episodes (`EpisodeList`), a spex's by kind and then per revival (`spexSections`).
- **The header** sees through at the top and turns opaque when the page scrolls; its search shows the first videos as
  the viewer types (`searchPreviewAction`).
- **Spex**: a video is about a list of spex, the main one first (poster, category, default title and year), or none,
  which the editor marks explicitly (`SpexPicker` in `src/components/spex/`, the same as Spexify's). Each spex has a
  `familyId`, its original's id for a revival; `/videos?spex=<familyId>` lists an original with its revivals, and
  `spexSearch` returns revivals right after their original, which the picker indents. Chapters can link to the tracks
  of every spex of the video and of their originals' revivals.
- **Video kinds** are configured by admins (`/admin/kinds`) and come from `videoKinds`; show them with
  `kindName(kind, locale)`. The first kind is the default for new videos.
- **Dialogs**: never `window.confirm`, `window.prompt` or `window.alert`. Ask with `useDialogs()` (`confirm` and
  `prompt`, from `DialogsProvider` in `@bloomper/fgv-web-ui/shell/dialogs`, which the `(app)` layout mounts). The e2e
  fixture `noNativeDialogs` fails any test that opens a native dialog; answer the app's own with
  `answerDialog`, which finds both the alert dialog of a confirmation and the plain one of a prompt.
- **The change log** (`ChangeLog` in `src/components/audit/change-log.tsx`) filters by kind, event, person (ADMIN),
  period and text through the address, links each change to its record, and `RecordHistory` shows a record's latest
  changes on its edit page. Record kinds and their pages are in `src/app/(app)/manage/audit/links.ts`.
- **Editors** work under `/manage` (videos, collections, the processing queue, the trash, the change log), **admins**
  under
  `/admin` (storage, who has used Spexflix and when, video kinds, maintenance, settings). Only `READY` videos can be published.
- **Publishing many at once** (`/manage/publish`, _Publicera_): after an import every video arrives unpublished.
  `BulkPublish` (`src/components/video/bulk-publish.client.tsx`) lists the unpublished `READY` videos with checkboxes,
  _Publish selected (n)_ and _Publish all (n)_, asks first, and `publishVideosAction` (`videosPublish`) publishes each
  as the editor page's switch would; it says how many unpublished videos are not processed yet. Collections have no
  published state of their own (they show once they hold a listed video), so they are not listed.

## Look

The look is FGV's, the same as Spexregister's and Nyuppsättning's: `Logo`, `LogoText` and `LogoHome` from
`@bloomper/fgv-web-ui/shell/`, and the colours in `@bloomper/fgv-web-ui/styles.css`. Don't give the application a logo or colours of its own; its
favicons (`src/app/icon.svg`, `favicon.ico`, `apple-icon.png`) are its switcher icon on the brand blue, from the package.

## Consent and visitor statistics

The cookie banner is c15t (`@bloomper/fgv-web-ui/shell/consent-manager`) in offline mode with only the `necessary`
category, as in `fgv-revival-web`: the application sets only strictly necessary cookies, and Umami sets none.

Umami, self-hosted in `fgv-infra-deploy`, is reached server-side at `UMAMI_URL`. Browsers never talk to it:
`src/app/stats/` serves the tracker as `/stats/script.js` and forwards `/stats/api/send` with the browser's IP and
user agent. `@bloomper/fgv-web-ui/server/umami` renders nothing unless `UMAMI_URL` and `UMAMI_WEBSITE_ID` are both set, and
drops query strings.

Custom events go through `track()` (`@bloomper/fgv-web-ui/shell/track`; import it as `trackEvent` where `track` is a variable), a
no-op when the tracker isn't loaded. Event data is enum values, counts and booleans only — never names, emails, ids or
typed text. Events: `video-create` (`defaultKind`), `video-rate` (`rating`), `video-upload` (`replaced`),
`video-publish` (`published`), `videos-publish` (`count`, `all`), `video-play` (once per page),
`watch-list` (`listed`), `video-like` (`liked`), `playlist-create`, `playlist-add` (`clip`, `created`), `video-next`
(`automatic`, `playlist`), `video-random`, `video-watched` (`watched`), `continue-forget`, `collection-create`
(`videos`), `language-change` and `theme-change`.

## Application switcher

The title in the header (`AppSwitcher` from `@bloomper/fgv-web-ui/shell/app-switcher`) opens a menu of the FGV
applications, in the same order in every application: Medlemskap, Spexipedia, Spexregister, Nyuppsättning, Spexflix,
Spexify, Spexgram and Spexarkiv. `getApplications()` (`src/utils/applications.server.ts`) lists the current one and
each other one whose `USER` role is in the access token and whose address is set (`SPEXREGISTER_WEB_URL`,
`REVIVAL_WEB_URL`, `SPEXFLIX_WEB_URL`, `SPEXIFY_WEB_URL`, `SPEXGRAM_WEB_URL`, `SPEXIPEDIA_WEB_URL`,
`ARCHIVE_WEB_URL`). The role is there because fgv-keycloak maps every web
client to the other web clients' `USER` role; a realm imported before that needs fgv-infra-deploy's
`bin/configure-keycloak.sh`. With no other application to offer, the title is plain text. The list, the
component and their tests live in the package; each application only passes its own id in `applications.server.ts`.

## Testing

- E2E specs per area (listening/watching, editing, uploads, trash and change log, admin, errors, language). The mock
  backend keeps state per test (reset automatically) and implements tus; the `mock` fixture switches it:
  `spexregister(up)`, `spexify(up)`, `failNext(operation, classification)`, `process(failure?)` (the worker finishes or
  fails the queued jobs), `progress(videoId, seconds)` and `state()`.
  `state()` lets a spec check what the web sent.
- Call `hydrated(page, selector)` before `setInputFiles`: a file chosen before React hydrates the input is lost.
- Unit tests in `__tests__/` beside the code. E2E specs in `e2e/`, one per area, with personas `admin`, `editor`,
  `viewer` and `noaccess` in the mock backend. All test data is fictitious.
- Use `{exact: true}` for names that are part of others ("Se senare" in "Sparad i Se senare", "Gilla" in "Gillad",
  "Namn" in "Användarnamn").
- The mock media server answers without CORS headers, so videos never play in e2e and the player shows its error box,
  which covers the controls: test the controls' menus in the unit tests.
