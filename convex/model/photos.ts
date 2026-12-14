import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

export async function getStorageUrl(ctx: QueryCtx, storageId: string | null) {
  if (storageId === null) {
    return null;
  }

  return await ctx.storage.getUrl(storageId as Id<"_storage">);
}

export async function withBoxPhotoUrl(ctx: QueryCtx, box: Doc<"boxes">) {
  return {
    ...box,
    photoUrl: await getStorageUrl(ctx, box.photoStorageId),
  };
}

export async function withItemPhotoUrls(ctx: QueryCtx, item: Doc<"items">) {
  const photoUrls = await Promise.all(
    item.photoStorageIds.map(async (storageId) => ({
      storageId,
      url: await getStorageUrl(ctx, storageId),
    })),
  );

  return {
    ...item,
    heroPhotoUrl: await getStorageUrl(ctx, item.heroPhotoStorageId),
    photoUrls,
  };
}
