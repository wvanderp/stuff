import { useState } from 'react'
import { useAction } from 'convex/react'
import { Link } from 'react-router-dom'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { ITEM_LABELING_MODEL } from '../../convex/model/itemLabeling'

type Target = { id: Id<'items'>; number: number }
type Failure = Target & { message: string }
type Progress = {
  total: number
  labeled: number
  skipped: number
  failures: Failure[]
  models: string[]
}

const buttonClass = 'w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto'

export default function BulkAiLabeling({
  getItemIds,
  hasItems,
  boxId,
}: {
  getItemIds: () => Promise<Id<'items'>[]>
  hasItems: boolean
  boxId?: Id<'boxes'>
}) {
  const labelItem = useAction(api.llm.labelUntitledItem)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(retry?: Failure[]) {
    setRunning(true)
    setError(null)
    try {
      const targets = retry ?? (await getItemIds()).map((id, index) => ({ id, number: index + 1 }))
      const next: Progress = { total: targets.length, labeled: 0, skipped: 0, failures: [], models: [] }
      const models = new Set<string>()
      setProgress({ ...next })
      for (const target of targets) {
        try {
          const result = await labelItem({ id: target.id, boxId })
          if (result.model) models.add(result.model)
          if (result.status === 'failed') {
            next.failures.push({ ...target, message: result.message })
          } else {
            next[result.status]++
          }
        } catch {
          next.failures.push({ ...target, message: 'Labeling failed. Try again.' })
        }
        setProgress({ ...next, failures: [...next.failures], models: [...models] })
      }
    } catch {
      setError('Could not load untitled items. Try again.')
    } finally {
      setRunning(false)
    }
  }

  if (!hasItems && !running && !progress && !error) return null

  const failed = progress?.failures.length ?? 0
  const models = progress?.models.join(', ')

  return (
    <section aria-label="Bulk AI labeling" className="mb-6 space-y-3 rounded-lg border border-gray-800 bg-gray-900 p-4">
      <p className="text-sm text-gray-300">
        Save AI-generated titles for all untitled items {boxId ? 'in this box' : 'across your inventory'}.
      </p>
      <p className="break-all text-sm text-gray-400">
        {models ? 'Model used' : 'AI model'}: {models || ITEM_LABELING_MODEL}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" className={buttonClass} disabled={running || !hasItems} onClick={() => void run()}>
          AI label untitled items
        </button>
        {failed > 0 && (
          <button type="button" className={buttonClass} disabled={running} onClick={() => void run(progress?.failures)}>
            Retry failed items
          </button>
        )}
      </div>
      <p role="status" className="text-sm text-gray-300 empty:hidden">
        {running && 'Labeling… Keep this page open. '}
        {progress && `${progress.labeled} labeled, ${failed} failed, ${progress.skipped} skipped out of ${progress.total}.`}
      </p>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {failed > 0 && (
        <ul aria-label="Failed items" className="space-y-2 text-sm text-red-300">
          {progress?.failures.map((failure) => (
            <li key={failure.id}>
              <Link to={`/items/${failure.id}`} className="font-semibold underline">Item {failure.number}</Link>
              {' — '}{failure.message}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
