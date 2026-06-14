import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import NotesList from './NotesList'

const createNote = vi.fn()
const deleteNote = vi.fn()
const updateNote = vi.fn()

vi.mock('convex/react', () => ({
  useMutation: vi.fn(),
}))

vi.mock('../../convex/_generated/api', () => ({
  api: {
    notes: {
      create: 'notes.create',
      remove: 'notes.remove',
      update: 'notes.update',
    },
  },
}))

const mockedUseMutation = vi.mocked(useMutation) as unknown as {
  mockImplementation: (implementation: (mutation: unknown) => unknown) => void
}

describe('NotesList', () => {
  beforeEach(() => {
    createNote.mockReset()
    deleteNote.mockReset()
    updateNote.mockReset()
    updateNote.mockResolvedValue(null)
    mockedUseMutation.mockImplementation((mutation) => {
      if (mutation === api.notes.create) return createNote
      if (mutation === api.notes.remove) return deleteNote
      if (mutation === api.notes.update) return updateNote
      throw new Error('Unexpected mutation')
    })
  })

  it('saves edited note text when focus moves away', async () => {
    const user = userEvent.setup()

    render(
      <NotesList
        itemId={'item-id' as never}
        notes={[
          {
            _id: 'note-id' as never,
            text: 'Original note',
            photoStorageIds: [],
            createdAt: new Date('2026-06-09T10:00:00Z').getTime(),
          },
        ]}
      />,
    )

    await user.click(screen.getByRole('button', { name: /edit note/i }))
    await user.clear(screen.getByLabelText(/note/i))
    await user.type(screen.getByLabelText(/note/i), 'Updated note')
    await user.tab()

    await waitFor(() => {
      expect(updateNote).toHaveBeenCalledWith({ id: 'note-id', text: 'Updated note' })
    })
  })
})
