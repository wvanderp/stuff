import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import EditableStringList from './EditableStringList'

describe('EditableStringList', () => {
  it('parses newline and comma separated values when focus leaves the textarea', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()

    render(<EditableStringList label="Keywords" values={['office']} onSave={onSave} />)

    await user.click(screen.getByRole('button', { name: /edit keywords/i }))
    await user.clear(screen.getByLabelText(/keywords/i))
    await user.type(screen.getByLabelText(/keywords/i), 'office, labels{enter}printer')
    await user.tab()

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(['office', 'labels', 'printer'])
    })
  })
})
