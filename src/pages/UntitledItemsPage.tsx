import { useConvex, usePaginatedQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useNavigate } from 'react-router-dom'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import BulkAiLabeling from '../components/BulkAiLabeling'
import ItemCard from '../components/ItemCard'

const PAGE_SIZE = 30

export default function UntitledItemsPage() {
  const navigate = useNavigate()
  const convex = useConvex()
  const { results: items, status, loadMore } = usePaginatedQuery(
    api.items.listWithoutTitle,
    {},
    { initialNumItems: PAGE_SIZE },
  )

  const isLoadingInitial = status === 'LoadingFirstPage'

  async function getItemIds() {
    const ids = new Set<Id<'items'>>()
    let cursor: string | null = null
    do {
      const result: FunctionReturnType<typeof api.items.listWithoutTitle> = await convex.query(api.items.listWithoutTitle, {
        paginationOpts: { cursor, numItems: PAGE_SIZE },
      })
      for (const item of result.page) ids.add(item._id)
      cursor = result.isDone ? null : result.continueCursor
    } while (cursor !== null)
    return [...ids]
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-blue-400 hover:text-blue-300"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>
      </div>

      <h1 className="mb-2 text-3xl font-bold">Untitled Items</h1>
      <p className="mb-6 text-sm text-gray-400">Items that still need a name.</p>
      <BulkAiLabeling getItemIds={getItemIds} hasItems={items.length > 0} />

      {isLoadingInitial ? (
        <div className="py-12 text-center text-gray-500">Loading...</div>
      ) : items.length === 0 ? (
        <div className="py-12 text-center text-gray-500">No untitled items found.</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>

          {status === 'CanLoadMore' && (
            <button
              type="button"
              onClick={() => loadMore(PAGE_SIZE)}
              className="mt-6 w-full rounded-lg bg-gray-800 px-4 py-3 font-semibold text-white hover:bg-gray-700 sm:w-auto"
            >
              Load more
            </button>
          )}
        </>
      )}
    </div>
  )
}
