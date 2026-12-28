import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { User } from 'firebase/auth'

vi.mock('@/lib/api', () => ({
  api: {
    listDiscussionSessions: vi.fn(),
    getDiscussionSession: vi.fn(),
  },
}))
vi.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))

import { api } from '@/lib/api'
import SessionHistory from './SessionHistory'

const user = { displayName: 'Tester', email: 't@example.com', photoURL: null } as unknown as User

const summary = {
  id: 's1',
  question_en: 'Who is responsible?',
  topic: 'environment',
  created_at: '2026-08-23T10:00:00Z',
}

const detail = {
  id: 's1',
  question_id: 16,
  question_en: 'Who is responsible?',
  topic: 'environment',
  transcript: [
    { role: 'user' as const, text: 'I think companies.' },
    { role: 'ai' as const, text: 'Why?' },
  ],
  reflection_ja: '制度を変えるべき。',
  refined_messages: ["I think it's on the companies."],
  naturalness_why_en: 'You opened every turn with "I think that".',
  naturalness_fix_en: 'Vary how you start a turn.',
  phrases: [
    { phrase: 'take responsibility for', meaning_en: 'to accept it is your job', example_en: 'x' },
  ],
  created_at: '2026-08-23T10:00:00Z',
}

const ANSWERS = /^Your answer/
const answerList = () => screen.getByRole('region', { name: ANSWERS })
const findAnswerList = () => screen.findByRole('region', { name: ANSWERS })

beforeEach(() => {
  vi.clearAllMocks()
})

describe('SessionHistory', () => {
  it('shows a named loading status with no spinner while loading', () => {
    vi.mocked(api.listDiscussionSessions).mockReturnValue(new Promise(() => {}))
    const { container } = render(<SessionHistory user={user} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading your discussion history')
    expect(container.querySelector('.animate-spin')).toBeNull()
  })

  it('marks the History link as the current page', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    render(<SessionHistory user={user} />)
    await screen.findByText('Who is responsible?')
    expect(screen.getByRole('link', { name: 'History' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Discussion' })).not.toHaveAttribute('aria-current')
  })

  it('lists completed sessions', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    render(<SessionHistory user={user} />)
    expect(await screen.findByText('Who is responsible?')).toBeInTheDocument()
    expect(screen.getByText('environment')).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [] })
    render(<SessionHistory user={user} />)
    expect(await screen.findByText('No discussions yet')).toBeInTheDocument()
    expect(screen.getByText('Finished discussions show up here with their summary.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start a discussion' })).toHaveAttribute('href', '/discussion')
  })

  it('lists sessions as rows of one list', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({
      sessions: [summary, { ...summary, id: 's2', question_en: 'Is homework useful?' }],
    })
    render(<SessionHistory user={user} />)
    const list = await screen.findByRole('list', { name: 'Past discussions' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
  })

  it('says whether a session is open', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    vi.mocked(api.getDiscussionSession).mockResolvedValue(detail)
    render(<SessionHistory user={user} />)
    const row = await screen.findByRole('button', { name: 'Who is responsible?' })
    expect(row).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(row)

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Who is responsible?' })).toHaveAttribute('aria-expanded', 'true')
    )
  })

  it('expands a session inline with its details', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    vi.mocked(api.getDiscussionSession).mockResolvedValue(detail)
    render(<SessionHistory user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Who is responsible?' }))
    await waitFor(() => expect(screen.getByText(detail.refined_messages[0])).toBeInTheDocument())
    expect(api.getDiscussionSession).toHaveBeenCalledWith('s1')
    expect(within(answerList()).getByText('I think companies.')).toBeInTheDocument()
    expect(screen.getByText('制度を変えるべき。')).toBeInTheDocument()
    expect(screen.getByText('take responsibility for')).toBeInTheDocument()
    expect(screen.getByText(detail.naturalness_why_en)).toBeInTheDocument()
    expect(screen.getByText(detail.naturalness_fix_en)).toBeInTheDocument()
  })

  it('shows an opened session the way the summary screen shows it', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    vi.mocked(api.getDiscussionSession).mockResolvedValue(detail)
    render(<SessionHistory user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Who is responsible?' }))

    const titles = await screen.findAllByRole('heading', { level: 3 })
    expect(titles.map(t => t.textContent)).toEqual([
      'Who is responsible?',
      'Your answer, rewritten',
      'What you could not yet say in English',
      'Why it sounded unnatural',
      'Useful phrases',
    ])
    expect(screen.getByText('Full conversation')).toBeInTheDocument()
    expect(screen.getByText(/^Fix:/)).toBeInTheDocument()

    expect(screen.getAllByText('Who is responsible?')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Who is responsible?' })).toBeInTheDocument()
    expect(screen.getByText('environment')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Who is responsible?' })).toBeInTheDocument()
  })

  it('shows an error with retry when loading fails', async () => {
    vi.mocked(api.listDiscussionSessions).mockRejectedValueOnce(new Error('API error: 500'))
    render(<SessionHistory user={user} />)
    expect(await screen.findByText("Couldn't load your discussion history. Try again.")).toBeInTheDocument()
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(await screen.findByText('Who is responsible?')).toBeInTheDocument()
  })

  it('renders a legacy session that has no summary', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    vi.mocked(api.getDiscussionSession).mockResolvedValue({
      ...detail,
      refined_messages: [],
      naturalness_why_en: '',
      naturalness_fix_en: '',
      phrases: [],
    })
    render(<SessionHistory user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Who is responsible?' }))
    expect(within(await findAnswerList()).getByText('I think companies.')).toBeInTheDocument()
    expect(screen.queryByText('More natural')).not.toBeInTheDocument()
    expect(screen.queryByText('Useful phrases')).not.toBeInTheDocument()
    expect(screen.queryByText('Why it sounded unnatural')).not.toBeInTheDocument()
  })

  it('renders a session from an API that does not send refined_messages', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    const withoutRefinements = Object.fromEntries(
      Object.entries(detail).filter(([key]) => key !== 'refined_messages')
    ) as typeof detail
    expect(withoutRefinements).not.toHaveProperty('refined_messages')
    vi.mocked(api.getDiscussionSession).mockResolvedValue(withoutRefinements)
    render(<SessionHistory user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Who is responsible?' }))
    expect(within(await findAnswerList()).getByText('I think companies.')).toBeInTheDocument()
    expect(screen.getByText(detail.naturalness_why_en)).toBeInTheDocument()
    expect(screen.queryByText('More natural')).not.toBeInTheDocument()
  })

  it('shows each phrase with its meaning and example', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    vi.mocked(api.getDiscussionSession).mockResolvedValue(detail)
    render(<SessionHistory user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Who is responsible?' }))
    expect(await screen.findByText('take responsibility for')).toBeInTheDocument()
    expect(screen.getByText('to accept it is your job')).toBeInTheDocument()
    expect(screen.getByText('x')).toBeInTheDocument()
  })

  it('scopes a failed detail fetch to the session card, keeping the list visible', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    vi.mocked(api.getDiscussionSession).mockRejectedValueOnce(new Error('API error: 500'))
    render(<SessionHistory user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Who is responsible?' }))
    expect(await screen.findByText("Couldn't load this session. Try again.")).toBeInTheDocument()
    expect(screen.getByText('Who is responsible?')).toBeInTheDocument()

    vi.mocked(api.getDiscussionSession).mockResolvedValue(detail)
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(await screen.findByText(detail.refined_messages[0])).toBeInTheDocument()
  })

  it('a stale detail failure never surfaces in another session card', async () => {
    const summary2 = { ...summary, id: 's2', question_en: 'Second question?' }
    const detail2 = { ...detail, id: 's2', question_en: 'Second question?', refined_messages: ['Second summary!'] }
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary, summary2] })
    let rejectFirst: (err: Error) => void = () => {}
    vi.mocked(api.getDiscussionSession).mockImplementation(id =>
      id === 's1'
        ? new Promise((_, reject) => {
            rejectFirst = reject
          })
        : Promise.resolve(detail2)
    )
    render(<SessionHistory user={user} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Who is responsible?' }))
    fireEvent.click(screen.getByRole('button', { name: 'Second question?' }))
    await waitFor(() => expect(screen.getByText('Second summary!')).toBeInTheDocument())

    await act(async () => {
      rejectFirst(new Error('API error: 500'))
    })
    expect(screen.queryByText("Couldn't load this session. Try again.")).not.toBeInTheDocument()
    expect(screen.getByText('Second summary!')).toBeInTheDocument()
  })

  it("a stale failure does not wipe another card's visible error", async () => {
    const summary2 = { ...summary, id: 's2', question_en: 'Second question?' }
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary, summary2] })
    let rejectFirst: (err: Error) => void = () => {}
    vi.mocked(api.getDiscussionSession).mockImplementation(id =>
      id === 's1'
        ? new Promise((_, reject) => {
            rejectFirst = reject
          })
        : Promise.reject(new Error('API error: 500'))
    )
    render(<SessionHistory user={user} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Who is responsible?' }))
    fireEvent.click(screen.getByRole('button', { name: 'Second question?' }))
    expect(await screen.findByText("Couldn't load this session. Try again.")).toBeInTheDocument()

    await act(async () => {
      rejectFirst(new Error('API error: 500'))
    })
    expect(screen.getByText("Couldn't load this session. Try again.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument()
  })

  it('a superseded request for the same session cannot contradict the newer one', async () => {
    vi.mocked(api.listDiscussionSessions).mockResolvedValue({ sessions: [summary] })
    let rejectFirst: (err: Error) => void = () => {}
    vi.mocked(api.getDiscussionSession)
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectFirst = reject
          })
      )
      .mockResolvedValueOnce(detail)
    render(<SessionHistory user={user} />)
    const card = await screen.findByRole('button', { name: 'Who is responsible?' })

    fireEvent.click(card)
    fireEvent.click(card)
    fireEvent.click(card)
    await waitFor(() => expect(screen.getByText(detail.refined_messages[0])).toBeInTheDocument())

    await act(async () => {
      rejectFirst(new Error('API error: 500'))
    })
    expect(screen.queryByText("Couldn't load this session. Try again.")).not.toBeInTheDocument()
    expect(screen.getByText(detail.refined_messages[0])).toBeInTheDocument()
  })
})
