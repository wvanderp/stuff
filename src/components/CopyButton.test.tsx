import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CopyButton from './CopyButton'

describe('CopyButton', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('copies the text to the clipboard and confirms it', async () => {
    const user = userEvent.setup()
    render(<CopyButton text="BOX-123" label="Copy identifier of Garage" />)

    await user.click(screen.getByRole('button', { name: 'Copy identifier of Garage' }))

    expect(await navigator.clipboard.readText()).toBe('BOX-123')
    expect(screen.getByText('Copied')).toBeInTheDocument()
  })

  it('reports a failure when the clipboard is unavailable', async () => {
    const user = userEvent.setup()
    render(<CopyButton text="BOX-123" label="Copy" />)
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'))

    await user.click(screen.getByRole('button', { name: 'Copy' }))

    expect(screen.getByText('Copy failed')).toBeInTheDocument()
  })

  it('returns to its idle label after a moment', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<CopyButton text="BOX-123" label="Copy" />)

    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(screen.getByText('Copied')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2000)
    })

    expect(screen.getByText('Copy')).toBeInTheDocument()
  })
})
