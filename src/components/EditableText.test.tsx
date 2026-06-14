import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import EditableText from './EditableText'

describe('EditableText', () => {
  it('saves the edited value when focus leaves the input', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()

    render(<EditableText label="Name" value="Old name" onSave={onSave} />)

    await user.click(screen.getByRole('button', { name: /edit name/i }))
    await user.clear(screen.getByLabelText(/name/i))
    await user.type(screen.getByLabelText(/name/i), 'New name')
    await user.tab()

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('New name')
    })
  })
})
