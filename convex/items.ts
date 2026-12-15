import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { paginationOptsValidator } from "convex/server";
import { withItemPhotoUrls } from "./model/photos";

// The home page shows only the most recent items; search finds the rest.
export const RECENT_ITEMS_LIMIT = 100;

// Query: Get the most recently created active (non-archived) items
export const listRecent = query({
  args: {},
  handler: async (ctx) => {
    const items = await ctx.db
      .query("items")
      .withIndex("by_archived", (q) => q.eq("archivedAt", null))
      .order("desc")
      .take(RECENT_ITEMS_LIMIT + 1);

    return {
      items: await Promise.all(
        items
          .slice(0, RECENT_ITEMS_LIMIT)
          .map((item) => withItemPhotoUrls(ctx, item)),
      ),
      hasMore: items.length > RECENT_ITEMS_LIMIT,
    };
  },
});

// Query: Get active items that still need a title
export const listWithoutTitle = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("items")
      .withIndex("by_archived_and_title", (q) =>
        q.eq("archivedAt", null).eq("title", ""),
      )
      .order("desc")
      .paginate(args.paginationOpts);

    return {
      ...result,
      page: await Promise.all(result.page.map((item) => withItemPhotoUrls(ctx, item))),
    };
  },
});

// Query: Get a single item by ID
export const get = query({
  args: { id: v.id("items") },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    return item === null ? null : await withItemPhotoUrls(ctx, item);
  },
});

const untitledItemArgs = { id: v.id("items"), boxId: v.optional(v.id("boxes")) };

function isUntitledInScope(
  item: Doc<"items"> | null,
  boxId?: Id<"boxes">,
): item is Doc<"items"> {
  return item !== null && item.archivedAt === null && item.title === ""
    && (boxId === undefined || item.boxId === boxId);
}

export const getUntitledForLabeling = internalQuery({
  args: untitledItemArgs,
  handler: async (ctx, { id, boxId }) => {
    const item = await ctx.db.get(id);
    return isUntitledInScope(item, boxId) ? await withItemPhotoUrls(ctx, item) : null;
  },
});

export const saveTitleIfUntitled = internalMutation({
  args: { ...untitledItemArgs, title: v.string() },
  handler: async (ctx, { id, boxId, title }) => {
    const item = await ctx.db.get(id);
    if (!isUntitledInScope(item, boxId)) return false;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) throw new Error("Item title is required");
    await ctx.db.patch(id, { title: trimmedTitle });
    return true;
  },
});

// Query: Get an item by identifier (barcode/QR)
export const getByIdentifier = query({
  args: { identifier: v.string() },
  handler: async (ctx, args) => {
    const items = await ctx.db
      .query("items")
      .collect();

    const item = items.find((item) => item.identifiers.includes(args.identifier));
    return item === undefined ? null : await withItemPhotoUrls(ctx, item);
  },
});

// Mutation: Create a new item
export const create = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    keywords: v.array(v.string()),
    photoStorageIds: v.array(v.string()),
    boxId: v.id("boxes"),
    identifiers: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const title = args.title.trim();
    if (!title && args.photoStorageIds.length === 0) {
      throw new Error("Item requires a name or at least one photo");
    }
    
    const heroPhotoStorageId = args.photoStorageIds.length > 0 
      ? args.photoStorageIds[0] 
      : null;
    
    return await ctx.db.insert("items", {
      title,
      description: args.description,
      keywords: args.keywords,
      heroPhotoStorageId,
      photoStorageIds: args.photoStorageIds,
      boxId: args.boxId,
      identifiers: args.identifiers,
      archivedAt: null,
    });
  },
});

// Mutation: Update an item
export const update = mutation({
  args: {
    id: v.id("items"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    keywords: v.optional(v.array(v.string())),
    heroPhotoStorageId: v.optional(v.union(v.string(), v.null())),
    photoStorageIds: v.optional(v.array(v.string())),
    boxId: v.optional(v.id("boxes")),
    identifiers: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    await ctx.db.patch(id, updates);
  },
});

// Mutation: Add a keyword to an item
export const addKeyword = mutation({
  args: {
    id: v.id("items"),
    keyword: v.string(),
  },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) throw new Error("Item not found");
    
    if (!item.keywords.includes(args.keyword)) {
      await ctx.db.patch(args.id, {
        keywords: [...item.keywords, args.keyword],
      });
    }
  },
});

// Mutation: Remove a keyword from an item
export const removeKeyword = mutation({
  args: {
    id: v.id("items"),
    keyword: v.string(),
  },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) throw new Error("Item not found");
    
    await ctx.db.patch(args.id, {
      keywords: item.keywords.filter((k) => k !== args.keyword),
    });
  },
});

// Mutation: Add an identifier to an item
export const addIdentifier = mutation({
  args: {
    id: v.id("items"),
    identifier: v.string(),
  },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) throw new Error("Item not found");
    
    if (!item.identifiers.includes(args.identifier)) {
      await ctx.db.patch(args.id, {
        identifiers: [...item.identifiers, args.identifier],
      });
    }
  },
});

// Mutation: Soft delete (archive) an item
export const archive = mutation({
  args: { id: v.id("items") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      archivedAt: Date.now(),
    });
  },
});

// Mutation: Restore an archived item
export const restore = mutation({
  args: { id: v.id("items") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      archivedAt: null,
    });
  },
});

// Mutation: Move item to a different box
export const moveToBox = mutation({
  args: {
    id: v.id("items"),
    boxId: v.id("boxes"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      boxId: args.boxId,
    });
  },
});
