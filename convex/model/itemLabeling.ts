export const ITEM_LABELING_MODEL = "google/gemini-3.8-flash"

const formatList = (values: string[]) => values.length === 0 ? 'None' : values.join(', ')

const buildPrompt = ({
  title,
  description,
  tags,
  identifiers,
}: {
  title: string
  description: string
  tags: string[]
  identifiers: string[]
}) => `You are helping catalog a physical inventory item from its photos and current stored values.

Current values:
- title: ${title || '(empty)'}
- description: ${description || '(empty)'}
- tags: ${formatList(tags)}
- identifiers: ${formatList(identifiers)}

Use every provided photo and the current values to propose better metadata. Preserve useful existing values when they are already correct. Only propose identifiers that are visible in the photos or strongly implied by the current values, such as barcodes, serial numbers, model numbers, SKUs, or product codes.

Return ONLY valid JSON in this exact shape:
{
  "title": "short descriptive title",
  "description": "one or two practical sentences",
  "tags": ["searchable", "lowercase", "tags"],
  "identifiers": ["visible-or-existing-code"]
}`

export function itemLabelingInput(item: {
  title: string
  description: string
  keywords: string[]
  identifiers: string[]
  photoUrls: { url: string | null }[]
}) {
  return {
    prompt: buildPrompt({ ...item, tags: item.keywords }),
    photoUrls: item.photoUrls.flatMap(({ url }) => url ? [url] : []),
  }
}
