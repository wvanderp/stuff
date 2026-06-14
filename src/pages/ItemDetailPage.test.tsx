import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import ItemDetailPage from './ItemDetailPage'

const navigate = vi.fn()
const updateItem = vi.fn()
const archiveItem = vi.fn()
const item = {
  _id: 'item-id',
  title: 'Label maker',
  description: 'Brother label maker',
  keywords: ['office'],
  photoStorageIds: [],
  photoUrls: [],
  heroPhotoStorageId: null,
  boxId: 'box-id',
  identifiers: ['ITEM-001'],
}
const boxes = [
  { _id: 'box-id', name: 'Garage bin', identifier: 'BOX-001' },
  { _id: 'other-box-id', name: 'Office bin', identifier: 'BOX-002' },
]

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => navigate,
    useParams: () => ({ id: 'item-id' }),
  }
})

vi.mock('convex/react', () => ({
  useMutation: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock('../../convex/_generated/api', () => ({
  api: {
    boxes: {
      get: 'boxes.get',
      list: 'boxes.list',
    },
    items: {
      archive: 'items.archive',
      get: 'items.get',
      update: 'items.update',
    },
    notes: {
      listByItem: 'notes.listByItem',
      update: 'notes.update',
      create: 'notes.create',
      remove: 'notes.remove',
    },
  },
}))

const mockedUseMutation = vi.mocked(useMutation) as unknown as {
  mockImplementation: (implementation: (mutation: unknown) => unknown) => void
}
const mockedUseQuery = vi.mocked(useQuery) as unknown as {
  mockImplementation: (implementation: (query: unknown) => unknown) => void
}

describe('ItemDetailPage', () => {
  beforeEach(() => {
    navigate.mockReset()
    updateItem.mockReset()
    archiveItem.mockReset()
    updateItem.mockResolvedValue(null)
    mockedUseQuery.mockImplementation((query) => {
      if (query === api.items.get) return item
      if (query === api.boxes.get) return boxes[0]
      if (query === api.boxes.list) return boxes
      if (query === api.notes.listByItem) return []
      return undefined
    })
    mockedUseMutation.mockImplementation((mutation) => {
      if (mutation === api.items.update) return updateItem
      if (mutation === api.items.archive) return archiveItem
      return vi.fn()
    })
  })

  it('saves edited item fields when focus moves away', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <ItemDetailPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /edit name/i }))
    await user.clear(screen.getByLabelText(/name/i))
    await user.type(screen.getByLabelText(/name/i), 'Thermal label maker')
    await user.tab()

    await user.click(screen.getByRole('button', { name: /edit keywords/i }))
    await user.clear(screen.getByLabelText(/keywords/i))
    await user.type(screen.getByLabelText(/keywords/i), 'office, labels')
    await user.tab()

    await user.click(screen.getByRole('button', { name: /edit identifiers/i }))
    await user.clear(screen.getByLabelText(/identifiers/i))
    await user.type(screen.getByLabelText(/identifiers/i), 'ITEM-002')
    await user.tab()

    await waitFor(() => {
      expect(updateItem).toHaveBeenCalledWith({ id: 'item-id', title: 'Thermal label maker' })
      expect(updateItem).toHaveBeenCalledWith({ id: 'item-id', keywords: ['office', 'labels'] })
      expect(updateItem).toHaveBeenCalledWith({ id: 'item-id', identifiers: ['ITEM-002'] })
    })
  })

  it('saves the selected location when focus moves away', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <ItemDetailPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /edit location/i }))
    await user.selectOptions(screen.getByLabelText(/location/i), 'other-box-id')
    await user.tab()

    await waitFor(() => {
      expect(updateItem).toHaveBeenCalledWith({ id: 'item-id', boxId: 'other-box-id' })
    })
  })

  it('opens the AI suggestions page', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <ItemDetailPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /ai suggestions/i }))

    expect(navigate).toHaveBeenCalledWith('/items/item-id/ai')
  })
})
