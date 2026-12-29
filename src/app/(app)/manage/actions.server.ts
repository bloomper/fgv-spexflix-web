"use server";

import { revalidatePath } from "next/cache";
import {
  chaptersSet,
  creditsSet,
  collectionCreate,
  collectionDelete,
  collectionRestore,
  collectionsMerge,
  collectionSplit,
  collectionTrash,
  collectionUpdate,
  getSpexifyTracks,
  searchSpex,
  spexareSearch,
  subtitleRemove,
  videoCreate,
  videoDelete,
  videoPosterFrame,
  videoPublish,
  videosPublish,
  videoReprocess,
  videoRestore,
  videoSetFile,
  videoTrash,
  videoUpdate,
} from "@/lib/video/video.server";
import { trashEmpty } from "@/lib/admin/admin.server";
import { type ActionResult, toActionResult } from "@/lib/graphql.server";
import type { ChapterInput, CollectionInput, CreditInput, VideoInput } from "@/gql/graphql";
import { withPolicyAction } from "@/utils/route.server";
import { Policies } from "@/utils/policy.server";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UPLOAD = /^[0-9a-f-]{36}$/;

function requireId(id: string) {
  if (!ID.test(id)) {
    throw new Error("Invalid id");
  }
}

function changed(videoId?: string) {
  revalidatePath("/manage/videos");
  revalidatePath("/manage/trash");
  revalidatePath("/manage/queue");
  revalidatePath("/manage/publish");
  revalidatePath("/videos");
  if (videoId) {
    revalidatePath(`/manage/videos/${videoId}`);
    revalidatePath(`/videos/${videoId}`);
  }
}

const editor = <T>(work: () => Promise<T>) =>
  withPolicyAction(Policies.editor.requireEditor, () => toActionResult(work));
const admin = <T>(work: () => Promise<T>) => withPolicyAction(Policies.admin.requireAdmin, () => toActionResult(work));

export async function searchSpexAction(q: string) {
  return editor(async () => searchSpex(q.slice(0, 100)));
}

/** Published spexare in Spexregister matching what is typed, for crediting them. */
export async function searchSpexareAction(q: string) {
  return editor(async () => (q.trim().length < 2 ? [] : spexareSearch(q.trim().slice(0, 100))));
}

export async function spexifyTracksAction(videoId: string) {
  requireId(videoId);
  return editor(async () => getSpexifyTracks(videoId));
}

export async function createVideoAction(input: VideoInput): Promise<ActionResult<string | undefined>> {
  return editor(async () => {
    const created = await videoCreate(input);

    changed();
    return created?.id;
  });
}

export async function updateVideoAction(id: string, input: VideoInput): Promise<ActionResult<null>> {
  requireId(id);
  return editor(async () => {
    await videoUpdate(id, input);
    changed(id);
    return null;
  });
}

export async function setFileAction(id: string, uploadId: string): Promise<ActionResult<null>> {
  requireId(id);
  if (!UPLOAD.test(uploadId)) {
    throw new Error("Invalid upload");
  }
  return editor(async () => {
    await videoSetFile(id, uploadId);
    changed(id);
    return null;
  });
}

export async function publishVideoAction(id: string, published: boolean): Promise<ActionResult<null>> {
  requireId(id);
  return editor(async () => {
    await videoPublish(id, published);
    changed(id);
    return null;
  });
}

/** The most videos one call publishes by id, as on the server. */
const MAX_BULK = 1000;

/**
 * Publishes the videos given, or with null every unpublished one, each as publishVideoAction does; the server leaves
 * out those not READY or in the trash. How many were published.
 */
export async function publishVideosAction(ids: string[] | null): Promise<ActionResult<number>> {
  if (ids !== null && (ids.length > MAX_BULK || !ids.every((id) => ID.test(id)))) {
    throw new Error("Invalid ids");
  }
  return editor(async () => {
    const count = await videosPublish(ids);

    changed();
    collectionsChanged();
    revalidatePath("/");
    return count;
  });
}

export async function trashVideoAction(id: string, trashed: boolean): Promise<ActionResult<null>> {
  requireId(id);
  return editor(async () => {
    await (trashed ? videoTrash(id) : videoRestore(id));
    changed(id);
    return null;
  });
}

export async function deleteVideoAction(id: string): Promise<ActionResult<null>> {
  requireId(id);
  return admin(async () => {
    await videoDelete(id);
    changed();
    return null;
  });
}

export async function emptyTrashAction(): Promise<ActionResult<null>> {
  return admin(async () => {
    await trashEmpty();
    changed();
    collectionsChanged();
    return null;
  });
}

export async function posterFrameAction(id: string, seconds: number): Promise<ActionResult<null>> {
  requireId(id);
  return editor(async () => {
    await videoPosterFrame(id, Math.max(0, seconds));
    changed(id);
    return null;
  });
}

export async function reprocessAction(id: string): Promise<ActionResult<null>> {
  requireId(id);
  return admin(async () => {
    await videoReprocess(id);
    changed(id);
    return null;
  });
}

export async function setCreditsAction(id: string, credits: CreditInput[]): Promise<ActionResult<null>> {
  requireId(id);
  return editor(async () => {
    await creditsSet(
      id,
      credits.map((credit) =>
        credit.spexareId
          ? { spexareId: credit.spexareId, role: credit.role?.trim() || null }
          : { name: credit.name?.trim() || null, role: credit.role?.trim() || null }
      )
    );
    changed(id);
    revalidatePath("/credits", "layout");
    return null;
  });
}

export async function setChaptersAction(id: string, chapters: ChapterInput[]): Promise<ActionResult<null>> {
  requireId(id);
  return editor(async () => {
    await chaptersSet(id, chapters);
    changed(id);
    return null;
  });
}

export async function removeSubtitleAction(id: string, language: string): Promise<ActionResult<null>> {
  requireId(id);
  return editor(async () => {
    await subtitleRemove(id, language);
    changed(id);
    return null;
  });
}

function collectionsChanged(id?: string) {
  revalidatePath("/collections");
  revalidatePath("/manage/collections");
  revalidatePath("/manage/trash");
  if (id) {
    revalidatePath(`/collections/${id}`);
    revalidatePath(`/manage/collections/${id}`);
  }
}

function checkCollection(input: CollectionInput) {
  if (!input.videoIds.every((id) => ID.test(String(id)))) {
    throw new Error("Invalid id");
  }
}

export async function createCollectionAction(input: CollectionInput): Promise<ActionResult<string | undefined>> {
  checkCollection(input);
  return editor(async () => {
    const created = await collectionCreate(input);

    collectionsChanged();
    return created?.id;
  });
}

export async function updateCollectionAction(id: string, input: CollectionInput): Promise<ActionResult<null>> {
  requireId(id);
  checkCollection(input);
  return editor(async () => {
    await collectionUpdate(id, input);
    collectionsChanged(id);
    return null;
  });
}

export type MergeResult = { added: number; trashed: number };

/** Merges the other collections into this one: their videos are appended, and they go to the trash. */
export async function mergeCollectionsAction(targetId: string, sourceIds: string[]): Promise<ActionResult<MergeResult | undefined>> {
  requireId(targetId);
  sourceIds.forEach(requireId);
  return editor(async () => {
    const result = await collectionsMerge(targetId, sourceIds);

    collectionsChanged(targetId);
    sourceIds.forEach(collectionsChanged);
    return result?.collectionsMerge;
  });
}

/** Moves the videos into a new collection; returns its id. */
export async function splitCollectionAction(
  collectionId: string,
  videoIds: string[],
  title: string
): Promise<ActionResult<string | undefined>> {
  requireId(collectionId);
  videoIds.forEach(requireId);
  return editor(async () => {
    const result = await collectionSplit(collectionId, videoIds, title.slice(0, 255));

    collectionsChanged(collectionId);
    collectionsChanged(result?.collectionSplit.id);
    return result?.collectionSplit.id;
  });
}

/** Moves a collection to the trash, or restores it. The home page has a row per collection. */
export async function trashCollectionAction(id: string, trashed: boolean): Promise<ActionResult<null>> {
  requireId(id);
  return editor(async () => {
    await (trashed ? collectionTrash(id) : collectionRestore(id));
    collectionsChanged(id);
    revalidatePath("/");
    return null;
  });
}

/** Deletes a collection in the trash for good; its videos stay. */
export async function deleteCollectionAction(id: string): Promise<ActionResult<null>> {
  requireId(id);
  return admin(async () => {
    await collectionDelete(id);
    collectionsChanged(id);
    return null;
  });
}
