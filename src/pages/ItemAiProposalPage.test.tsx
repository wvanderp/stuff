import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAction, useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import ItemAiProposalPage from './ItemAiProposalPage'

const navigate = vi.fn()
const proposeItemMetadata = vi.fn()
const updateItem = vi.fn()
const item = {
  _id: 'item-id',
  title: 'Label maker',
  description: 'Brother label maker',
  keywords: ['office', 'thermal labels'],
  photoStorageIds: ['photo-1', 'photo-2', 'photo-3'],
  photoUrls: [
    { storageId: 'photo-1', url: 'https://example.com/photo-1.jpg' },
    { storageId: 'photo-2', url: null },
    { storageId: 'photo-3', url: 'https://example.com/photo-3.jpg' },
  ],
  heroPhotoStorageId: 'photo-1',
  boxId: 'box-id',
  identifiers: ['ITEM-001', 'ARCHIVE-42'],
}

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => navigate,
    useParams: () => ({ id: 'item-id' }),
  }
})

vi.mock('convex/react', () => ({
  useAction: vi.fn(),
  useMutation: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock('../../convex/_generated/api', () => ({
  api: {
    items: {
      get: 'items.get',
      update: 'items.update',
    },
    llm: {
      proposeItemMetadata: 'llm.proposeItemMetadata',
    },
  },
}))

const mockedUseAction = vi.mocked(useAction) as unknown as {
  mockImplementation: (implementation: (action: unknown) => unknown) => void
}
const mockedUseMutation = vi.mocked(useMutation) as unknown as {
  mockImplementation: (implementation: (mutation: unknown) => unknown) => void
}
const mockedUseQuery = vi.mocked(useQuery) as unknown as {
  mockImplementation: (implementation: (query: unknown) => unknown) => void
}

describe('ItemAiProposalPage', () => {
  beforeEach(() => {
    navigate.mockReset()
    proposeItemMetadata.mockReset()
    updateItem.mockReset()
    updateItem.mockResolvedValue(null)
    proposeItemMetadata.mockResolvedValue({
      model: 'google/provider-reported-model',
      title: 'Brother Label Maker',
      description: 'A compact Brother label maker for office labels.',
      tags: ['office', 'label maker', 'brother'],
      identifiers: ['ITEM-001', 'PT-H110'],
    })
    mockedUseQuery.mockImplementation((query) => {
      if (query === api.items.get) return item
      return undefined
    })
    mockedUseAction.mockImplementation((action) => {
      if (action === api.llm.proposeItemMetadata) return proposeItemMetadata
      return vi.fn()
    })
    mockedUseMutation.mockImplementation((mutation) => {
      if (mutation === api.items.update) return updateItem
      return vi.fn()
    })
  })

  it('sends all available photo URLs and current item values to the AI action', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <ItemAiProposalPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('2 photos will be sent.')).toBeInTheDocument()
    expect(screen.getByText('AI model: google/gemini-3.8-flash')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /send to ai/i }))

    await waitFor(() => {
      expect(proposeItemMetadata).toHaveBeenCalledWith({
        photoUrls: ['https://example.com/photo-1.jpg', 'https://example.com/photo-3.jpg'],
        prompt: expect.stringContaining('title: Label maker'),
      })
    })
    expect(proposeItemMetadata.mock.calls[0][0].prompt).toContain('tags: office, thermal labels')
    expect(proposeItemMetadata.mock.calls[0][0].prompt).toContain('identifiers: ITEM-001, ARCHIVE-42')
    expect(screen.getByText('Brother Label Maker')).toBeInTheDocument()
    expect(screen.getByText('Model used: google/provider-reported-model')).toBeInTheDocument()
    expect(screen.getByText('PT-H110')).toBeInTheDocument()
  })

  it('applies each proposed field independently', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <ItemAiProposalPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /send to ai/i }))

    const titleSection = await screen.findByRole('heading', { name: 'Title' })
    await user.click(within(titleSection.closest('section')!).getByRole('button', { name: 'Apply' }))

    const tagsSection = screen.getByRole('heading', { name: 'Tags' })
    await user.click(within(tagsSection.closest('section')!).getByRole('button', { name: 'Apply' }))

    const identifiersSection = screen.getByRole('heading', { name: 'Identifiers' })
    await user.click(within(identifiersSection.closest('section')!).getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(updateItem).toHaveBeenCalledWith({ id: 'item-id', title: 'Brother Label Maker' })
      expect(updateItem).toHaveBeenCalledWith({
        id: 'item-id',
        keywords: ['office', 'thermal labels', 'label maker', 'brother'],
      })
      expect(updateItem).toHaveBeenCalledWith({ id: 'item-id', identifiers: ['ITEM-001', 'ARCHIVE-42', 'PT-H110'] })
    })
  })

  it('keeps the submitted photos above the suggestions when the item photos change', async () => {
    const user = userEvent.setup()
    const page = () => (
      <MemoryRouter>
        <ItemAiProposalPage />
      </MemoryRouter>
    )
    const { rerender } = render(page())

    const expectSubmittedPhotos = (gallery: HTMLElement) => {
      const links = within(gallery).getAllByRole('link')
      expect(links).toHaveLength(2)
      expect(links[0]).toHaveAttribute('href', 'https://example.com/photo-1.jpg')
      expect(links[0]).toHaveAttribute('target', '_blank')
      expect(links[1]).toHaveAttribute('href', 'https://example.com/photo-3.jpg')
    }

    expectSubmittedPhotos(screen.getByRole('region', { name: 'Item photos' }))

    await user.click(screen.getByRole('button', { name: /send to ai/i }))
    const title = await screen.findByRole('heading', { name: 'Title' })

    mockedUseQuery.mockImplementation(() => ({ ...item, photoUrls: [] }))
    rerender(page())

    const gallery = screen.getByRole('region', { name: 'Photos used for these suggestions' })
    expect(screen.getByText('2 photos used for these suggestions.')).toBeInTheDocument()
    expectSubmittedPhotos(gallery)
    expect(gallery.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    await user.click(screen.getByRole('button', { name: /send to ai/i }))
    await waitFor(() => expect(screen.queryByRole('region')).not.toBeInTheDocument())
  })

  it('returns to the item details page', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <ItemAiProposalPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /back/i }))

    expect(navigate).toHaveBeenCalledWith('/items/item-id')
  })
})
