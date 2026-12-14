import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { Id } from '../../convex/_generated/dataModel'
import BoxCard from './BoxCard'

function renderBoxCard(overrides: Partial<{ name: string; description: string }> = {}) {
  const box = {
    _id: 'box-1' as Id<'boxes'>,
    name: 'Garage',
    description: 'Tools and paint',
    identifier: 'BOX-123',
    ...overrides,
  }
  render(
    <MemoryRouter>
      <BoxCard box={box} />
    </MemoryRouter>,
  )
}

describe('BoxCard', () => {
  it('links to the box and shows its description and identifier', () => {
    renderBoxCard()

    expect(screen.getByRole('link', { name: /garage/i })).toHaveAttribute('href', '/boxes/box-1')
    expect(screen.getByText('Tools and paint')).toBeInTheDocument()
    expect(screen.getByText('BOX-123')).toBeInTheDocument()
  })

  it('copies the identifier', async () => {
    const user = userEvent.setup()
    renderBoxCard()

    await user.click(screen.getByRole('button', { name: 'Copy identifier of Garage' }))

    expect(await navigator.clipboard.readText()).toBe('BOX-123')
  })

  it('falls back to a placeholder name and hides an empty description', () => {
    renderBoxCard({ name: '  ', description: '' })

    expect(screen.getByRole('link', { name: /unnamed box/i })).toBeInTheDocument()
    expect(screen.queryByText('Tools and paint')).not.toBeInTheDocument()
  })
})
