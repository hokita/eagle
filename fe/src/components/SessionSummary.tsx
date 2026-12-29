'use client'

import type { ReactNode } from 'react'
import { Section } from '@/components/ui/section'
import PhraseList from './PhraseList'
import Transcript from './Transcript'
import type { DiscussionMessage, Phrase } from '@/lib/api'
import { FOCUS_RING } from '@/lib/focus-ring'

interface Props {
  question: string
  headingLevel: 2 | 3
  eyebrow?: string
  transcript: DiscussionMessage[]
  reflectionJa: string
  refinedMessages: string[]
  naturalnessWhyEn: string
  naturalnessFixEn: string
  phrases: Phrase[]
  actions?: ReactNode
}

function answersTitle(count: number, rewritten: boolean): string {
  const answers = count === 1 ? 'Your answer' : `Your ${count} answers`
  return rewritten ? `${answers}, rewritten` : answers
}

function RewrittenAnswers({
  answers,
  refinedMessages,
}: {
  answers: string[]
  refinedMessages: string[]
}) {
  return (
    <Section title={answersTitle(answers.length, refinedMessages.length > 0)}>
      <ul className="divide-y divide-border">
        {answers.map((answer, index) => {
          const refined = refinedMessages[index]
          return (
            <li key={index} className="space-y-1 py-3 first:pt-0 last:pb-0">
              <p className="font-medium text-foreground">{answer}</p>
              {refined !== undefined &&
                (refined.trim() === answer.trim() ? (
                  <p className="text-sm text-muted-foreground">Already natural</p>
                ) : (
                  <p className="text-success-subtle-foreground">
                    <span className="sr-only">More natural: </span>
                    {refined}
                  </p>
                ))}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

export default function SessionSummary({
  question,
  headingLevel,
  eyebrow,
  transcript,
  reflectionJa,
  refinedMessages,
  naturalnessWhyEn,
  naturalnessFixEn,
  phrases,
  actions,
}: Props) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const answers = transcript.filter(message => message.role === 'user').map(message => message.text)
  const hasNaturalness = Boolean(naturalnessWhyEn || naturalnessFixEn)
  const hasFeedback = hasNaturalness || phrases.length > 0 || Boolean(actions)

  return (
    <div className="space-y-5 @container">
      <header className="space-y-1">
        {eyebrow && <p className="text-sm text-muted-foreground">{eyebrow}</p>}
        <Heading
          className={
            headingLevel === 2
              ? 'text-xl font-bold text-balance text-foreground md:text-title'
              : 'text-base font-semibold text-foreground'
          }
        >
          {question}
        </Heading>
      </header>

      <div className="grid gap-x-10 gap-y-5 @2xl:grid-cols-2 @2xl:items-start">
        <div className="space-y-5">
          <RewrittenAnswers answers={answers} refinedMessages={refinedMessages} />

          {reflectionJa && (
            <Section title="What you could not yet say in English">
              <p lang="ja" className="text-foreground">
                {reflectionJa}
              </p>
            </Section>
          )}

          <Section>
            <details>
              <summary className={`cursor-pointer rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground ${FOCUS_RING}`}>
                Full conversation
              </summary>
              <div className="mt-3">
                <Transcript messages={transcript} />
              </div>
            </details>
          </Section>
        </div>

        {hasFeedback && (
          <div className="space-y-5 @max-2xl:border-t @max-2xl:border-border @max-2xl:pt-5">
            {hasNaturalness && (
              <Section title="Why it sounded unnatural" className="space-y-2">
                {naturalnessWhyEn && <p className="text-foreground">{naturalnessWhyEn}</p>}
                {naturalnessFixEn && (
                  <p className="text-foreground">
                    <span className="font-semibold">Fix:</span> {naturalnessFixEn}
                  </p>
                )}
              </Section>
            )}

            {phrases.length > 0 && (
              <Section title="Useful phrases">
                <PhraseList phrases={phrases} />
              </Section>
            )}

            {actions}
          </div>
        )}
      </div>
    </div>
  )
}
