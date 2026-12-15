import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePaginatedQuery } from 'convex/react'
import UntitledItemsPage from './UntitledItemsPage'
import { api } from '../../convex/_generated/api'

const navigate = vi.fn()
const loadMore = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => navigate,
  }
})

vi.mock('convex/react', () => ({
  useAction: vi.fn(),
  useConvex: vi.fn(),
  usePaginatedQuery: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock('../../convex/_generated/api', () => ({
  api: {
    items: {
      listWithoutTitle: 'items.listWithoutTitle',
    },
    boxes: {
      get: 'boxes.get',
    },
    llm: {
      labelUntitledItem: 'llm.labelUntitledItem',
    },
  },
}))

vi.mock('../components/ItemCard', () => ({
  default: ({ item }: { item: { _id: string; title: string } }) => (
    <a href={`/items/${item._id}`}>{item.title || 'Untitled item'}</a>
  ),
}))

const mockedUsePaginatedQuery = vi.mocked(usePaginatedQuery) as unknown as {
  mockReturnValue: (value: unknown) => void
}

describe('UntitledItemsPage', () => {
  beforeEach(() => {
    navigate.mockReset()
    loadMore.mockReset()
    mockedUsePaginatedQuery.mockReturnValue({
      results: [],
      status: 'Exhausted',
      loadMore,
    })
  })

  it('loads only items without titles from the dedicated query', () => {
    mockedUsePaginatedQuery.mockReturnValue({
      results: [
        {
          _id: 'item-1',
          title: '',
          heroPhotoUrl: null,
          boxId: 'box-1',
        },
      ],
      status: 'Exhausted',
      loadMore,
    })

    render(
      <MemoryRouter>
        <UntitledItemsPage />
      </MemoryRouter>,
    )

    expect(usePaginatedQuery).toHaveBeenCalledWith(
      api.items.listWithoutTitle,
      {},
      { initialNumItems: 30 },
    )
    expect(screen.getByRole('heading', { name: /untitled items/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /untitled item/i })).toHaveAttribute('href', '/items/item-1')
  })

  it('loads more when more untitled items are available', async () => {
    const user = userEvent.setup()
    mockedUsePaginatedQuery.mockReturnValue({
      results: [
        {
          _id: 'item-1',
          title: '',
          heroPhotoUrl: null,
          boxId: 'box-1',
        },
      ],
      status: 'CanLoadMore',
      loadMore,
    })

    render(
      <MemoryRouter>
        <UntitledItemsPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /load more/i }))

    expect(loadMore).toHaveBeenCalledWith(30)
  })

  it('returns home from the back button', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <UntitledItemsPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /back/i }))

    expect(navigate).toHaveBeenCalledWith('/')
  })
})
