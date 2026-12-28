import { render, screen, within } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import SessionSummary from './SessionSummary'
import type { Phrase } from '@/lib/api'

const phrases: Phrase[] = [
  {
    phrase: 'in the future',
    meaning_en: 'at some time later than now',
    example_en: 'I want to live abroad in the future.',
  },
]

function renderSummary(overrides = {}) {
  const props = {
    question: 'Who should take responsibility?',
    headingLevel: 3 as const,
    transcript: [
      { role: 'user' as const, text: 'I think companies are responsible.' },
      { role: 'ai' as const, text: 'What makes you say that?' },
      { role: 'user' as const, text: 'Because they make the most impact.' },
    ],
    reflectionJa: '制度そのものを変えるべきだと思う。',
    refinedMessages: ["I think it's on the companies.", 'Because they have the biggest impact.'],
    naturalnessWhyEn: 'You opened every turn with "I think that".',
    naturalnessFixEn: 'Vary how you start a turn.',
    phrases,
    ...overrides,
  }
  render(<SessionSummary {...props} />)
  return props
}

function answers() {
  return within(screen.getByRole('region', { name: /^Your .*answers?/ })).getAllByRole('listitem')
}

describe('SessionSummary', () => {
  it('heads the session with its question, once, at the level the screen asks for', () => {
    renderSummary({ headingLevel: 2 })
    expect(screen.getByRole('heading', { level: 2, name: 'Who should take responsibility?' })).toBeInTheDocument()
    expect(screen.getAllByText('Who should take responsibility?')).toHaveLength(1)
  })

  it('puts the eyebrow above the question when given one', () => {
    renderSummary({ eyebrow: 'environment · finished' })
    expect(screen.getByText('environment · finished')).toBeInTheDocument()
  })

  it('lists each of your answers with its rewrite directly under it, without the coach turns', () => {
    renderSummary()
    expect(screen.getByRole('region', { name: 'Your 2 answers, rewritten' })).toBeInTheDocument()
    const [first, second] = answers()
    expect(first).toHaveTextContent("I think companies are responsible.More natural: I think it's on the companies.")
    expect(second).toHaveTextContent('Because they make the most impact.More natural: Because they have the biggest impact.')
    expect(answers()).toHaveLength(2)
  })

  it('marks an answer whose rewrite is unchanged as already natural, without repeating it', () => {
    renderSummary({
      refinedMessages: ['I think companies are responsible.', 'Because they have the biggest impact.'],
    })
    expect(answers()[0]).toHaveTextContent(/^I think companies are responsible\.Already natural$/)
  })

  it('names a single answer in the singular', () => {
    renderSummary({
      transcript: [{ role: 'user' as const, text: 'I think companies are responsible.' }],
      refinedMessages: ["I think it's on the companies."],
    })
    expect(screen.getByRole('region', { name: 'Your answer, rewritten' })).toBeInTheDocument()
  })

  it('lists the answers without claiming a rewrite when the session has none', () => {
    renderSummary({ refinedMessages: [] })
    expect(screen.getByRole('region', { name: 'Your 2 answers' })).toBeInTheDocument()
    expect(answers()[0]).toHaveTextContent(/^I think companies are responsible\.$/)
  })

  it('keeps the full conversation, coach turns included, behind a disclosure', () => {
    renderSummary()
    const conversation = screen.getByText('Full conversation').closest('details')
    expect(conversation).not.toBeNull()
    expect(conversation).not.toHaveAttribute('open')
    expect(conversation).toHaveTextContent('What makes you say that?')
  })

  it('shows the Japanese reflection under its own heading', () => {
    renderSummary()
    expect(screen.getByRole('heading', { name: 'What you could not yet say in English' })).toBeInTheDocument()
    expect(screen.getByText('制度そのものを変えるべきだと思う。')).toBeInTheDocument()
  })

  it('explains why the English sounded unnatural, then the fix in one line', () => {
    renderSummary()
    expect(screen.getByText('You opened every turn with "I think that".')).toBeInTheDocument()
    expect(screen.getByText('Vary how you start a turn.', { exact: false })).toHaveTextContent(
      /^Fix: Vary how you start a turn\.$/
    )
  })

  it('lists each phrase with its meaning and example', () => {
    renderSummary()
    expect(screen.getByText('in the future')).toBeInTheDocument()
    expect(screen.getByText('at some time later than now')).toBeInTheDocument()
    expect(screen.getByText('I want to live abroad in the future.')).toBeInTheDocument()
  })

  it('reads answers, then the reflection, then why, then phrases', () => {
    renderSummary()
    expect(screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual([
      'Who should take responsibility?',
      'Your 2 answers, rewritten',
      'What you could not yet say in English',
      'Why it sounded unnatural',
      'Useful phrases',
    ])
  })

  it('ends with the actions it is given', () => {
    renderSummary({ actions: <button type="button">Next question</button> })
    expect(screen.getByRole('button', { name: 'Next question' })).toBeInTheDocument()
  })

  it('hides every section a session has nothing for, keeping the answers', () => {
    renderSummary({
      reflectionJa: '',
      refinedMessages: [],
      naturalnessWhyEn: '',
      naturalnessFixEn: '',
      phrases: [],
    })
    expect(screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual([
      'Who should take responsibility?',
      'Your 2 answers',
    ])
    expect(screen.queryByText(/^Fix:/)).not.toBeInTheDocument()
  })
})
