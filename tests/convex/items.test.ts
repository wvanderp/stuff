// @vitest-environment edge-runtime
import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import { RECENT_ITEMS_LIMIT } from "../../convex/items";
import { createTestBackend } from "./testBackend";

describe("items.listRecent", () => {
  it("returns active items newest first", async () => {
    const t = createTestBackend();
    const boxId = await t.mutation(api.boxes.create, {
      name: "Garage",
      description: "",
      photoStorageId: null,
    });
    for (const title of ["First", "Second", "Third"]) {
      await t.mutation(api.items.create, {
        title,
        description: "",
        keywords: [],
        photoStorageIds: [],
        boxId,
        identifiers: [],
      });
    }
    const { items: [newest] } = await t.query(api.items.listRecent, {});
    await t.mutation(api.items.archive, { id: newest._id });

    const result = await t.query(api.items.listRecent, {});

    expect(result.items.map((item) => item.title)).toEqual(["Second", "First"]);
    expect(result.items[0]).toMatchObject({ heroPhotoUrl: null, photoUrls: [] });
    expect(result.hasMore).toBe(false);
  });

  it("limits the list and reports that more items exist", async () => {
    const t = createTestBackend();
    await t.run(async (ctx) => {
      const boxId = await ctx.db.insert("boxes", {
        name: "Attic",
        description: "",
        photoStorageId: null,
        identifier: "BOX-1",
      });
      for (let index = 0; index <= RECENT_ITEMS_LIMIT; index++) {
        await ctx.db.insert("items", {
          title: `Thing ${index}`,
          description: "",
          keywords: [],
          heroPhotoStorageId: null,
          photoStorageIds: [],
          boxId,
          identifiers: [],
          archivedAt: null,
        });
      }
    });

    const result = await t.query(api.items.listRecent, {});

    expect(result.items).toHaveLength(RECENT_ITEMS_LIMIT);
    expect(result.items[0].title).toBe(`Thing ${RECENT_ITEMS_LIMIT}`);
    expect(result.hasMore).toBe(true);
  });
});
