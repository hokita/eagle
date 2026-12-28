'use client'

import { Section } from '@/components/ui/section'
import PhraseList from './PhraseList'
import Transcript from './Transcript'
import type { DiscussionMessage, Phrase } from '@/lib/api'

interface Props {
  question: string
  transcript: DiscussionMessage[]
  reflectionJa: string
  refinedMessages: string[]
  naturalnessWhyEn: string
  naturalnessFixEn: string
  phrases: Phrase[]
}

export default function SessionSummary({
  question,
  transcript,
  reflectionJa,
  refinedMessages,
  naturalnessWhyEn,
  naturalnessFixEn,
  phrases,
}: Props) {
  return (
    <div className="space-y-5">
      <Section title={question} className="space-y-2">
        {refinedMessages.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Under each of your messages: how a native speaker would say it.
          </p>
        )}
        <Transcript messages={transcript} refinements={refinedMessages} />
      </Section>

      {reflectionJa && (
        <Section title="What you could not yet say in English">
          <p className="text-foreground">{reflectionJa}</p>
        </Section>
      )}

      {(naturalnessWhyEn || naturalnessFixEn) && (
        <Section title="Why it sounded unnatural" className="space-y-3">
          {naturalnessWhyEn && <p className="text-foreground">{naturalnessWhyEn}</p>}
          {naturalnessFixEn && (
            <div>
              <p className="text-sm font-semibold text-muted-foreground">How to fix it</p>
              <p className="mt-1 text-foreground">{naturalnessFixEn}</p>
            </div>
          )}
        </Section>
      )}

      {phrases.length > 0 && (
        <Section title="Useful phrases">
          <PhraseList phrases={phrases} />
        </Section>
      )}
    </div>
  )
}
