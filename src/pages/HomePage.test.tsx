import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useQuery } from 'convex/react'
import HomePage from './HomePage'
import { api } from '../../convex/_generated/api'

const authMocks = vi.hoisted(() => ({
  logout: vi.fn(),
}))

vi.mock('convex/react', () => ({
  useQuery: vi.fn(),
}))

vi.mock('../components/authActions', () => ({
  useAuthActions: () => ({
    logout: authMocks.logout,
  }),
}))

vi.mock('../../convex/_generated/api', () => ({
  api: {
    items: {
      listRecent: 'items.listRecent',
    },
    search: {
      everything: 'search.everything',
    },
  },
}))

vi.mock('../components/Scanner', () => ({
  default: () => <div>Scanner</div>,
}))

vi.mock('../components/BoxCard', () => ({
  default: ({ box }: { box: { name: string; identifier: string } }) => (
    <div>
      {box.name} {box.identifier}
    </div>
  ),
}))

vi.mock('../components/ItemCard', () => ({
  default: ({ item }: { item: { title: string } }) => <div>{item.title}</div>,
}))

const mockedUseQuery = vi.mocked(useQuery) as unknown as {
  mockImplementation: (implementation: (query: unknown, args?: unknown) => unknown) => void
}

function renderHomePage() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

const item = (id: string, title: string) => ({
  _id: id,
  title,
  heroPhotoUrl: null,
  boxId: 'box-1',
})

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedUseQuery.mockImplementation((query) => {
      if (query === api.items.listRecent) return { items: [], hasMore: false }
      return undefined
    })
  })

  it('shows scan, box, and item actions', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: /scan/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /box/i })).toHaveAttribute('href', '/boxes/new')
    expect(screen.getByRole('link', { name: /item/i })).toHaveAttribute('href', '/items/new')
  })

  it('places sign out behind the account menu next to item actions', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('button', { name: /sign out/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /open account menu/i }))
    await user.click(screen.getByRole('button', { name: /sign out/i }))

    expect(authMocks.logout).toHaveBeenCalledOnce()
  })

  it('shows Bulk mode inside the account menu', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('link', { name: /bulk mode/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /open account menu/i }))

    expect(screen.getByRole('link', { name: /bulk mode/i })).toHaveAttribute('href', '/items/bulk')
  })

  it('shows Untitled items inside the account menu', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('link', { name: /untitled items/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /open account menu/i }))

    expect(screen.getByRole('link', { name: /untitled items/i })).toHaveAttribute('href', '/items/untitled')
  })

  it('shows recent items without a limit notice when everything fits', () => {
    mockedUseQuery.mockImplementation((query) => {
      if (query === api.items.listRecent) return { items: [item('i1', 'Hammer')], hasMore: false }
      return undefined
    })

    renderHomePage()

    expect(screen.getByText('Hammer')).toBeInTheDocument()
    expect(screen.queryByText(/most recent items/i)).not.toBeInTheDocument()
  })

  it('tells the user the list is limited when more items exist', () => {
    mockedUseQuery.mockImplementation((query) => {
      if (query === api.items.listRecent) return { items: [item('i1', 'Hammer')], hasMore: true }
      return undefined
    })

    renderHomePage()

    expect(screen.getByText(/showing the 1 most recent items/i)).toBeInTheDocument()
  })

  it('shows a loading state and an empty state for the recent items', () => {
    mockedUseQuery.mockImplementation(() => undefined)
    const { unmount } = renderHomePage()
    expect(screen.getByText('Loading...')).toBeInTheDocument()
    unmount()

    mockedUseQuery.mockImplementation((query) =>
      query === api.items.listRecent ? { items: [], hasMore: false } : undefined,
    )
    renderHomePage()
    expect(screen.getByText(/no items yet/i)).toBeInTheDocument()
  })

  it('searches boxes and items together and shows both', async () => {
    const user = userEvent.setup()
    mockedUseQuery.mockImplementation((query, args) => {
      if (query === api.items.listRecent) return { items: [], hasMore: false }
      if (query === api.search.everything && args !== 'skip') {
        return {
          boxes: [{ _id: 'box-1', name: 'Garage', description: '', identifier: 'BOX-1' }],
          items: [item('i1', 'Hammer')],
        }
      }
      return undefined
    })

    renderHomePage()
    await user.type(screen.getByPlaceholderText(/search items and boxes/i), ' garage ')

    expect(mockedUseQuery).toHaveBeenLastCalledWith(api.search.everything, { query: 'garage' })
    expect(mockedUseQuery).toHaveBeenCalledWith(api.items.listRecent, 'skip')
    expect(screen.getByRole('heading', { name: 'Boxes' })).toBeInTheDocument()
    expect(screen.getByText('Garage BOX-1')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Items' })).toBeInTheDocument()
    expect(screen.getByText('Hammer')).toBeInTheDocument()
  })

  it('omits empty result sections', async () => {
    const user = userEvent.setup()
    mockedUseQuery.mockImplementation((query, args) => {
      if (query === api.search.everything && args !== 'skip') {
        return { boxes: [], items: [item('i1', 'Hammer')] }
      }
      return undefined
    })

    renderHomePage()
    await user.type(screen.getByPlaceholderText(/search/i), 'hammer')

    expect(screen.queryByRole('heading', { name: 'Boxes' })).not.toBeInTheDocument()
    expect(screen.getByText('Hammer')).toBeInTheDocument()
  })

  it('shows searching and nothing-found states', async () => {
    const user = userEvent.setup()
    let searchResult: unknown = undefined
    mockedUseQuery.mockImplementation((query, args) =>
      query === api.search.everything && args !== 'skip' ? searchResult : undefined,
    )

    const { rerender } = renderHomePage()
    await user.type(screen.getByPlaceholderText(/search/i), 'xyz')
    expect(screen.getByText('Searching...')).toBeInTheDocument()

    searchResult = { boxes: [], items: [] }
    rerender(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )
    expect(screen.getByText('Nothing found')).toBeInTheDocument()
  })

  it('links to the box overview from the account menu', async () => {
    const user = userEvent.setup()
    renderHomePage()

    await user.click(screen.getByRole('button', { name: /open account menu/i }))

    expect(screen.getByRole('link', { name: /all boxes/i })).toHaveAttribute('href', '/boxes')
  })
})
