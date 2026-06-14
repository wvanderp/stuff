import { describe, expect, it } from "vitest";
import {
  buildOpenRouterMetadataRequest,
  parseItemMetadataProposal,
} from "../../convex/llm";

describe("parseItemMetadataProposal", () => {
  it("normalizes valid JSON metadata", () => {
    expect(
      parseItemMetadataProposal(
        JSON.stringify({
          title: "IKEA Tradfri E160",
          description: "Smart lighting controller",
          tags: ["lighting", "smart home", 42],
          identifiers: ["E160"],
        }),
      ),
    ).toEqual({
      title: "IKEA Tradfri E160",
      description: "Smart lighting controller",
      tags: ["lighting", "smart home"],
      identifiers: ["E160"],
    });
  });

  it("accepts complete fenced JSON responses", () => {
    expect(
      parseItemMetadataProposal(`\`\`\`json
{
  "title": "Remote",
  "description": "Small remote control",
  "tags": ["electronics"],
  "identifiers": []
}
\`\`\``),
    ).toEqual({
      title: "Remote",
      description: "Small remote control",
      tags: ["electronics"],
      identifiers: [],
    });
  });

  it("throws on truncated JSON instead of returning partial metadata", () => {
    expect(() =>
      parseItemMetadataProposal(`\`\`\`json
{
  "title": "IKEA TRADFRI E160`),
    ).toThrow(SyntaxError);
  });
});

describe("buildOpenRouterMetadataRequest", () => {
  it("requests strict schema-validated JSON metadata with enough room for the response", () => {
    const request = buildOpenRouterMetadataRequest("Describe this item", [
      "https://example.com/photo.jpg",
    ]);

    expect(request.response_format).toMatchObject({
      type: "json_schema",
      json_schema: {
        name: "item_metadata_proposal",
        strict: true,
        schema: {
          required: ["title", "description", "tags", "identifiers"],
          additionalProperties: false,
        },
      },
    });
    expect(request.response_format.json_schema.schema.properties.tags).toMatchObject({
      type: "array",
      items: { type: "string" },
    });
    expect(request.provider).toEqual({ require_parameters: true });
    expect(request.stream).toBe(false);
    expect(request.temperature).toBeLessThanOrEqual(0.2);
    expect(request.max_tokens).toBeGreaterThanOrEqual(1000);
    expect(request.messages[0]).toMatchObject({
      role: "system",
      content: expect.stringContaining("Return exactly one JSON object"),
    });
    expect(request.messages[1]).toMatchObject({
      role: "user",
      content: [
        expect.objectContaining({
          type: "text",
          text: expect.stringContaining("Describe this item"),
        }),
        {
          type: "image_url",
          image_url: { url: "https://example.com/photo.jpg" },
        },
      ],
    });
  });
});
