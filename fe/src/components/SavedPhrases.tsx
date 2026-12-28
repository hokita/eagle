'use client'

import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { Bookmark } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/ui/section'
import { LoadingRows } from '@/components/ui/loading-rows'
import { EmptyState } from '@/components/ui/empty-state'
import { Row, RowList } from '@/components/ui/row-list'
import AppShell from './AppShell'
import SettingsSheet from './SettingsSheet'
import { api, type SavedPhrase } from '@/lib/api'
import { useSettings } from '@/lib/useSettings'
import { SECTION_LABEL } from '@/components/ui/section-label'

interface Props {
  user: User
}


interface CardProps {
  phrase: SavedPhrase
  onUpdated: (phrase: SavedPhrase) => void
  onDeleted: (id: string) => void
}

function PhraseCard({ phrase, onUpdated, onDeleted }: CardProps) {
  const [rewriting, setRewriting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const written = phrase.meaning !== '' && phrase.examples.length > 0

  const rewrite = async () => {
    setRewriting(true)
    setError(null)
    try {
      onUpdated(await api.rewritePhrase(phrase.id))
    } catch {
      setError('The AI could not write this just now. Try again in a moment.')
    } finally {
      setRewriting(false)
    }
  }

  const remove = async () => {
    setDeleting(true)
    setError(null)
    try {
      await api.deletePhrase(phrase.id)
      onDeleted(phrase.id)
    } catch {
      setError('Could not delete this phrase. Try again.')
      setDeleting(false)
      setConfirming(false)
    }
  }

  return (
    <Row className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-bold text-foreground">{phrase.phrase}</h3>
        {!confirming && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirming(true)}
            aria-label={`Delete ${phrase.phrase}`}
          >
            Delete
          </Button>
        )}
      </div>

      {confirming && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-destructive-subtle-border bg-destructive-subtle px-3 py-2 text-sm text-destructive-subtle-foreground">
          <span>Delete this phrase?</span>
          <Button variant="destructive" size="sm" onClick={remove} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirming(false)}
            disabled={deleting}
          >
            Cancel
          </Button>
        </div>
      )}

      {written ? (
        <>
          <p className="text-sm text-muted-foreground">{phrase.meaning}</p>
          <div className="space-y-1.5 pt-1">
            <div className={SECTION_LABEL}>Examples</div>
            <ul className="space-y-1.5" aria-label={`Examples for ${phrase.phrase}`}>
              {phrase.examples.map((example, index) => (
                <li
                  key={index}
                  className="rounded-md bg-muted px-3 py-1.5 text-sm text-foreground"
                >
                  {example}
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        !rewriting && <p className="text-sm text-muted-foreground">No meaning yet.</p>
      )}

      {rewriting && <p className="text-sm text-muted-foreground">Writing…</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button variant="outline" size="sm" onClick={rewrite} disabled={rewriting || deleting}>
        {written ? 'New examples' : 'Write meaning'}
      </Button>
    </Row>
  )
}

export default function SavedPhrases({ user }: Props) {
  const { levels, language, setLevels, setLanguage } = useSettings()
  const [phrases, setPhrases] = useState<SavedPhrase[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const result = await api.listPhrases()
      setPhrases(result.phrases)
    } catch {
      setError("Couldn't load your phrases. Check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const replace = (next: SavedPhrase) =>
    setPhrases(prev => prev?.map(p => (p.id === next.id ? next : p)) ?? null)
  const remove = (id: string) => setPhrases(prev => prev?.filter(p => p.id !== id) ?? null)

  return (
    <AppShell user={user} current="phrases" onOpenSettings={() => setSettingsOpen(true)}>
      <div className="mx-auto max-w-2xl p-4 md:p-6 lg:max-w-6xl">
        <h2 className="mb-1 text-xl font-bold text-foreground">Phrases</h2>

        {loading ? (
          <LoadingRows label="Loading your phrases…" columns={1} />
        ) : error ? (
          <Section className="space-y-4">
            <p className="text-destructive">{error}</p>
            <Button onClick={load} className="w-full">
              Try Again
            </Button>
          </Section>
        ) : phrases && phrases.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="No phrases yet"
            description="Check an answer, then use “Save a phrase” to keep the expressions you want to remember."
            actionLabel="Practice a sentence"
            actionHref="/"
          />
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {phrases?.length} saved {phrases?.length === 1 ? 'phrase' : 'phrases'} · newest first
            </p>
            <RowList aria-label="Saved phrases">
              {phrases?.map(phrase => (
                <PhraseCard
                  key={phrase.id}
                  phrase={phrase}
                  onUpdated={replace}
                  onDeleted={remove}
                />
              ))}
            </RowList>
          </>
        )}
      </div>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        levels={levels}
        onLevelsChange={setLevels}
        language={language}
        onLanguageChange={setLanguage}
      />
    </AppShell>
  )
}
