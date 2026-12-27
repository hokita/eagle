'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import ReactMarkdown from 'react-markdown'
import { Check, CircleX, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { LoadingCard } from '@/components/ui/loading-card'
import { EmptyState } from '@/components/ui/empty-state'
import AppHeader from './AppHeader'
import SettingsSheet from './SettingsSheet'
import { api, type Mistake } from '@/lib/api'
import { auth } from '@/lib/firebase'
import { useSettings, loadStoredLanguage } from '@/lib/useSettings'

function insightCacheKey(language: string, mistakes: Mistake[]): string | null {
  const uid = auth.currentUser?.uid
  if (!uid) return null
  const fingerprint = mistakes[0]?.wrong_answers[0]?.id ?? 0
  return `eagle:mistakesInsight:${uid}:${language}:${fingerprint}`
}

const insightMarkdownComponents = {
  p: (props: React.ComponentPropsWithoutRef<'p'>) => <p className="mb-2 last:mb-0" {...props} />,
  ul: (props: React.ComponentPropsWithoutRef<'ul'>) => (
    <ul className="list-disc pl-5 space-y-1 mb-2 last:mb-0" {...props} />
  ),
  ol: (props: React.ComponentPropsWithoutRef<'ol'>) => (
    <ol className="list-decimal pl-5 space-y-1 mb-2 last:mb-0" {...props} />
  ),
  li: (props: React.ComponentPropsWithoutRef<'li'>) => <li {...props} />,
  strong: (props: React.ComponentPropsWithoutRef<'strong'>) => (
    <strong className="font-semibold text-foreground" {...props} />
  ),
}

interface Props {
  user: User
}

function mistakesHeading(mistakes: Mistake[] | null): string {
  if (!mistakes || mistakes.length === 0) return 'Mistakes'
  return mistakes.length === 1 ? '1 sentence to review' : `${mistakes.length} sentences to review`
}

export default function Mistakes({ user }: Props) {
  const { levels, language, setLevels, setLanguage } = useSettings()
  const [mistakes, setMistakes] = useState<Mistake[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [insight, setInsight] = useState<string | null>(null)
  const [insightLoading, setInsightLoading] = useState(false)
  const [insightError, setInsightError] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const insightRequestId = useRef(0)

  const loadInsight = useCallback(async (currentMistakes: Mistake[], language: 'en' | 'ja') => {
    const requestId = ++insightRequestId.current
    const cacheKey = insightCacheKey(language, currentMistakes)
    setInsightError(null)

    if (cacheKey) {
      const cached = sessionStorage.getItem(cacheKey)
      if (cached !== null) {
        if (requestId !== insightRequestId.current) return
        setInsight(cached)
        setInsightLoading(false)
        return
      }
    }

    setInsightLoading(true)
    try {
      const result = await api.getMistakesInsight(language)
      if (requestId !== insightRequestId.current) return
      setInsight(result.insight)
      if (cacheKey) {
        sessionStorage.setItem(cacheKey, result.insight)
      }
    } catch {
      if (requestId !== insightRequestId.current) return
      setInsightError("Couldn't load the insight. Try again.")
    } finally {
      if (requestId === insightRequestId.current) setInsightLoading(false)
    }
  }, [])

  const loadMistakes = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const result = await api.listMistakes()
      setMistakes(result.mistakes)
      if (result.mistakes.length > 0) {
        loadInsight(result.mistakes, loadStoredLanguage())
      }
    } catch {
      setError("Couldn't load your mistakes. Try again.")
    } finally {
      setLoading(false)
    }
  }, [loadInsight])

  useEffect(() => {
    loadMistakes()
  }, [loadMistakes])

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-2xl mx-auto">
        <AppHeader user={user} onOpenSettings={() => setSettingsOpen(true)} current="mistakes" />
        <h2 className="mb-4 text-lg font-bold text-foreground">{mistakesHeading(mistakes)}</h2>

        {loading ? (
          <LoadingCard label="Loading your mistakes…" />
        ) : error ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-foreground mb-4">{error}</p>
              <Button onClick={loadMistakes} className="w-full">
                Try Again
              </Button>
            </CardContent>
          </Card>
        ) : mistakes && mistakes.length === 0 ? (
          <EmptyState
            icon={CircleX}
            title="No mistakes yet"
            description="Sentences you get wrong show up here with your past answers."
            actionLabel="Practice a sentence"
            actionHref="/"
          />
        ) : (
          <div className="space-y-3">
            {(insightLoading || insight || insightError) && (
              <Card>
                <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-base">What to work on</CardTitle>
                </CardHeader>
                <CardContent>
                  {insightLoading ? (
                    <p className="text-sm text-muted-foreground">Analyzing your mistakes…</p>
                  ) : insightError ? (
                    <div className="space-y-2">
                      <p className="text-sm text-destructive">{insightError}</p>
                      <Button variant="outline" size="sm" onClick={() => loadInsight(mistakes ?? [], language)}>
                        Try Again
                      </Button>
                    </div>
                  ) : (
                    <div className="text-sm text-foreground">
                      <ReactMarkdown components={insightMarkdownComponents} disallowedElements={['a', 'img']}>
                        {insight}
                      </ReactMarkdown>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
            {mistakes?.map(mistake => (
              <Card key={mistake.sentence_id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{mistake.japanese}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="inline-flex items-start gap-1.5 rounded-md border border-success-subtle-border bg-success-subtle px-2 py-1 text-sm font-medium text-success-subtle-foreground">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {mistake.correct_answer}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {mistake.wrong_answers.map(wrong => (
                      <span
                        key={wrong.id}
                        className="inline-flex items-start gap-1.5 rounded-md border border-destructive-subtle-border bg-destructive-subtle px-2 py-1 text-sm text-destructive-subtle-foreground"
                      >
                        <X className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {wrong.incorrect_answer}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        levels={levels}
        onLevelsChange={setLevels}
        language={language}
        onLanguageChange={next => {
          setLanguage(next)
          if (mistakes?.length) loadInsight(mistakes, next)
        }}
      />
    </div>
  )
}
