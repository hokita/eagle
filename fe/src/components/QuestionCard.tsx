'use client'

import { Volume2 } from 'lucide-react'
import type { Sentence } from '@/lib/api'
import { FOCUS_RING } from '@/lib/focus-ring'

interface QuestionCardProps {
  sentence: Sentence
  correctCount: number
  incorrectCount: number
  isSpeaking: boolean
  onSpeak: () => void
}

export default function QuestionCard({
  sentence,
  correctCount,
  incorrectCount,
  isSpeaking,
  onSpeak,
}: QuestionCardProps) {
  return (
    <section className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Translate into English · Level {sentence.level}
      </p>
      <div className="flex items-start justify-between gap-3">
        <p
          lang="ja"
          className="text-title font-bold text-balance text-foreground [word-break:auto-phrase]"
        >
          {sentence.japanese}
        </p>
        <button
          type="button"
          aria-label="Listen"
          onClick={onSpeak}
          disabled={isSpeaking}
          className={`shrink-0 rounded-md border border-border p-2 text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-65 ${FOCUS_RING}`}
        >
          <Volume2 className="h-4 w-4" />
        </button>
      </div>
      <div className="flex gap-4 text-sm text-muted-foreground">
        <span>Correct {correctCount}</span>
        <span>Incorrect {incorrectCount}</span>
      </div>
    </section>
  )
}
