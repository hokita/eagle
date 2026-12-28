'use client'

import { Fragment, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Check, X } from 'lucide-react'
import { Section } from '@/components/ui/section'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { AnswerHistory, FollowUpTurn } from '@/lib/api'
import { diffWords, type DiffWord, type WordDiff } from '@/lib/diffWords'
import { SECTION_LABEL } from '@/components/ui/section-label'

const explanationMarkdownComponents = {
  p: (props: React.ComponentPropsWithoutRef<'p'>) => (
    <p className="mb-2 whitespace-pre-line last:mb-0" {...props} />
  ),
  ul: (props: React.ComponentPropsWithoutRef<'ul'>) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0" {...props} />
  ),
  ol: (props: React.ComponentPropsWithoutRef<'ol'>) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0" {...props} />
  ),
  li: (props: React.ComponentPropsWithoutRef<'li'>) => <li {...props} />,
  strong: (props: React.ComponentPropsWithoutRef<'strong'>) => (
    <strong className="font-semibold text-foreground" {...props} />
  ),
}

interface ReviewPanelProps {
  feedback: 'correct' | 'incorrect'
  userAnswer: string
  correctAnswer: string
  histories: AnswerHistory[]
  explanation: string | null
  explaining: boolean
  explainError: string | null
  onExplain: () => void
  followUps: FollowUpTurn[]
  asking: boolean
  askError: string | null
  onAsk: (question: string) => void
}

const MAX_QUESTION_LENGTH = 500

const CHANGED = 'rounded-md px-0.5 font-bold'
const WRONG_WORD = `${CHANGED} bg-destructive-subtle-border text-destructive-subtle-foreground line-through`
const RIGHT_WORD = `${CHANGED} bg-success-subtle-border text-success-subtle-foreground`

function differingWordCount({ user, correct }: WordDiff): number {
  const changed = (words: DiffWord[]) => words.filter(word => word.changed).length
  return Math.max(changed(user), changed(correct))
}

function incorrectVerdict(diff: WordDiff): string {
  const count = differingWordCount(diff)
  if (count === 0) return 'Not quite'
  return count === 1 ? 'Not quite: 1 word differs' : `Not quite: ${count} words differ`
}

function DiffSentence({ words, wordClassName }: { words: DiffWord[]; wordClassName: string }) {
  return (
    <>
      {words.map((word, index) => (
        <Fragment key={index}>
          {index > 0 ? ' ' : ''}
          {word.changed ? <mark className={wordClassName}>{word.text}</mark> : word.text}
        </Fragment>
      ))}
    </>
  )
}

function ModelMarkdown({ children }: { children: string }) {
  return (
    <ReactMarkdown components={explanationMarkdownComponents} disallowedElements={['a', 'img']}>
      {children}
    </ReactMarkdown>
  )
}

function FollowUpThread({
  followUps,
  asking,
  askError,
  onAsk,
}: Pick<ReviewPanelProps, 'followUps' | 'asking' | 'askError' | 'onAsk'>) {
  const [draft, setDraft] = useState('')
  const [answered, setAnswered] = useState(followUps.length)
  const question = draft.trim()

  if (followUps.length !== answered) {
    setAnswered(followUps.length)
    setDraft('')
  }

  const ask = () => {
    if (question && !asking) onAsk(question)
  }

  return (
    <div className="mt-3 space-y-2">
      {followUps.map((turn, index) => (
        <div key={index} className="space-y-2">
          <div className="text-right">
            <span className="inline-block rounded-md bg-foreground px-3 py-2 text-left text-background">
              {turn.question}
            </span>
          </div>
          <ModelMarkdown>{turn.answer}</ModelMarkdown>
        </div>
      ))}
      {asking && <p className="text-muted-foreground">Answering...</p>}
      {!asking && askError && <p className="text-destructive">{askError}</p>}
      <form
        className="space-y-2"
        onSubmit={e => {
          e.preventDefault()
          ask()
        }}
      >
        <Textarea
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="Ask about this explanation"
          maxLength={MAX_QUESTION_LENGTH}
          disabled={asking}
          onKeyDown={e => {
            if (e.key === 'Enter' && e.ctrlKey) {
              e.preventDefault()
              ask()
            }
          }}
          aria-label="Your question about this explanation"
        />
        <Button type="submit" variant="outline" size="sm" disabled={!question || asking}>
          {asking ? 'Asking...' : 'Ask'}
        </Button>
      </form>
    </div>
  )
}

export default function ReviewPanel({
  feedback,
  userAnswer,
  correctAnswer,
  histories,
  explanation,
  explaining,
  explainError,
  onExplain,
  followUps,
  asking,
  askError,
  onAsk,
}: ReviewPanelProps) {
  const correct = feedback === 'correct'
  const explainIdle = !explaining && !explainError && !explanation
  const diff = useMemo(() => diffWords(userAnswer, correctAnswer), [userAnswer, correctAnswer])
  const historyDiffs = useMemo(
    () =>
      histories.map(history => ({
        id: history.id,
        words: diffWords(history.incorrect_answer, correctAnswer).user,
      })),
    [histories, correctAnswer],
  )

  return (
    <>
      <Section className="space-y-3">
        <p
          role="status"
          className={`flex items-center gap-2 text-xl font-semibold ${correct ? 'text-success-subtle-foreground' : 'text-destructive-subtle-foreground'}`}
        >
          {correct ? <Check className="h-5 w-5" aria-hidden="true" /> : <X className="h-5 w-5" aria-hidden="true" />}
          {correct ? 'Correct' : incorrectVerdict(diff)}
        </p>
        <div className="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2">
          {!correct && (
            <>
              <div className={SECTION_LABEL}>You wrote</div>
              <p>
                <DiffSentence words={diff.user} wordClassName={WRONG_WORD} />
              </p>
              <div className={SECTION_LABEL}>Correct</div>
            </>
          )}
          <p className={correct ? 'col-span-2' : undefined}>
            {correct ? correctAnswer : <DiffSentence words={diff.correct} wordClassName={RIGHT_WORD} />}
          </p>
        </div>
      </Section>

      {!correct && (
        <Section title="Why" className="space-y-2">
          {explainIdle && (
            <Button variant="outline" size="sm" onClick={onExplain}>
              Explain
            </Button>
          )}
          {explaining && <p className="text-muted-foreground">Explaining...</p>}
          {!explaining && explainError && (
            <div className="space-y-2">
              <p className="text-destructive">{explainError}</p>
              <Button variant="outline" size="sm" onClick={onExplain}>
                Try Again
              </Button>
            </div>
          )}
          {!explaining && !explainError && explanation && (
            <div className="text-foreground">
              <ModelMarkdown>{explanation}</ModelMarkdown>
              <FollowUpThread
                followUps={followUps}
                asking={asking}
                askError={askError}
                onAsk={onAsk}
              />
            </div>
          )}
        </Section>
      )}

      {histories.length > 0 && (
        <Section title={`Your earlier attempts (${histories.length})`}>
          <ul className="divide-y divide-border">
            {historyDiffs.map(({ id, words }) => (
              <li key={id} className="py-2 first:pt-0 last:pb-0">
                <DiffSentence words={words} wordClassName={WRONG_WORD} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}
