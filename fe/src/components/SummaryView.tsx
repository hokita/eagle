'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ActionBar } from '@/components/ui/action-bar'
import SessionSummary from './SessionSummary'
import type { DiscussionMessage, Phrase } from '@/lib/api'

interface Props {
  question: string
  topic: string
  transcript: DiscussionMessage[]
  reflectionJa: string
  refinedMessages: string[]
  naturalnessWhyEn: string
  naturalnessFixEn: string
  phrases: Phrase[]
  onRestart: () => void
}

export default function SummaryView({
  question,
  topic,
  transcript,
  reflectionJa,
  refinedMessages,
  naturalnessWhyEn,
  naturalnessFixEn,
  phrases,
  onRestart,
}: Props) {
  return (
    <SessionSummary
      question={question}
      headingLevel={2}
      eyebrow={`${topic} · finished`}
      transcript={transcript}
      reflectionJa={reflectionJa}
      refinedMessages={refinedMessages}
      naturalnessWhyEn={naturalnessWhyEn}
      naturalnessFixEn={naturalnessFixEn}
      phrases={phrases}
      actions={
        <ActionBar>
          <div className="flex gap-2">
            <Button onClick={onRestart} className="flex-1 @2xl:flex-none">
              Next question
            </Button>
            <Button asChild variant="outline" className="flex-1 @2xl:flex-none">
              <Link href="/discussion/history">View history</Link>
            </Button>
          </div>
        </ActionBar>
      }
    />
  )
}
