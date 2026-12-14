import { v } from "convex/values";
import { query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { withBoxPhotoUrl, withItemPhotoUrls } from "./model/photos";

export const SEARCH_BOX_LIMIT = 20;
export const SEARCH_ITEM_LIMIT = 100;

// Query: Search boxes and items together.
// A box whose name matches is returned itself, and every active item inside it
// counts as a match too, so searching for a box finds everything it holds.
// Items whose own title matches come first, followed by the matching boxes'
// contents; each item appears at most once.
export const everything = query({
  args: { query: v.string() },
  handler: async (ctx, args) => {
    const text = args.query.trim();
    if (!text) {
      return { boxes: [], items: [] };
    }

    const boxes = await ctx.db
      .query("boxes")
      .withSearchIndex("search_boxes", (q) => q.search("name", text))
      .take(SEARCH_BOX_LIMIT);

    const titleMatches = await ctx.db
      .query("items")
      .withSearchIndex("search_items", (q) =>
        q.search("title", text).eq("archivedAt", null),
      )
      .take(SEARCH_ITEM_LIMIT);

    const items = new Map<Id<"items">, Doc<"items">>(
      titleMatches.map((item) => [item._id, item]),
    );

    for (const box of boxes) {
      if (items.size >= SEARCH_ITEM_LIMIT) {
        break;
      }

      const contents = await ctx.db
        .query("items")
        .withIndex("by_box_and_archived", (q) =>
          q.eq("boxId", box._id).eq("archivedAt", null),
        )
        .take(SEARCH_ITEM_LIMIT);

      for (const item of contents) {
        if (items.size >= SEARCH_ITEM_LIMIT) {
          break;
        }
        items.set(item._id, item);
      }
    }

    return {
      boxes: await Promise.all(boxes.map((box) => withBoxPhotoUrl(ctx, box))),
      items: await Promise.all(
        [...items.values()].map((item) => withItemPhotoUrls(ctx, item)),
      ),
    };
  },
});
