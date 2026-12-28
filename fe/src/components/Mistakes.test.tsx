import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { User } from 'firebase/auth'

vi.mock('@/lib/api', () => ({
  api: {
    listMistakes: vi.fn(),
    getMistakesInsight: vi.fn(),
  },
}))
vi.mock('@/lib/firebase', () => ({ auth: { currentUser: { uid: 'test-uid' } } }))
vi.mock('firebase/auth', () => ({ signOut: vi.fn() }))

import { api } from '@/lib/api'
import Mistakes from './Mistakes'

const mockApi = api as unknown as {
  listMistakes: ReturnType<typeof vi.fn>
  getMistakesInsight: ReturnType<typeof vi.fn>
}

const fakeUser = { uid: 'test-uid', displayName: 'Jane' } as User

const oneMistake = {
  mistakes: [
    {
      sentence_id: 1,
      japanese: '時間がありません。',
      correct_answer: "I don't have time.",
      wrong_answers: [{ id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' }],
    },
  ],
}

async function renderWithMistakes() {
  mockApi.listMistakes.mockResolvedValue(oneMistake)
  mockApi.getMistakesInsight.mockResolvedValue({ insight: 'You drop do-support.' })
  render(<Mistakes user={fakeUser} />)
  await screen.findByText('時間がありません。')
  return await screen.findByText('You drop do-support.')
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  localStorage.clear()
  mockApi.getMistakesInsight.mockResolvedValue({ insight: '' })
})

describe('Mistakes', () => {
  it('shows a named loading status with no spinner while loading', () => {
    mockApi.listMistakes.mockReturnValue(new Promise(() => {}))
    const { container } = render(<Mistakes user={fakeUser} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading your mistakes')
    expect(container.querySelector('.animate-spin')).toBeNull()
  })

  it('shapes the loading placeholder like the table, three columns per row', () => {
    mockApi.listMistakes.mockReturnValue(new Promise(() => {}))
    render(<Mistakes user={fakeUser} />)
    const rows = screen.getByRole('status').querySelectorAll('li')
    expect(rows).toHaveLength(3)
    expect(rows[0].children).toHaveLength(3)
  })

  it('shows a loading state before the list resolves', () => {
    mockApi.listMistakes.mockReturnValue(new Promise(() => {}))
    render(<Mistakes user={fakeUser} />)
    expect(screen.getByText(/loading/i)).toBeInTheDocument()
  })

  it('renders each mistake with its correct answer and wrong answers', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [
        {
          sentence_id: 1,
          japanese: '時間がありません。',
          correct_answer: "I don't have time.",
          wrong_answers: [
            { id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' },
            { id: 2, incorrect_answer: 'There is no time.', created_at: '2026-01-01T00:00:00Z' },
          ],
        },
      ],
    })
    render(<Mistakes user={fakeUser} />)
    await screen.findByText('時間がありません。')
    expect(screen.getByText("I don't have time.")).toBeInTheDocument()
    expect(screen.getByText('I have no time.')).toBeInTheDocument()
    expect(screen.getByText('There is no time.')).toBeInTheDocument()
  })

  it('lays the mistakes out as a table of sentence, correct answer and your answers', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [
        {
          ...oneMistake.mistakes[0],
          wrong_answers: [
            { id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' },
            { id: 2, incorrect_answer: 'There is no time.', created_at: '2026-01-01T00:00:00Z' },
          ],
        },
      ],
    })
    render(<Mistakes user={fakeUser} />)
    const table = await screen.findByRole('table', { name: 'Sentences to review' })

    expect(within(table).getAllByRole('columnheader').map(th => th.textContent)).toEqual([
      'Sentence',
      'Correct',
      'Your answers',
    ])
    const [sentence, correct, answers] = within(table).getAllByRole('cell')
    expect(sentence).toHaveTextContent('時間がありません。')
    expect(sentence).toHaveAttribute('lang', 'ja')
    expect(correct).toHaveTextContent("I don't have time.")
    expect(within(answers).getAllByRole('listitem').map(li => li.textContent)).toEqual([
      'I have no time.',
      'There is no time.',
    ])
  })

  it('names the correct and wrong marks for screen readers', async () => {
    await renderWithMistakes()
    expect(screen.getByRole('img', { name: 'Correct answer' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Your answer' })).toBeInTheDocument()
  })

  it('shows an empty state that leads back to practice when there are no mistakes', async () => {
    mockApi.listMistakes.mockResolvedValue({ mistakes: [] })
    render(<Mistakes user={fakeUser} />)
    await screen.findByText(/no mistakes yet/i)
    expect(screen.getByText('Sentences you get wrong show up here with your past answers.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Practice a sentence' })).toHaveAttribute('href', '/')
  })

  it('shows an error state with a working retry button', async () => {
    mockApi.listMistakes.mockRejectedValueOnce(new Error('boom'))
    render(<Mistakes user={fakeUser} />)
    await screen.findByText("Couldn't load your mistakes. Try again.")
    mockApi.listMistakes.mockResolvedValueOnce({ mistakes: [] })
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    await screen.findByText(/no mistakes yet/i)
  })

  it('fetches and renders the weakness insight above the list', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [
        {
          sentence_id: 1,
          japanese: '時間がありません。',
          correct_answer: "I don't have time.",
          wrong_answers: [{ id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' }],
        },
      ],
    })
    mockApi.getMistakesInsight.mockResolvedValue({ insight: 'You often drop articles.' })
    render(<Mistakes user={fakeUser} />)
    await screen.findByText('You often drop articles.')
    expect(screen.getByText('時間がありません。')).toBeInTheDocument()
  })

  it('shows an insight loading state while the insight is pending', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [
        {
          sentence_id: 1,
          japanese: '時間がありません。',
          correct_answer: "I don't have time.",
          wrong_answers: [{ id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' }],
        },
      ],
    })
    mockApi.getMistakesInsight.mockReturnValue(new Promise(() => {}))
    render(<Mistakes user={fakeUser} />)
    await screen.findByText(/analyzing your mistakes/i)
  })

  it('renders a markdown-formatted insight as real lists and bold text', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [
        {
          sentence_id: 1,
          japanese: '時間がありません。',
          correct_answer: "I don't have time.",
          wrong_answers: [{ id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' }],
        },
      ],
    })
    mockApi.getMistakesInsight.mockResolvedValue({
      insight: 'You often drop articles.\n\n- **Articles**: remember "a" and "the".',
    })
    render(<Mistakes user={fakeUser} />)
    await screen.findByText('You often drop articles.')
    expect(within(screen.getByRole('region', { name: 'What to work on' })).getByRole('list')).toBeInTheDocument()
    expect(screen.getByText('Articles')).toBeInTheDocument()
    expect(screen.getByText('Articles').tagName).toBe('STRONG')
    expect(screen.queryByText(/\*\*Articles\*\*/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^- /)).not.toBeInTheDocument()
  })

  it('does not render links or images from the insight, even when the LLM output contains them', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [
        {
          sentence_id: 1,
          japanese: '時間がありません。',
          correct_answer: "I don't have time.",
          wrong_answers: [{ id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' }],
        },
      ],
    })
    mockApi.getMistakesInsight.mockResolvedValue({
      insight: 'You often drop articles. [click here](https://evil.example/phish) ![](https://evil.example/pixel.gif)',
    })
    render(<Mistakes user={fakeUser} />)
    await screen.findByText(/You often drop articles\./)
    expect(screen.queryByRole('link', { name: 'click here' })).not.toBeInTheDocument()
    expect(document.querySelector('img[src^="https://evil.example"]')).toBeNull()
  })

  it('shows an insight error with a working retry button', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [
        {
          sentence_id: 1,
          japanese: '時間がありません。',
          correct_answer: "I don't have time.",
          wrong_answers: [{ id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' }],
        },
      ],
    })
    mockApi.getMistakesInsight.mockRejectedValueOnce(new Error('insight boom'))
    render(<Mistakes user={fakeUser} />)
    await screen.findByText("Couldn't load the insight. Try again.")
    mockApi.getMistakesInsight.mockResolvedValueOnce({ insight: 'You often drop articles.' })
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    await screen.findByText('You often drop articles.')
  })

  it('reuses a cached insight on remount instead of calling the API again', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [
        {
          sentence_id: 1,
          japanese: '時間がありません。',
          correct_answer: "I don't have time.",
          wrong_answers: [{ id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-03T00:00:00Z' }],
        },
      ],
    })
    mockApi.getMistakesInsight.mockResolvedValue({ insight: 'You often drop articles.' })

    const { unmount } = render(<Mistakes user={fakeUser} />)
    await screen.findByText('You often drop articles.')
    expect(mockApi.getMistakesInsight).toHaveBeenCalledTimes(1)
    unmount()

    render(<Mistakes user={fakeUser} />)
    await screen.findByText('You often drop articles.')
    expect(mockApi.getMistakesInsight).toHaveBeenCalledTimes(1)
  })

  it('does not reuse a cached insight when the mistake history has changed since it was cached', async () => {
    mockApi.listMistakes
      .mockResolvedValueOnce({
        mistakes: [
          {
            sentence_id: 1,
            japanese: '時間がありません。',
            correct_answer: "I don't have time.",
            wrong_answers: [{ id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-01T00:00:00Z' }],
          },
        ],
      })
      .mockResolvedValueOnce({
        mistakes: [
          {
            sentence_id: 1,
            japanese: '時間がありません。',
            correct_answer: "I don't have time.",
            wrong_answers: [
              { id: 2, incorrect_answer: 'There is no time.', created_at: '2026-01-02T00:00:00Z' },
              { id: 1, incorrect_answer: 'I have no time.', created_at: '2026-01-01T00:00:00Z' },
            ],
          },
        ],
      })
    mockApi.getMistakesInsight
      .mockResolvedValueOnce({ insight: 'First insight.' })
      .mockResolvedValueOnce({ insight: 'Updated insight after a new mistake.' })

    const { unmount } = render(<Mistakes user={fakeUser} />)
    await screen.findByText('First insight.')
    expect(mockApi.getMistakesInsight).toHaveBeenCalledTimes(1)
    unmount()

    render(<Mistakes user={fakeUser} />)
    await screen.findByText('Updated insight after a new mistake.')
    expect(mockApi.getMistakesInsight).toHaveBeenCalledTimes(2)
  })

  it('does not fetch an insight when there are no mistakes', async () => {
    mockApi.listMistakes.mockResolvedValue({ mistakes: [] })
    render(<Mistakes user={fakeUser} />)
    await screen.findByText(/no mistakes yet/i)
    expect(mockApi.getMistakesInsight).not.toHaveBeenCalled()
  })
})

describe('headings', () => {
  it('heads the list with how many sentences there are to review', async () => {
    await renderWithMistakes()
    expect(screen.getByRole('heading', { name: '1 sentence to review' })).toBeInTheDocument()
  })

  it('counts several sentences in the plural', async () => {
    mockApi.listMistakes.mockResolvedValue({
      mistakes: [oneMistake.mistakes[0], { ...oneMistake.mistakes[0], sentence_id: 2, japanese: '別の文です。' }],
    })
    render(<Mistakes user={fakeUser} />)
    expect(await screen.findByRole('heading', { name: '2 sentences to review' })).toBeInTheDocument()
  })

  it('titles the insight by what to do with it', async () => {
    await renderWithMistakes()
    expect(screen.getByRole('heading', { name: 'What to work on' })).toBeInTheDocument()
    expect(screen.queryByText('Weakness Insight')).not.toBeInTheDocument()
  })
})

describe('header and settings', () => {
  it('renders the shared header with Mistakes marked as the current page', async () => {
    await renderWithMistakes()

    expect(screen.getByRole('link', { name: 'Eagle' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Mistakes' })).toHaveAttribute('aria-current', 'page')
  })

  it('has no inline language toggle inside the insight card', async () => {
    await renderWithMistakes()

    expect(screen.queryByRole('tab', { name: 'EN' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'EN' })).not.toBeInTheDocument()
  })

  it('reloads the insight in the new language when settings change it', async () => {
    await renderWithMistakes()
    await screen.findByText('You drop do-support.')

    mockApi.getMistakesInsight.mockResolvedValue({ insight: '弱点の説明' })
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))

    expect(await screen.findByText('弱点の説明')).toBeInTheDocument()
    expect(localStorage.getItem('eagle:explainLanguage')).toBe('ja')
  })

  it('uses the stored language for the first insight request', async () => {
    localStorage.setItem('eagle:explainLanguage', 'ja')
    await renderWithMistakes()

    await waitFor(() => expect(mockApi.getMistakesInsight).toHaveBeenCalledWith('ja'))
  })

  it('does not let a stale insight request overwrite a newer language change', async () => {
    mockApi.listMistakes.mockResolvedValue(oneMistake)

    let resolveStale: (value: unknown) => void = () => {}
    mockApi.getMistakesInsight.mockImplementationOnce(
      () => new Promise(resolve => { resolveStale = resolve })
    )
    render(<Mistakes user={fakeUser} />)
    await screen.findByText('時間がありません。')
    await screen.findByText(/analyzing your mistakes/i)

    mockApi.getMistakesInsight.mockResolvedValueOnce({ insight: '日本語の説明' })
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))
    await screen.findByText('日本語の説明')

    resolveStale({ insight: 'Stale English insight' })

    await waitFor(() =>
      expect(screen.queryByText('Stale English insight')).not.toBeInTheDocument()
    )
    expect(screen.getByText('日本語の説明')).toBeInTheDocument()
  })

  it('clears the loading state when a cached insight supersedes an in-flight request', async () => {
    mockApi.listMistakes.mockResolvedValue(oneMistake)

    mockApi.getMistakesInsight.mockResolvedValueOnce({ insight: 'English insight' })
    render(<Mistakes user={fakeUser} />)
    await screen.findByText('English insight')

    let resolveJapanese: (value: unknown) => void = () => {}
    mockApi.getMistakesInsight.mockImplementationOnce(
      () => new Promise(resolve => { resolveJapanese = resolve })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))
    await screen.findByText(/analyzing your mistakes/i)

    fireEvent.click(screen.getByRole('tab', { name: 'English' }))

    expect(await screen.findByText('English insight')).toBeInTheDocument()
    expect(screen.queryByText(/analyzing your mistakes/i)).not.toBeInTheDocument()

    resolveJapanese({ insight: 'Japanese insight' })

    await waitFor(() =>
      expect(screen.queryByText('Japanese insight')).not.toBeInTheDocument()
    )
    expect(screen.queryByText(/analyzing your mistakes/i)).not.toBeInTheDocument()
    expect(screen.getByText('English insight')).toBeInTheDocument()
  })
})
