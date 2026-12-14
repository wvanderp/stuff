// @vitest-environment edge-runtime
import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import { SEARCH_ITEM_LIMIT } from "../../convex/search";
import { createTestBackend, type TestBackend } from "./testBackend";

async function createBox(t: TestBackend, name: string) {
  return await t.mutation(api.boxes.create, {
    name,
    description: "",
    photoStorageId: null,
  });
}

async function createItem(t: TestBackend, title: string, boxId: Awaited<ReturnType<typeof createBox>>) {
  return await t.mutation(api.items.create, {
    title,
    description: "",
    keywords: [],
    photoStorageIds: [],
    boxId,
    identifiers: [],
  });
}

describe("search.everything", () => {
  it("returns nothing for a blank query", async () => {
    const t = createTestBackend();
    const boxId = await createBox(t, "Garage");
    await createItem(t, "Hammer", boxId);

    expect(await t.query(api.search.everything, { query: "   " })).toEqual({
      boxes: [],
      items: [],
    });
  });

  it("finds items by title", async () => {
    const t = createTestBackend();
    const boxId = await createBox(t, "Garage");
    await createItem(t, "Hammer", boxId);
    await createItem(t, "Screwdriver", boxId);

    const result = await t.query(api.search.everything, { query: "hammer" });

    expect(result.boxes).toEqual([]);
    expect(result.items.map((item) => item.title)).toEqual(["Hammer"]);
  });

  it("returns a matching box together with everything inside it", async () => {
    const t = createTestBackend();
    const christmas = await createBox(t, "Christmas decorations");
    const garage = await createBox(t, "Garage");
    await createItem(t, "Lights", christmas);
    await createItem(t, "Baubles", christmas);
    await createItem(t, "Hammer", garage);

    const result = await t.query(api.search.everything, { query: "christmas" });

    expect(result.boxes.map((box) => box.name)).toEqual(["Christmas decorations"]);
    expect(result.boxes[0]).toMatchObject({ photoUrl: null });
    expect(result.items.map((item) => item.title).sort()).toEqual(["Baubles", "Lights"]);
  });

  it("lists items matching both title and box only once, title matches first", async () => {
    const t = createTestBackend();
    const boxId = await createBox(t, "Cables");
    await createItem(t, "Spare cables", boxId);
    await createItem(t, "Charger", boxId);

    const result = await t.query(api.search.everything, { query: "cables" });

    expect(result.items.map((item) => item.title)).toEqual(["Spare cables", "Charger"]);
  });

  it("leaves archived items out, also from matching boxes", async () => {
    const t = createTestBackend();
    const boxId = await createBox(t, "Garage");
    const archivedId = await createItem(t, "Old garage key", boxId);
    await createItem(t, "Hammer", boxId);
    await t.mutation(api.items.archive, { id: archivedId });

    const result = await t.query(api.search.everything, { query: "garage" });

    expect(result.items.map((item) => item.title)).toEqual(["Hammer"]);
  });

  it("caps the number of returned items", async () => {
    const t = createTestBackend();
    const boxId = await createBox(t, "Attic");
    await t.run(async (ctx) => {
      for (let index = 0; index < SEARCH_ITEM_LIMIT + 5; index++) {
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

    const result = await t.query(api.search.everything, { query: "attic" });

    expect(result.boxes).toHaveLength(1);
    expect(result.items).toHaveLength(SEARCH_ITEM_LIMIT);
  });
});
