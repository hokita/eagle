'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/ui/section'
import { Textarea } from '@/components/ui/textarea'

interface Props {
  loading: boolean
  onSubmit: (text: string) => void
}

export default function ReflectionPrompt({ loading, onSubmit }: Props) {
  const [draft, setDraft] = useState('')

  return (
    <Section title="What else did you want to say? (in Japanese)" className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Write freely in Japanese — this is used to find the ideas you could not yet express in
        English.
      </p>
      <Textarea
        aria-label="Japanese reflection"
        value={draft}
        onChange={e => setDraft(e.target.value)}
        placeholder="日本語で自由に書いてください"
        maxLength={4000}
      />
      <Button
        onClick={() => onSubmit(draft.trim())}
        disabled={loading || draft.trim() === ''}
        className="w-full"
      >
        {loading ? 'Summarizing…' : 'Finish'}
      </Button>
    </Section>
  )
}
