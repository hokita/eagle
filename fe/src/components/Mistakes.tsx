'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import ReactMarkdown from 'react-markdown'
import { Check, CircleX, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/ui/section'
import { LoadingRows } from '@/components/ui/loading-rows'
import { EmptyState } from '@/components/ui/empty-state'
import { ROW_RULE } from '@/components/ui/row-list'
import AppShell from './AppShell'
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

function MistakesTable({ mistakes }: { mistakes: Mistake[] }) {
  return (
    <table aria-label="Sentences to review" className="w-full text-left max-md:block">
      <thead className="max-md:sr-only">
        <tr className={ROW_RULE}>
          <th scope="col" className="pb-2 pr-6 text-sm font-semibold text-muted-foreground">
            Sentence
          </th>
          <th scope="col" className="pb-2 pr-6 text-sm font-semibold text-muted-foreground">
            Correct
          </th>
          <th scope="col" className="pb-2 text-sm font-semibold text-muted-foreground">
            Your answers
          </th>
        </tr>
      </thead>
      <tbody className="max-md:block max-md:border-t max-md:border-border">
        {mistakes.map(mistake => (
          <tr key={mistake.sentence_id} className={`${ROW_RULE} align-top max-md:block max-md:space-y-1 max-md:py-4`}>
            <td lang="ja" className="py-4 pr-6 text-foreground max-md:block max-md:p-0 md:w-1/3">
              {mistake.japanese}
            </td>
            <td className="py-4 pr-6 text-success-subtle-foreground max-md:block max-md:p-0">
              <Check role="img" aria-label="Correct answer" className="mr-1.5 inline h-4 w-4 align-[-0.15em]" />
              {mistake.correct_answer}
            </td>
            <td className="py-4 max-md:block max-md:p-0">
              <ul className="divide-y divide-border">
                {mistake.wrong_answers.map(wrong => (
                  <li key={wrong.id} className="py-1 text-destructive-subtle-foreground first:pt-0 last:pb-0">
                    <X role="img" aria-label="Your answer" className="mr-1.5 inline h-4 w-4 align-[-0.15em]" />
                    {wrong.incorrect_answer}
                  </li>
                ))}
              </ul>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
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
    <AppShell user={user} current="mistakes" onOpenSettings={() => setSettingsOpen(true)}>
      <div className="mx-auto max-w-2xl p-4 md:max-w-none md:p-6 lg:max-w-6xl">
        <h2 className="mb-4 text-xl font-bold text-foreground">{mistakesHeading(mistakes)}</h2>

        {loading ? (
          <LoadingRows label="Loading your mistakes…" columns={3} />
        ) : error ? (
          <Section>
            <p className="text-foreground mb-4">{error}</p>
            <Button onClick={loadMistakes} className="w-full">
              Try Again
            </Button>
          </Section>
        ) : mistakes && mistakes.length === 0 ? (
          <EmptyState
            icon={CircleX}
            title="No mistakes yet"
            description="Sentences you get wrong show up here with your past answers."
            actionLabel="Practice a sentence"
            actionHref="/"
          />
        ) : (
          <div className="space-y-5">
            {(insightLoading || insight || insightError) && (
              <section aria-labelledby="insight-title" className="rounded-md bg-muted p-4">
                <h3 id="insight-title" className="mb-1 text-sm font-semibold text-muted-foreground">
                  What to work on
                </h3>
                {insightLoading ? (
                  <p className="text-muted-foreground">Analyzing your mistakes…</p>
                ) : insightError ? (
                  <div className="space-y-2">
                    <p className="text-destructive">{insightError}</p>
                    <Button variant="outline" size="sm" onClick={() => loadInsight(mistakes ?? [], language)}>
                      Try Again
                    </Button>
                  </div>
                ) : (
                  <div className="text-foreground">
                    <ReactMarkdown components={insightMarkdownComponents} disallowedElements={['a', 'img']}>
                      {insight}
                    </ReactMarkdown>
                  </div>
                )}
              </section>
            )}
            <MistakesTable mistakes={mistakes ?? []} />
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
    </AppShell>
  )
}
