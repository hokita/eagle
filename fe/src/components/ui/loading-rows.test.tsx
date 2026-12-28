import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { LoadingRows } from './loading-rows'

function placeholderRows() {
  return Array.from(screen.getByRole('status').querySelectorAll('li'))
}

describe('LoadingRows', () => {
  it('is a status that says what is loading', () => {
    render(<LoadingRows label="Loading your phrases…" columns={1} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading your phrases…')
  })

  it('draws three placeholder rows', () => {
    render(<LoadingRows label="Loading your phrases…" columns={1} />)
    expect(placeholderRows()).toHaveLength(3)
  })

  it('gives each row one bar per column, so a table placeholder has its columns', () => {
    render(<LoadingRows label="Loading your mistakes…" columns={3} />)
    expect(placeholderRows().map(row => row.children.length)).toEqual([3, 3, 3])
  })

  it('hides the placeholder shapes from assistive technology', () => {
    render(<LoadingRows label="Loading your phrases…" columns={1} />)
    expect(screen.getByRole('status').querySelector('ul')).toHaveAttribute('aria-hidden', 'true')
  })
})
