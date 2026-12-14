import { useMemo, useState } from 'react'
import { useAction, useMutation, useQuery } from 'convex/react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'

type Proposal = {
  title: string
  description: string
  tags: string[]
  identifiers: string[]
  photoUrls: string[]
}

type ProposalField = 'title' | 'description' | 'tags' | 'identifiers'

const formatList = (values: string[]) => (values.length === 0 ? 'None' : values.join(', '))

const appendUniqueListValues = (current: string[], proposed: string[]) => {
  const values = current.map((entry) => entry.trim()).filter(Boolean)
  const seen = new Set(values)

  for (const entry of proposed) {
    const value = entry.trim()
    if (value && !seen.has(value)) {
      values.push(value)
      seen.add(value)
    }
  }

  return values
}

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

function ProposalSection({
  label,
  value,
  applied,
  onApply,
}: {
  label: string
  value: string | string[]
  applied: boolean
  onApply: () => Promise<unknown>
}) {
  const [isApplying, setIsApplying] = useState(false)
  const displayValue = Array.isArray(value) ? value : [value]
  const hasValue = displayValue.some((entry) => entry.trim())

  const apply = async () => {
    if (!hasValue || applied || isApplying) return
    setIsApplying(true)
    try {
      await onApply()
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <section className="rounded-lg border border-gray-800 bg-gray-900 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">{label}</h2>
        <button
          type="button"
          onClick={apply}
          disabled={!hasValue || applied || isApplying}
          className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-gray-800 disabled:text-gray-500"
        >
          {applied ? 'Applied' : isApplying ? 'Applying...' : 'Apply'}
        </button>
      </div>
      {hasValue ? (
        Array.isArray(value) ? (
          <div className="flex flex-wrap gap-2">
            {value.map((entry, index) => (
              <span key={`${entry}-${index}`} className="rounded-full bg-gray-800 px-3 py-1 text-sm text-gray-100">
                {entry}
              </span>
            ))}
          </div>
        ) : (
          <p className="whitespace-pre-wrap text-gray-100">{value}</p>
        )
      ) : (
        <p className="text-sm text-gray-500">No suggestion</p>
      )}
    </section>
  )
}

export default function ItemAiProposalPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const item = useQuery(api.items.get, id ? { id: id as Id<'items'> } : 'skip')
  const proposeItemMetadata = useAction(api.llm.proposeItemMetadata)
  const updateItem = useMutation(api.items.update)
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [appliedFields, setAppliedFields] = useState<Set<ProposalField>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)

  const photoUrls = useMemo(
    () => item?.photoUrls.map((photo) => photo.url).filter((url): url is string => Boolean(url)) ?? [],
    [item?.photoUrls],
  )
  const galleryPhotoUrls = proposal?.photoUrls ?? photoUrls
  const photoCount = galleryPhotoUrls.length

  if (item === undefined) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <div className="py-12 text-center text-gray-500">Loading...</div>
      </div>
    )
  }

  if (item === null) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <div className="py-12 text-center text-gray-500">Item not found</div>
      </div>
    )
  }

  const generateProposal = async () => {
    setError(null)
    setIsGenerating(true)

    try {
      const nextProposal = await proposeItemMetadata({
        prompt: buildPrompt({
          title: item.title,
          description: item.description,
          tags: item.keywords,
          identifiers: item.identifiers,
        }),
        photoUrls,
      })
      setProposal({ ...nextProposal, photoUrls })
      setAppliedFields(new Set())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate suggestions')
    } finally {
      setIsGenerating(false)
    }
  }

  const applyField = async (field: ProposalField) => {
    if (proposal === null) return

    const updates =
      field === 'tags'
        ? { keywords: appendUniqueListValues(item.keywords, proposal.tags) }
        : field === 'identifiers'
          ? { identifiers: appendUniqueListValues(item.identifiers, proposal.identifiers) }
          : { [field]: proposal[field] }

    await updateItem({ id: item._id, ...updates })
    setAppliedFields((current) => new Set(current).add(field))
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(`/items/${item._id}`)}
          className="flex items-center gap-2 text-blue-400 hover:text-blue-300"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>
      </div>

      <div className="mb-6">
        <h1 className="text-3xl font-bold">AI suggestions</h1>
        <p className="mt-2 text-sm text-gray-400">
          {photoCount} {photoCount === 1 ? 'photo' : 'photos'}{' '}
          {proposal ? 'used for these suggestions.' : 'will be sent.'}
        </p>
        {photoCount > 0 && (
          <section aria-label={proposal ? 'Photos used for these suggestions' : 'Item photos'} className="mt-3">
            <ul className="flex gap-2 overflow-x-auto px-1 pb-2 pt-1">
              {galleryPhotoUrls.map((url, index) => (
                <li key={`${url}-${index}`} className="shrink-0">
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open photo ${index + 1} in a new tab`}
                    className="block size-20 overflow-hidden rounded-lg border border-gray-700 bg-gray-900 hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                  >
                    <img src={url} alt="" loading="lazy" className="size-full object-contain" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {error && <div className="mb-4 rounded-lg border border-red-800 bg-red-950 p-3 text-red-200">{error}</div>}

      <button
        type="button"
        onClick={generateProposal}
        disabled={isGenerating}
        className="mb-6 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-400"
      >
        {isGenerating ? 'Sending to AI...' : 'Send to AI'}
      </button>

      {proposal && (
        <div className="space-y-4">
          <ProposalSection
            label="Title"
            value={proposal.title}
            applied={appliedFields.has('title')}
            onApply={() => applyField('title')}
          />
          <ProposalSection
            label="Description"
            value={proposal.description}
            applied={appliedFields.has('description')}
            onApply={() => applyField('description')}
          />
          <ProposalSection
            label="Tags"
            value={proposal.tags}
            applied={appliedFields.has('tags')}
            onApply={() => applyField('tags')}
          />
          <ProposalSection
            label="Identifiers"
            value={proposal.identifiers}
            applied={appliedFields.has('identifiers')}
            onApply={() => applyField('identifiers')}
          />
        </div>
      )}
    </div>
  )
}
