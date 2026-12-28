import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { Section } from './section'

describe('Section', () => {
  it('is a region named by its title', () => {
    render(
      <Section title="What to work on">
        <p>body</p>
      </Section>
    )

    const region = screen.getByRole('region', { name: 'What to work on' })
    expect(region).toHaveTextContent('body')
  })

  it('shows its title as a level-3 heading', () => {
    render(<Section title="Useful phrases">body</Section>)

    expect(screen.getByRole('heading', { level: 3, name: 'Useful phrases' })).toBeInTheDocument()
  })

  it('renders its content without a heading when it has no title', () => {
    render(<Section>just content</Section>)

    expect(screen.getByText('just content')).toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('passes other attributes to the section', () => {
    render(<Section role="status">Loading</Section>)

    expect(screen.getByRole('status')).toHaveTextContent('Loading')
  })
})
