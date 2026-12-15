import { describe, expect, it, vi } from "vitest";
import {
  buildOpenRouterMetadataRequest,
  parseItemMetadataProposal,
  requestItemMetadataProposal,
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

describe("requestItemMetadataProposal", () => {
  it("retries truncated JSON responses with a larger token budget", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "google/first-attempt",
            choices: [
              {
                finish_reason: "length",
                message: {
                  content: `{
  "title": "IKEA TRADFRI Wireless Dimmer",
  "description": "A smart wireless dimmer switch`,
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "google/model-that-served-the-retry",
            choices: [
              {
                finish_reason: "stop",
                message: {
                  content: JSON.stringify({
                    title: "IKEA TRADFRI Wireless Dimmer",
                    description: "A smart wireless dimmer switch.",
                    tags: ["ikea", "tradfri", "smart home"],
                    identifiers: ["704.085.95"],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    await expect(
      requestItemMetadataProposal({
        apiKey: "test-key",
        prompt: "Describe this item",
        photoUrls: ["https://example.com/photo.jpg"],
        fetchImpl,
      }),
    ).resolves.toEqual({
      title: "IKEA TRADFRI Wireless Dimmer",
      description: "A smart wireless dimmer switch.",
      tags: ["ikea", "tradfri", "smart home"],
      identifiers: ["704.085.95"],
      model: "google/model-that-served-the-retry",
    });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const firstRequest = JSON.parse(fetchImpl.mock.calls[0][1]?.body as string);
    const secondRequest = JSON.parse(fetchImpl.mock.calls[1][1]?.body as string);
    expect(secondRequest.max_tokens).toBeGreaterThan(firstRequest.max_tokens);
  });

  it("surfaces the final finish reason when all JSON parse attempts fail", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: "length",
              message: { content: '{"title": "Incomplete' },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    await expect(
      requestItemMetadataProposal({
        apiKey: "test-key",
        prompt: "Describe this item",
        photoUrls: [],
        fetchImpl,
      }),
    ).rejects.toThrow("finish_reason: length");

    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
