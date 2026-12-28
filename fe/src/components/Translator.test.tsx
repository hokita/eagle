import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { User } from 'firebase/auth'

vi.mock('@/lib/firebase', () => ({ auth: {} }))
vi.mock('firebase/auth', () => ({ signOut: vi.fn() }))
vi.mock('@/lib/speech', () => ({ speakJapanese: vi.fn() }))

vi.mock('@/lib/api', () => ({
  api: {
    getRandomSentence: vi.fn(),
    checkAnswer: vi.fn(),
    explainAnswer: vi.fn(),
    askFollowUp: vi.fn(),
    reportSentence: vi.fn(),
    savePhrase: vi.fn(),
  },
}))

import { api, type AnswerHistory } from '@/lib/api'
import Translator from './Translator'
import { answerRow } from '@/test-helpers'

const mockApi = api as unknown as {
  getRandomSentence: ReturnType<typeof vi.fn>
  checkAnswer: ReturnType<typeof vi.fn>
  explainAnswer: ReturnType<typeof vi.fn>
  askFollowUp: ReturnType<typeof vi.fn>
  reportSentence: ReturnType<typeof vi.fn>
  savePhrase: ReturnType<typeof vi.fn>
}

const fakeUser = { uid: 'u1', displayName: 'Jane' } as User

const fakeSentence = {
  id: 1,
  japanese: '時間がありません。',
  english: "I don't have time.",
  page: '12',
  level: 2,
  correct_count: 0,
  incorrect_count: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  mockApi.getRandomSentence.mockResolvedValue(fakeSentence)
})

const HINT =
  'Check your translation to see the correction, an explanation and your earlier attempts here.'

async function renderAndLoad() {
  render(<Translator user={fakeUser} />)
  await screen.findByText(fakeSentence.japanese)
}

describe('answering phase', () => {
  it('shows a named loading status with no spinner while loading', () => {
    mockApi.getRandomSentence.mockReturnValue(new Promise(() => {}))
    const { container } = render(<Translator user={fakeUser} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading a sentence')
    expect(container.querySelector('.animate-spin')).toBeNull()
  })

  it('keeps the correction pane in place while the sentence loads', () => {
    mockApi.getRandomSentence.mockReturnValue(new Promise(() => {}))
    render(<Translator user={fakeUser} />)
    expect(screen.getByText(HINT)).toBeInTheDocument()
  })

  it('fetches a sentence with no level filter on mount', async () => {
    await renderAndLoad()
    expect(mockApi.getRandomSentence).toHaveBeenCalledWith(undefined)
  })

  it('shows the input and no review affordances', async () => {
    await renderAndLoad()

    expect(screen.getByLabelText('Your English translation')).toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByText(/^Not quite/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next sentence' })).not.toBeInTheDocument()
  })

  it('says where the correction will appear before anything is checked', async () => {
    await renderAndLoad()
    expect(screen.getByText(HINT)).toBeInTheDocument()
  })

  it('asks for the English sentence in the empty box', async () => {
    await renderAndLoad()
    expect(screen.getByLabelText('Your English translation')).toHaveAttribute(
      'placeholder',
      'Type the English sentence',
    )
  })

  it('disables Check translation until something is typed', async () => {
    await renderAndLoad()

    expect(screen.getByRole('button', { name: 'Check translation' })).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: 'I have no time.' },
    })

    expect(screen.getByRole('button', { name: 'Check translation' })).toBeEnabled()
  })

  it('capitalizes the first letter on blur', async () => {
    await renderAndLoad()
    const input = screen.getByLabelText('Your English translation')

    fireEvent.change(input, { target: { value: 'i have no time.' } })
    fireEvent.blur(input)

    expect(input).toHaveValue('I have no time.')
  })

  it('keeps the typed answer and retries the check when checking fails', async () => {
    mockApi.checkAnswer.mockRejectedValueOnce(new Error('API error: 500'))
    await renderAndLoad()
    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: 'I have no time.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))

    expect(await screen.findByText("Couldn't check your answer. Try again.")).toBeInTheDocument()
    expect(screen.getByLabelText('Your English translation')).toHaveValue('I have no time.')
    expect(screen.getByText(fakeSentence.japanese)).toBeInTheDocument()

    mockApi.checkAnswer.mockResolvedValueOnce({
      is_correct: true,
      correct_answer: fakeSentence.english,
      histories: [],
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))

    expect(await screen.findByRole('button', { name: 'Next sentence' })).toBeInTheDocument()
    expect(screen.queryByText("Couldn't check your answer. Try again.")).not.toBeInTheDocument()
    expect(mockApi.getRandomSentence).toHaveBeenCalledTimes(1)
  })

  it('submits on Ctrl+Enter', async () => {
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: false,
      correct_answer: fakeSentence.english,
      histories: [],
    })
    await renderAndLoad()
    const input = screen.getByLabelText('Your English translation')

    fireEvent.change(input, { target: { value: 'I have no time.' } })
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true })

    await waitFor(() => expect(mockApi.checkAnswer).toHaveBeenCalledWith(1, 'I have no time.'))
  })

  it('shows an error with a retry when the sentence fails to load', async () => {
    mockApi.getRandomSentence.mockRejectedValue(new Error('boom'))
    render(<Translator user={fakeUser} />)

    expect(await screen.findByText("Couldn't load a sentence. Try again.")).toBeInTheDocument()
    expect(screen.queryByText('boom')).not.toBeInTheDocument()

    mockApi.getRandomSentence.mockResolvedValue(fakeSentence)
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))

    expect(await screen.findByText(fakeSentence.japanese)).toBeInTheDocument()
  })

  it('loads one sentence on mount and does not refetch when the levels change', async () => {
    localStorage.setItem('eagle:selectedLevels', JSON.stringify([3]))
    await renderAndLoad()
    expect(mockApi.getRandomSentence).toHaveBeenCalledTimes(1)
    expect(mockApi.getRandomSentence).toHaveBeenCalledWith([3])

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Level 5' }))

    await waitFor(() => expect(mockApi.getRandomSentence).toHaveBeenLastCalledWith([3, 5]))
    await screen.findByText(fakeSentence.japanese)
    expect(mockApi.getRandomSentence).toHaveBeenCalledTimes(2)
  })

  it('ignores a stale sentence response that resolves after a newer request', async () => {
    await renderAndLoad()

    let resolveStale: (value: unknown) => void = () => {}
    mockApi.getRandomSentence.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveStale = resolve
        }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Level 1' }))

    mockApi.getRandomSentence.mockResolvedValueOnce({
      ...fakeSentence,
      id: 9,
      japanese: '新しい文',
    })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Level 2' }))
    await screen.findByText('新しい文')

    resolveStale({ ...fakeSentence, id: 5, japanese: '古い文' })

    await waitFor(() => expect(screen.queryByText('古い文')).not.toBeInTheDocument())
    expect(screen.getByText('新しい文')).toBeInTheDocument()
  })
})

describe('settings', () => {
  it('opens the settings sheet from the Settings button', async () => {
    await renderAndLoad()

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument()
  })

  it('shows every level checked by default', async () => {
    await renderAndLoad()

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    for (const n of [1, 2, 3, 4, 5]) {
      expect(screen.getByRole('checkbox', { name: `Level ${n}` })).toBeChecked()
    }
  })

  it('narrows the filter, refetches and persists', async () => {
    await renderAndLoad()

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Level 5' }))

    await waitFor(() => expect(mockApi.getRandomSentence).toHaveBeenLastCalledWith([1, 2, 3, 4]))
    expect(localStorage.getItem('eagle:selectedLevels')).toBe('[1,2,3,4]')
  })

  it('restores a persisted level selection on mount', async () => {
    localStorage.setItem('eagle:selectedLevels', JSON.stringify([3]))
    await renderAndLoad()

    expect(mockApi.getRandomSentence).toHaveBeenCalledWith([3])
  })

  it('persists the AI language', async () => {
    await renderAndLoad()

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))

    expect(localStorage.getItem('eagle:explainLanguage')).toBe('ja')
  })

  it('resets an in-progress answer when a level is toggled', async () => {
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: false,
      correct_answer: fakeSentence.english,
      histories: [],
    })
    await renderAndLoad()
    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: 'I have no time.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))
    await screen.findByText(/^Not quite/)

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Level 5' }))

    await waitFor(() =>
      expect(screen.queryByText(/^Not quite/)).not.toBeInTheDocument(),
    )
    expect(await screen.findByLabelText('Your English translation')).toHaveValue('')
  })
})

describe('navigation', () => {
  it('links to the mistakes page', async () => {
    await renderAndLoad()
    expect(screen.getByRole('link', { name: 'Mistakes' })).toHaveAttribute('href', '/mistakes')
  })

  it('marks Translate as the current page', async () => {
    await renderAndLoad()
    expect(screen.getByRole('link', { name: 'Translate' })).toHaveAttribute('aria-current', 'page')
  })
})

describe('review phase', () => {
  async function answerIncorrectly(histories: AnswerHistory[] = []) {
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: false,
      correct_answer: fakeSentence.english,
      histories,
    })
    await renderAndLoad()
    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: 'I have no time.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))
    await screen.findByText(/^Not quite/)
  }

  it('keeps the answer on screen, read-only, beside the review', async () => {
    await answerIncorrectly()

    const input = screen.getByLabelText('Your English translation')
    expect(input).toHaveValue('I have no time.')
    expect(input).toHaveAttribute('readonly')
    expect(answerRow(fakeSentence.english)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next sentence' })).toBeInTheDocument()
  })

  it('does not check again on Ctrl+Enter once checked', async () => {
    await answerIncorrectly()

    fireEvent.keyDown(screen.getByLabelText('Your English translation'), { key: 'Enter', ctrlKey: true })

    expect(mockApi.checkAnswer).toHaveBeenCalledTimes(1)
  })

  it('leaves the checked answer as written on blur', async () => {
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: false,
      correct_answer: fakeSentence.english,
      histories: [],
    })
    await renderAndLoad()
    const input = screen.getByLabelText('Your English translation')
    fireEvent.change(input, { target: { value: 'i have no time.' } })
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true })
    await screen.findByText(/^Not quite/)

    fireEvent.blur(input)

    expect(answerRow('i have no time.')).toBeInTheDocument()
  })

  it('replaces the hint with the review once checked', async () => {
    await answerIncorrectly()
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
  })

  it('increments the incorrect counter', async () => {
    await answerIncorrectly()
    expect(screen.getByText(/^Incorrect 1$/)).toBeInTheDocument()
  })

  it('shows the correct verdict and no Explain affordance when right', async () => {
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: true,
      correct_answer: fakeSentence.english,
      histories: [],
    })
    await renderAndLoad()
    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: fakeSentence.english },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))

    expect(await screen.findByText('Correct')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Explain' })).not.toBeInTheDocument()
    expect(screen.getByText(/^Correct 1$/)).toBeInTheDocument()
  })

  it('lists previous attempts alongside the answer, with no tab to open', async () => {
    await answerIncorrectly([
      { id: 1, incorrect_answer: 'There is no time.', created_at: '2026-01-01T00:00:00Z' },
    ])

    expect(answerRow('There is no time.')).toBeInTheDocument()
    expect(answerRow(fakeSentence.english)).toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })

  it('fetches the explanation when Explain is pressed, and shows it beside the answer', async () => {
    mockApi.explainAnswer.mockResolvedValue({ explanation: 'Prefer **do-support**.' })
    await answerIncorrectly()

    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))

    await waitFor(() =>
      expect(mockApi.explainAnswer).toHaveBeenCalledWith(1, 'I have no time.', 'en'),
    )
    expect(await screen.findByText('do-support')).toBeInTheDocument()
    expect(answerRow(fakeSentence.english)).toBeInTheDocument()
  })

  it('fetches in the stored language', async () => {
    localStorage.setItem('eagle:explainLanguage', 'ja')
    mockApi.explainAnswer.mockResolvedValue({ explanation: '説明' })
    await answerIncorrectly()

    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))

    await waitFor(() =>
      expect(mockApi.explainAnswer).toHaveBeenCalledWith(1, 'I have no time.', 'ja'),
    )
  })

  it('does not fetch an explanation until Explain is pressed', async () => {
    await answerIncorrectly()

    expect(screen.getByRole('button', { name: 'Explain' })).toBeInTheDocument()
    expect(mockApi.explainAnswer).not.toHaveBeenCalled()
  })

  it('retires the Explain button once the explanation is on screen', async () => {
    mockApi.explainAnswer.mockResolvedValue({ explanation: 'Once.' })
    await answerIncorrectly()

    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))
    await screen.findByText('Once.')

    expect(screen.queryByRole('button', { name: 'Explain' })).not.toBeInTheDocument()
    expect(mockApi.explainAnswer).toHaveBeenCalledTimes(1)
  })

  it('re-fetches in the new language when the setting changes after explaining', async () => {
    mockApi.explainAnswer.mockResolvedValue({ explanation: 'English text' })
    await answerIncorrectly()
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))
    await screen.findByText('English text')

    mockApi.explainAnswer.mockResolvedValue({ explanation: '日本語のテキスト' })
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))

    expect(await screen.findByText('日本語のテキスト')).toBeInTheDocument()
  })

  it('refetches in the new language when the setting changes while an explanation is in flight, and never renders the superseded response', async () => {
    let resolveStale: (value: unknown) => void = () => {}
    mockApi.explainAnswer.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveStale = resolve
        }),
    )
    await answerIncorrectly()
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))
    await waitFor(() => expect(mockApi.explainAnswer).toHaveBeenCalledTimes(1))

    mockApi.explainAnswer.mockResolvedValueOnce({ explanation: '日本語のテキスト' })
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))

    expect(await screen.findByText('日本語のテキスト')).toBeInTheDocument()
    await waitFor(() => expect(mockApi.explainAnswer).toHaveBeenCalledTimes(2))
    expect(mockApi.explainAnswer).toHaveBeenLastCalledWith(1, 'I have no time.', 'ja')

    await act(async () => {
      resolveStale({ explanation: 'Stale English explanation' })
      await Promise.resolve()
    })

    expect(screen.queryByText('Stale English explanation')).not.toBeInTheDocument()
    expect(screen.getByText('日本語のテキスト')).toBeInTheDocument()
  })

  it('does not call explainAnswer when the language changes before explaining', async () => {
    await answerIncorrectly()

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))

    expect(mockApi.explainAnswer).not.toHaveBeenCalled()
  })

  it('shows an explain error with a working retry', async () => {
    mockApi.explainAnswer.mockRejectedValue(new Error('Explain failed'))
    await answerIncorrectly()

    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))
    expect(await screen.findByText("Couldn't load the explanation. Try again.")).toBeInTheDocument()

    mockApi.explainAnswer.mockResolvedValue({ explanation: 'Recovered.' })
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))

    expect(await screen.findByText('Recovered.')).toBeInTheDocument()
  })

  it('discards an explanation superseded by moving to the next sentence', async () => {
    let resolveStale: (value: unknown) => void = () => {}
    mockApi.explainAnswer.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveStale = resolve
        }),
    )
    await answerIncorrectly()
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))

    fireEvent.click(screen.getByRole('button', { name: 'Next sentence' }))
    await screen.findByLabelText('Your English translation')

    resolveStale({ explanation: 'Stale explanation' })

    await waitFor(() => expect(screen.queryByText('Stale explanation')).not.toBeInTheDocument())
  })

  it("does not skip the fetch or leak a stale explanation into the next sentence's explanation", async () => {
    const secondSentence = {
      ...fakeSentence,
      id: 2,
      japanese: '二番目の文です。',
      english: 'This is the second sentence.',
    }

    let resolveFirstExplain: (value: unknown) => void = () => {}
    mockApi.explainAnswer.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveFirstExplain = resolve
        }),
    )
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: false,
      correct_answer: fakeSentence.english,
      histories: [],
    })

    await renderAndLoad()
    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: 'I have no time.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))
    await screen.findByText(/^Not quite/)
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))
    await waitFor(() => expect(mockApi.explainAnswer).toHaveBeenCalledTimes(1))

    mockApi.getRandomSentence.mockResolvedValueOnce(secondSentence)
    fireEvent.click(screen.getByRole('button', { name: 'Next sentence' }))
    await screen.findByText(secondSentence.japanese)

    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: 'Some other answer.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))
    await screen.findByText(/^Not quite/)

    mockApi.explainAnswer.mockResolvedValue({ explanation: 'Second sentence explanation' })
    await act(async () => {
      resolveFirstExplain({ explanation: 'Stale explanation from sentence one' })
      await Promise.resolve()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))

    await waitFor(() =>
      expect(mockApi.explainAnswer).toHaveBeenCalledWith(2, 'Some other answer.', 'en'),
    )
    expect(await screen.findByText('Second sentence explanation')).toBeInTheDocument()
    expect(screen.queryByText('Stale explanation from sentence one')).not.toBeInTheDocument()
  })

  it('reports the sentence and acknowledges it', async () => {
    mockApi.reportSentence.mockResolvedValue(undefined)
    await answerIncorrectly()

    fireEvent.click(screen.getByRole('button', { name: 'Report a problem' }))

    expect(await screen.findByRole('button', { name: 'Reported' })).toBeInTheDocument()
    expect(mockApi.reportSentence).toHaveBeenCalledWith(1)
  })

  it('stays on the review and lets the user report again when reporting fails', async () => {
    mockApi.reportSentence.mockRejectedValueOnce(new Error('API error: 500'))
    await answerIncorrectly()

    fireEvent.click(screen.getByRole('button', { name: 'Report a problem' }))

    expect(await screen.findByText("Couldn't report this sentence. Try again.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next sentence' })).toBeInTheDocument()

    mockApi.reportSentence.mockResolvedValueOnce(undefined)
    fireEvent.click(screen.getByRole('button', { name: 'Report a problem' }))

    expect(await screen.findByRole('button', { name: 'Reported' })).toBeInTheDocument()
    expect(screen.queryByText("Couldn't report this sentence. Try again.")).not.toBeInTheDocument()
  })

  it('resets to the answering phase on Next sentence', async () => {
    await answerIncorrectly()

    fireEvent.click(screen.getByRole('button', { name: 'Next sentence' }))

    expect(await screen.findByLabelText('Your English translation')).toHaveValue('')
    expect(screen.queryByText(/^Not quite/)).not.toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })
})

describe('saving a phrase', () => {
  it('has no phrase form before the answer is checked', async () => {
    await renderAndLoad()
    expect(screen.queryByRole('button', { name: 'Save phrase' })).not.toBeInTheDocument()
  })

  it('offers the phrase form once the answer is checked, saving against the sentence', async () => {
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: true,
      correct_answer: fakeSentence.english,
      histories: [],
    })
    mockApi.savePhrase.mockResolvedValue({
      id: 'p1',
      phrase: "don't have time",
      meaning: 'too busy to do something',
      examples: ["Sorry, I don't have time today."],
      created_at: '2026-11-01T00:00:00Z',
    })
    await renderAndLoad()
    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: fakeSentence.english },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))
    await screen.findByText('Correct')

    fireEvent.change(screen.getByLabelText('Phrase'), { target: { value: "don't have time" } })
    fireEvent.click(screen.getByRole('button', { name: 'Save phrase' }))

    expect(mockApi.savePhrase).toHaveBeenCalledWith(fakeSentence.id, "don't have time")
    expect(await screen.findByRole('list', { name: 'Saved phrases' })).toHaveTextContent(
      "don't have time",
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next sentence' }))
    await screen.findByLabelText('Your English translation')
    expect(screen.queryByRole('list', { name: 'Saved phrases' })).not.toBeInTheDocument()
  })
})

describe('follow-up questions', () => {
  const QUESTION_BOX = 'Your question about this explanation'

  async function explain(explanation = 'Prefer do-support.') {
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: false,
      correct_answer: fakeSentence.english,
      histories: [],
    })
    await renderAndLoad()
    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: 'I have no time.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))
    await screen.findByText(/^Not quite/)

    mockApi.explainAnswer.mockResolvedValue({ explanation })
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }))
    await screen.findByText(explanation)
  }

  async function ask(question: string) {
    fireEvent.change(screen.getByLabelText(QUESTION_BOX), { target: { value: question } })
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
  }

  it('sends the question with the explanation it is about, and shows the answer', async () => {
    await explain()
    mockApi.askFollowUp.mockResolvedValue({ answer: 'Because English negates the verb.' })

    await ask('Why is that?')

    await waitFor(() =>
      expect(mockApi.askFollowUp).toHaveBeenCalledWith(
        1,
        'I have no time.',
        'en',
        'Prefer do-support.',
        [],
        'Why is that?',
      ),
    )
    expect(await screen.findByText('Because English negates the verb.')).toBeInTheDocument()
  })

  it('sends the thread so far with the next question', async () => {
    await explain()
    mockApi.askFollowUp.mockResolvedValue({ answer: 'First answer.' })
    await ask('First question?')
    await screen.findByText('First answer.')

    mockApi.askFollowUp.mockResolvedValue({ answer: 'Second answer.' })
    await ask('Second question?')

    await waitFor(() =>
      expect(mockApi.askFollowUp).toHaveBeenLastCalledWith(
        1,
        'I have no time.',
        'en',
        'Prefer do-support.',
        [{ question: 'First question?', answer: 'First answer.' }],
        'Second question?',
      ),
    )
    expect(await screen.findByText('Second answer.')).toBeInTheDocument()
    expect(screen.getByText('First answer.')).toBeInTheDocument()
  })

  it('sends only the most recent turns once the thread gets long', async () => {
    await explain()
    for (let i = 1; i <= 6; i++) {
      mockApi.askFollowUp.mockResolvedValue({ answer: `Answer ${i}.` })
      await ask(`Question ${i}?`)
      await screen.findByText(`Answer ${i}.`)
    }

    mockApi.askFollowUp.mockResolvedValue({ answer: 'Answer 7.' })
    await ask('Question 7?')

    await waitFor(() => expect(mockApi.askFollowUp).toHaveBeenCalledTimes(7))
    const sentHistory = mockApi.askFollowUp.mock.calls[6][4]
    expect(sentHistory).toHaveLength(5)
    expect(sentHistory[0]).toEqual({ question: 'Question 2?', answer: 'Answer 2.' })
    expect(await screen.findByText('Answer 1.')).toBeInTheDocument()
  })

  it('asks in the language the explanation was written in', async () => {
    localStorage.setItem('eagle:explainLanguage', 'ja')
    await explain('説明')
    mockApi.askFollowUp.mockResolvedValue({ answer: '答え' })

    await ask('なぜですか？')

    await waitFor(() =>
      expect(mockApi.askFollowUp).toHaveBeenCalledWith(
        1,
        'I have no time.',
        'ja',
        '説明',
        [],
        'なぜですか？',
      ),
    )
  })

  it('shows an error when the answer fails, leaving the question askable again', async () => {
    await explain()
    mockApi.askFollowUp.mockRejectedValue(new Error('Follow-up failed'))

    await ask('Why is that?')

    expect(await screen.findByText("Couldn't answer your question. Try again.")).toBeInTheDocument()

    mockApi.askFollowUp.mockResolvedValue({ answer: 'Recovered.' })
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }))

    expect(await screen.findByText('Recovered.')).toBeInTheDocument()
  })

  it('clears the thread when the explanation is re-fetched in the other language', async () => {
    await explain()
    mockApi.askFollowUp.mockResolvedValue({ answer: 'English answer.' })
    await ask('Why?')
    await screen.findByText('English answer.')

    mockApi.explainAnswer.mockResolvedValue({ explanation: '日本語の説明' })
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))

    expect(await screen.findByText('日本語の説明')).toBeInTheDocument()
    expect(screen.queryByText('English answer.')).not.toBeInTheDocument()
    expect(screen.queryByText('Why?')).not.toBeInTheDocument()
  })

  it('never lands an answer from a superseded explanation under the new one', async () => {
    await explain()
    let resolveStale: (value: unknown) => void = () => {}
    mockApi.askFollowUp.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveStale = resolve
        }),
    )
    await ask('Why?')
    await waitFor(() => expect(mockApi.askFollowUp).toHaveBeenCalledTimes(1))

    mockApi.explainAnswer.mockResolvedValue({ explanation: '日本語の説明' })
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('tab', { name: '日本語' }))
    await screen.findByText('日本語の説明')

    await act(async () => {
      resolveStale({ answer: 'Stale answer.' })
      await Promise.resolve()
    })

    expect(screen.queryByText('Stale answer.')).not.toBeInTheDocument()
  })

  it('has nothing to ask about until the explanation is on screen', async () => {
    mockApi.checkAnswer.mockResolvedValue({
      is_correct: false,
      correct_answer: fakeSentence.english,
      histories: [],
    })
    await renderAndLoad()
    fireEvent.change(screen.getByLabelText('Your English translation'), {
      target: { value: 'I have no time.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check translation' }))
    await screen.findByText(/^Not quite/)

    expect(screen.queryByLabelText(QUESTION_BOX)).not.toBeInTheDocument()
    expect(mockApi.askFollowUp).not.toHaveBeenCalled()
  })
})
