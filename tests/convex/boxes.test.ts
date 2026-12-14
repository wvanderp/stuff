// @vitest-environment edge-runtime
import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import { createTestBackend } from "./testBackend";

describe("boxes.list", () => {
  it("returns all boxes sorted by name with their identifiers", async () => {
    const t = createTestBackend();
    for (const name of ["Garage", "Attic", "Basement"]) {
      await t.mutation(api.boxes.create, {
        name,
        description: "",
        photoStorageId: null,
        identifier: `ID-${name}`,
      });
    }

    const boxes = await t.query(api.boxes.list, {});

    expect(boxes.map((box) => [box.name, box.identifier])).toEqual([
      ["Attic", "ID-Attic"],
      ["Basement", "ID-Basement"],
      ["Garage", "ID-Garage"],
    ]);
  });
});

describe("boxes.getItems", () => {
  it("returns only the active items of the box", async () => {
    const t = createTestBackend();
    const garage = await t.mutation(api.boxes.create, { name: "Garage", description: "", photoStorageId: null });
    const attic = await t.mutation(api.boxes.create, { name: "Attic", description: "", photoStorageId: null });
    const base = { description: "", keywords: [], photoStorageIds: [], identifiers: [] };
    await t.mutation(api.items.create, { ...base, title: "Hammer", boxId: garage });
    const archived = await t.mutation(api.items.create, { ...base, title: "Broken saw", boxId: garage });
    await t.mutation(api.items.create, { ...base, title: "Lamp", boxId: attic });
    await t.mutation(api.items.archive, { id: archived });

    const items = await t.query(api.boxes.getItems, { boxId: garage });

    expect(items.map((item) => item.title)).toEqual(["Hammer"]);
  });
});

describe("boxes.remove", () => {
  it("refuses to delete a box that still holds active items", async () => {
    const t = createTestBackend();
    const boxId = await t.mutation(api.boxes.create, { name: "Garage", description: "", photoStorageId: null });
    const itemId = await t.mutation(api.items.create, {
      title: "Hammer",
      description: "",
      keywords: [],
      photoStorageIds: [],
      boxId,
      identifiers: [],
    });

    await expect(t.mutation(api.boxes.remove, { id: boxId })).rejects.toThrow(
      "Cannot delete a box that contains items",
    );

    await t.mutation(api.items.archive, { id: itemId });
    await t.mutation(api.boxes.remove, { id: boxId });

    expect(await t.query(api.boxes.get, { id: boxId })).toBeNull();
  });
});
