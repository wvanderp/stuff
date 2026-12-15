import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import BoxDetailPage from './BoxDetailPage'

const navigate = vi.fn()
const updateBox = vi.fn()
const box = {
  _id: 'box-id',
  name: 'Garage bin',
  description: 'Extension cords and tape',
  identifier: 'BOX-001',
  photoUrl: null,
}

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => navigate,
    useParams: () => ({ id: 'box-id' }),
  }
})

vi.mock('convex/react', () => ({
  useAction: vi.fn(),
  useMutation: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock('../../convex/_generated/api', () => ({
  api: {
    llm: {
      labelUntitledItem: 'llm.labelUntitledItem',
    },
    boxes: {
      get: 'boxes.get',
      getItems: 'boxes.getItems',
      update: 'boxes.update',
    },
  },
}))

vi.mock('../components/ItemCard', () => ({
  default: () => <div>Item card</div>,
}))

const mockedUseMutation = vi.mocked(useMutation) as unknown as {
  mockImplementation: (implementation: (mutation: unknown) => unknown) => void
}
const mockedUseQuery = vi.mocked(useQuery) as unknown as {
  mockImplementation: (implementation: (query: unknown) => unknown) => void
}

describe('BoxDetailPage', () => {
  beforeEach(() => {
    navigate.mockReset()
    updateBox.mockReset()
    updateBox.mockResolvedValue(null)
    mockedUseQuery.mockImplementation((query) => {
      if (query === api.boxes.get) return box
      if (query === api.boxes.getItems) return []
      return undefined
    })
    mockedUseMutation.mockImplementation((mutation) => {
      if (mutation === api.boxes.update) return updateBox
      throw new Error('Unexpected mutation')
    })
  })

  it('saves edited box fields when focus moves away', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <BoxDetailPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /edit name/i }))
    await user.clear(screen.getByLabelText(/name/i))
    await user.type(screen.getByLabelText(/name/i), 'Workshop bin')
    await user.tab()

    await user.click(screen.getByRole('button', { name: /edit description/i }))
    await user.clear(screen.getByLabelText(/description/i))
    await user.type(screen.getByLabelText(/description/i), 'Tools and tape')
    await user.tab()

    await user.click(screen.getByRole('button', { name: /edit box id/i }))
    await user.clear(screen.getByLabelText(/box id/i))
    await user.type(screen.getByLabelText(/box id/i), 'BOX-002')
    await user.tab()

    await waitFor(() => {
      expect(updateBox).toHaveBeenCalledWith({ id: 'box-id', name: 'Workshop bin' })
      expect(updateBox).toHaveBeenCalledWith({ id: 'box-id', description: 'Tools and tape' })
      expect(updateBox).toHaveBeenCalledWith({ id: 'box-id', identifier: 'BOX-002' })
    })
  })
})
