// @vitest-environment edge-runtime
import { describe, expect, it } from "vitest";
import { getStorageUrl, withBoxPhotoUrl, withItemPhotoUrls } from "../../../convex/model/photos";
import { createTestBackend } from "../testBackend";

describe("photo url helpers", () => {
  it("resolves stored files to urls and missing photos to null", async () => {
    const t = createTestBackend();

    await t.run(async (ctx) => {
      const storageId = await ctx.storage.store(new Blob(["photo"]));
      const boxId = await ctx.db.insert("boxes", {
        name: "Garage",
        description: "",
        photoStorageId: storageId,
        identifier: "BOX-1",
      });
      const itemId = await ctx.db.insert("items", {
        title: "Hammer",
        description: "",
        keywords: [],
        heroPhotoStorageId: null,
        photoStorageIds: [storageId],
        boxId,
        identifiers: [],
        archivedAt: null,
      });

      expect(await getStorageUrl(ctx, null)).toBeNull();

      const box = await withBoxPhotoUrl(ctx, (await ctx.db.get(boxId))!);
      expect(box.photoUrl).toEqual(expect.any(String));

      const item = await withItemPhotoUrls(ctx, (await ctx.db.get(itemId))!);
      expect(item.heroPhotoUrl).toBeNull();
      expect(item.photoUrls).toEqual([{ storageId, url: expect.any(String) }]);
    });
  });
});
