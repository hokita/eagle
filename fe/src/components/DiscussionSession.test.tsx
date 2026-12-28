import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { User } from 'firebase/auth'

vi.mock('@/lib/api', () => ({
  api: {
    getDiscussionQuestion: vi.fn(),
    discussionReply: vi.fn(),
    discussionComplete: vi.fn(),
  },
}))
vi.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }))

import { api } from '@/lib/api'
import { ApiError } from '@/lib/apiError'
import DiscussionSession from './DiscussionSession'

const user = { displayName: 'Tester', email: 't@example.com', photoURL: null } as unknown as User

const question = {
  id: 16,
  question_en: 'Who should take more responsibility for environmental problems?',
  topic: 'environment',
  level: 3,
  target_skills: ['giving opinions'],
}

const summary = {
  session_id: 's1',
  refined_messages: ["I think it's on the companies."],
  naturalness_why_en: 'You opened every turn with "I think that".',
  naturalness_fix_en: 'Vary how you start a turn.',
  phrases: [
    {
      phrase: 'take responsibility for',
      meaning_en: 'to accept that something is your job',
      example_en: 'They take responsibility for it.',
    },
  ],
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.getDiscussionQuestion).mockResolvedValue(question)
})

async function startSession() {
  render(<DiscussionSession user={user} />)
  await waitFor(() =>
    expect(screen.getByText(question.question_en)).toBeInTheDocument()
  )
}

async function answerOnce(text: string) {
  fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
}

describe('DiscussionSession', () => {
  it('shows a named loading status with no spinner while loading', () => {
    vi.mocked(api.getDiscussionQuestion).mockReturnValue(new Promise(() => {}))
    const { container } = render(<DiscussionSession user={user} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading a question')
    expect(container.querySelector('.animate-spin')).toBeNull()
  })

  it('loads a question and shows the conversation phase', async () => {
    await startSession()
    expect(screen.getByLabelText('Your answer')).toBeInTheDocument()
  })

  it('appends the AI follow-up after sending an answer', async () => {
    vi.mocked(api.discussionReply).mockResolvedValue({ done: false, message: 'Why do you think so?' })
    await startSession()
    await answerOnce('I think companies.')
    await waitFor(() => expect(screen.getByText('Why do you think so?')).toBeInTheDocument())
    expect(api.discussionReply).toHaveBeenCalledWith(16, [{ role: 'user', text: 'I think companies.' }])
  })

  it('moves to reflection when the server ends the conversation', async () => {
    vi.mocked(api.discussionReply).mockResolvedValue({ done: true, message: '' })
    await startSession()
    await answerOnce('I think companies.')
    await waitFor(() =>
      expect(screen.getByText('What else did you want to say? (in Japanese)')).toBeInTheDocument()
    )
  })

  it('summarizes the session when the reflection is submitted', async () => {
    vi.mocked(api.discussionReply).mockResolvedValue({ done: true, message: '' })
    vi.mocked(api.discussionComplete).mockResolvedValue(summary)
    await startSession()
    await answerOnce('I think companies.')
    await waitFor(() => expect(screen.getByLabelText('Japanese reflection')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Japanese reflection'), {
      target: { value: '制度を変えるべき。' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(screen.getByText(summary.refined_messages[0])).toBeInTheDocument())
    expect(screen.getByText(summary.refined_messages[0]).closest('li')).toHaveTextContent(
      'I think companies.'
    )
    expect(screen.getByText('take responsibility for')).toBeInTheDocument()
    expect(screen.getByText(summary.naturalness_why_en)).toBeInTheDocument()
    expect(screen.getByText(summary.naturalness_fix_en)).toBeInTheDocument()
    expect(api.discussionComplete).toHaveBeenCalledWith(
      16,
      [{ role: 'user', text: 'I think companies.' }],
      '制度を変えるべき。'
    )
  })

  it('shows the summary when the API sends no refined_messages', async () => {
    vi.mocked(api.discussionReply).mockResolvedValue({ done: true, message: '' })
    const withoutRefinements = Object.fromEntries(
      Object.entries(summary).filter(([key]) => key !== 'refined_messages')
    ) as typeof summary
    expect(withoutRefinements).not.toHaveProperty('refined_messages')
    vi.mocked(api.discussionComplete).mockResolvedValue(withoutRefinements)
    await startSession()
    await answerOnce('I think companies.')
    await waitFor(() => expect(screen.getByLabelText('Japanese reflection')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Japanese reflection'), { target: { value: 'あ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(screen.getByText(summary.naturalness_why_en)).toBeInTheDocument())
    const answers = screen.getByRole('region', { name: 'Your answer' })
    expect(within(answers).getByText('I think companies.')).toBeInTheDocument()
    expect(screen.queryByText('More natural')).not.toBeInTheDocument()
  })

  it('starts a new question from the summary', async () => {
    vi.mocked(api.discussionReply).mockResolvedValue({ done: true, message: '' })
    vi.mocked(api.discussionComplete).mockResolvedValue(summary)
    await startSession()
    await answerOnce('I think companies.')
    await waitFor(() => expect(screen.getByLabelText('Japanese reflection')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Japanese reflection'), { target: { value: 'あ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(screen.getByText(summary.refined_messages[0])).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    await waitFor(() => expect(screen.getByLabelText('Your answer')).toBeInTheDocument())
    expect(screen.queryByText(summary.refined_messages[0])).not.toBeInTheDocument()
  })

  it('shows an error with retry when the reply call fails', async () => {
    vi.mocked(api.discussionReply).mockRejectedValueOnce(new Error('API error: 500'))
    await startSession()
    await answerOnce('I think companies.')
    expect(await screen.findByText("Couldn't send your reply. Try again.")).toBeInTheDocument()
    vi.mocked(api.discussionReply).mockResolvedValue({ done: false, message: 'Recovered follow-up?' })
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    await waitFor(() => expect(screen.getByText('Recovered follow-up?')).toBeInTheDocument())
  })

  it('recovers via Send (not just Try Again) without creating consecutive user turns', async () => {
    vi.mocked(api.discussionReply).mockRejectedValueOnce(new Error('API error: 500'))
    await startSession()
    await answerOnce('I think companies.')
    expect(await screen.findByText("Couldn't send your reply. Try again.")).toBeInTheDocument()

    vi.mocked(api.discussionReply).mockResolvedValueOnce({ done: false, message: 'Recovered follow-up?' })
    await answerOnce('I think companies, actually.')

    await waitFor(() => expect(screen.getByText('Recovered follow-up?')).toBeInTheDocument())

    const lastCallTranscript = vi.mocked(api.discussionReply).mock.calls.at(-1)?.[1]
    expect(lastCallTranscript).toBeDefined()
    const roles = lastCallTranscript!.map(m => m.role)
    const lastTwo = roles.slice(-2)
    expect(lastTwo).not.toEqual(['user', 'user'])
    expect(lastCallTranscript).toEqual([{ role: 'user', text: 'I think companies, actually.' }])
  })

  it('clears the stale error banner when a failed summary is resubmitted', async () => {
    vi.mocked(api.discussionReply).mockResolvedValue({ done: true, message: '' })
    vi.mocked(api.discussionComplete).mockRejectedValueOnce(new Error('API error: 500'))
    await startSession()
    await answerOnce('I think companies.')
    await waitFor(() => expect(screen.getByLabelText('Japanese reflection')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Japanese reflection'), { target: { value: 'あ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText("Couldn't create your summary. Try again.")).toBeInTheDocument()

    vi.mocked(api.discussionComplete).mockResolvedValueOnce(summary)
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(screen.getByText(summary.refined_messages[0])).toBeInTheDocument())
    expect(screen.queryByText("Couldn't create your summary. Try again.")).not.toBeInTheDocument()
  })

  it('marks the Discussion link as the current page', async () => {
    await startSession()
    expect(screen.getByRole('link', { name: 'Discussion' })).toHaveAttribute('aria-current', 'page')
  })

  it('links to the discussion history from the page header', async () => {
    await startSession()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'History' })).toHaveAttribute(
      'href',
      '/discussion/history'
    )
  })

  it('shows a plain message with retry when the question fails to load', async () => {
    vi.mocked(api.getDiscussionQuestion).mockReset()
    vi.mocked(api.getDiscussionQuestion).mockRejectedValueOnce(new ApiError(500))
    render(<DiscussionSession user={user} />)
    expect(await screen.findByText("Couldn't load a question. Try again.")).toBeInTheDocument()

    vi.mocked(api.getDiscussionQuestion).mockResolvedValue(question)
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(await screen.findByText(question.question_en)).toBeInTheDocument()
  })

  it('shows a distinct message when the question bank is empty (404)', async () => {
    vi.mocked(api.getDiscussionQuestion).mockReset()
    vi.mocked(api.getDiscussionQuestion).mockRejectedValue(new ApiError(404))
    render(<DiscussionSession user={user} />)
    expect(
      await screen.findByText('No discussion questions available yet.')
    ).toBeInTheDocument()
  })
})
