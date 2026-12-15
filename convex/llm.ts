import { action } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { ITEM_LABELING_MODEL, itemLabelingInput } from "./model/itemLabeling";

type ItemMetadataProposal = {
  title: string;
  description: string;
  tags: string[];
  identifiers: string[];
};

type LabelResult =
  | { status: "skipped" | "labeled"; model?: string | null }
  | { status: "failed"; message: string; model?: string | null };

type ChatMessageContent =
  | string
  | Array<
      | {
          type: "text";
          text: string;
        }
      | {
          type: "image_url";
          image_url: { url: string };
        }
    >;

type OpenRouterMessage = {
  role: "system" | "user";
  content: ChatMessageContent;
};

type OpenRouterRequestBody = {
  model: string;
  messages: OpenRouterMessage[];
  response_format: {
    type: "json_schema";
    json_schema: {
      name: "item_metadata_proposal";
      strict: true;
      schema: {
        type: "object";
        properties: {
          title: {
            type: "string";
            description: string;
          };
          description: {
            type: "string";
            description: string;
          };
          tags: {
            type: "array";
            description: string;
            items: { type: "string" };
          };
          identifiers: {
            type: "array";
            description: string;
            items: { type: "string" };
          };
        };
        required: readonly ["title", "description", "tags", "identifiers"];
        additionalProperties: false;
      };
    };
  };
  provider: {
    require_parameters: true;
  };
  temperature: number;
  max_tokens: number;
  stream: false;
};

type OpenRouterChoice = {
  finish_reason?: string | null;
  message?: {
    content?:
      | string
      | Array<{
          type?: string;
          text?: string;
        }>;
  };
};

type OpenRouterResponseBody = {
  model?: string;
  choices?: OpenRouterChoice[];
};

const stringArray = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];

const JSON_SCHEMA_INSTRUCTIONS = `Return exactly one JSON object and no Markdown fences or prose.
The JSON object must use this shape:
{
  "title": "string",
  "description": "string",
  "tags": ["string"],
  "identifiers": ["string"]
}
Use empty strings or empty arrays when a field is unknown.`;

const ITEM_METADATA_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "A concise, human-readable title for the item.",
    },
    description: {
      type: "string",
      description: "A factual one or two sentence description of the visible item.",
    },
    tags: {
      type: "array",
      description: "Short lowercase tags useful for searching and grouping the item.",
      items: { type: "string" },
    },
    identifiers: {
      type: "array",
      description: "Visible model numbers, serial numbers, SKUs, brand codes, or other identifiers.",
      items: { type: "string" },
    },
  },
  required: ["title", "description", "tags", "identifiers"],
  additionalProperties: false,
} as const;

const METADATA_REQUEST_TOKEN_BUDGETS = [2000, 4000] as const;

const parseJsonObject = (content: string) => {
  const trimmed = content.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const json = fenced ? fenced[1] : trimmed;
  return JSON.parse(json) as Record<string, unknown>;
};

const normalizeProposal = (value: Record<string, unknown>): ItemMetadataProposal => ({
  title: typeof value.title === "string" ? value.title : "",
  description: typeof value.description === "string" ? value.description : "",
  tags: stringArray(value.tags ?? value.keywords),
  identifiers: stringArray(value.identifiers),
});

export const parseItemMetadataProposal = (content: string): ItemMetadataProposal =>
  normalizeProposal(parseJsonObject(content));

export const buildOpenRouterMetadataRequest = (
  prompt: string,
  photoUrls: string[],
  maxTokens: number = METADATA_REQUEST_TOKEN_BUDGETS[0],
): OpenRouterRequestBody => ({
  model: ITEM_LABELING_MODEL,
  messages: [
    {
      role: "system",
      content: JSON_SCHEMA_INSTRUCTIONS,
    },
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `${prompt}\n\n${JSON_SCHEMA_INSTRUCTIONS}`,
        },
        ...photoUrls.map((url) => ({
          type: "image_url" as const,
          image_url: { url },
        })),
      ],
    },
  ],
  response_format: {
    type: "json_schema",
    json_schema: {
      name: "item_metadata_proposal",
      strict: true,
      schema: ITEM_METADATA_JSON_SCHEMA,
    },
  },
  provider: {
    require_parameters: true,
  },
  temperature: 0.2,
  max_tokens: maxTokens,
  stream: false,
});

const getOpenRouterMessageContent = (choice: OpenRouterChoice | undefined) => {
  const content = choice?.message?.content;

  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    const text = content
      .map((part) => (part.type === "text" || part.type === undefined ? part.text : undefined))
      .filter((part): part is string => typeof part === "string")
      .join("");
    return text || null;
  }

  return null;
};

export const requestItemMetadataProposal = async ({
  apiKey,
  prompt,
  photoUrls,
  fetchImpl = fetch,
}: {
  apiKey: string;
  prompt: string;
  photoUrls: string[];
  fetchImpl?: typeof fetch;
}): Promise<ItemMetadataProposal & { model: string | null }> => {
  let lastContent: string | null = null;
  let lastParseError: unknown = null;
  let lastFinishReason: string | null = null;

  for (const maxTokens of METADATA_REQUEST_TOKEN_BUDGETS) {
    const response = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://stuff-manager.app",
        "X-Title": "Stuff Manager",
      },
      body: JSON.stringify(buildOpenRouterMetadataRequest(prompt, photoUrls, maxTokens)),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenRouter API error: ${response.status} ${errorText}`);
    }

    const data = (await response.json()) as OpenRouterResponseBody;
    const choice = data.choices?.[0];
    const content = getOpenRouterMessageContent(choice);
    lastContent = content;
    lastFinishReason = choice?.finish_reason ?? null;

    if (!content) {
      throw new Error("No response from LLM");
    }

    try {
      return {
        ...parseItemMetadataProposal(content),
        model: data.model?.trim() || null,
      };
    } catch (parseError) {
      lastParseError = parseError;
    }
  }

  const finishReason = lastFinishReason ? ` (finish_reason: ${lastFinishReason})` : "";
  throw new Error(`Failed to parse LLM response${finishReason}: ${lastContent ?? ""}`, {
    cause: lastParseError,
  });
};

function proposeMetadata(input: { prompt: string; photoUrls: string[] }) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY environment variable not set");
  }
  return requestItemMetadataProposal({ apiKey, ...input });
}

export const proposeItemMetadata = action({
  args: {
    prompt: v.string(),
    photoUrls: v.array(v.string()),
  },
  handler: async (_ctx, args) => await proposeMetadata(args),
});

export const labelUntitledItem = action({
  args: { id: v.id("items"), boxId: v.optional(v.id("boxes")) },
  handler: async (ctx, args): Promise<LabelResult> => {
    const item = await ctx.runQuery(internal.items.getUntitledForLabeling, args);
    if (item === null) return { status: "skipped" };

    const input = itemLabelingInput(item);
    if (
      input.photoUrls.length === 0 &&
      ![item.description, ...item.keywords, ...item.identifiers].some((value) => value.trim())
    ) {
      return { status: "failed", message: "Add a photo or item details before retrying." };
    }

    const proposal = await proposeMetadata(input);
    const title = proposal.title.trim();
    if (!title) {
      return { status: "failed", message: "AI returned an empty title.", model: proposal.model };
    }

    const saved = await ctx.runMutation(internal.items.saveTitleIfUntitled, { ...args, title });
    return { status: saved ? "labeled" : "skipped", model: proposal.model };
  },
});

export const generateMetadata = action({
  args: {
    photoUrls: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const proposal: ItemMetadataProposal = await ctx.runAction(
      // Kept for existing callers; new item AI uses proposeItemMetadata.
      api.llm.proposeItemMetadata,
      {
        photoUrls: args.photoUrls,
        prompt: `Analyze the provided images and generate metadata for this item. Return ONLY valid JSON:
{
  "title": "string",
  "description": "string",
  "tags": ["string"],
  "identifiers": ["string"]
}`,
      },
    );

    return {
      title: proposal.title,
      description: proposal.description,
      keywords: proposal.tags,
    };
  },
});
