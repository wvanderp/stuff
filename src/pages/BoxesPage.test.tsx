import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useQuery } from 'convex/react'
import BoxesPage from './BoxesPage'
import { api } from '../../convex/_generated/api'

const navigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => navigate,
  }
})

vi.mock('convex/react', () => ({
  useQuery: vi.fn(),
}))

vi.mock('../../convex/_generated/api', () => ({
  api: {
    boxes: {
      list: 'boxes.list',
    },
  },
}))

const mockedUseQuery = vi.mocked(useQuery) as unknown as {
  mockReturnValue: (value: unknown) => void
}

function renderPage() {
  render(
    <MemoryRouter>
      <BoxesPage />
    </MemoryRouter>,
  )
}

describe('BoxesPage', () => {
  beforeEach(() => {
    navigate.mockReset()
    vi.mocked(useQuery).mockReset()
  })

  it('lists every box with a copyable identifier', async () => {
    const user = userEvent.setup()
    mockedUseQuery.mockReturnValue([
      { _id: 'box-1', name: 'Attic', description: '', identifier: 'BOX-A' },
      { _id: 'box-2', name: 'Garage', description: '', identifier: 'BOX-G' },
    ])

    renderPage()

    expect(useQuery).toHaveBeenCalledWith(api.boxes.list, {})
    expect(screen.getByText('BOX-A')).toBeInTheDocument()
    expect(screen.getByText('BOX-G')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Copy identifier of Garage' }))
    expect(await navigator.clipboard.readText()).toBe('BOX-G')
  })

  it('shows loading and empty states', () => {
    mockedUseQuery.mockReturnValue(undefined)
    const { unmount } = render(
      <MemoryRouter>
        <BoxesPage />
      </MemoryRouter>,
    )
    expect(screen.getByText('Loading...')).toBeInTheDocument()
    unmount()

    mockedUseQuery.mockReturnValue([])
    renderPage()
    expect(screen.getByText('No boxes yet.')).toBeInTheDocument()
  })

  it('navigates back home and offers creating a box', async () => {
    const user = userEvent.setup()
    mockedUseQuery.mockReturnValue([])
    renderPage()

    expect(screen.getByRole('link', { name: 'New box' })).toHaveAttribute('href', '/boxes/new')
    await user.click(screen.getByRole('button', { name: /back/i }))
    expect(navigate).toHaveBeenCalledWith('/')
  })
})
