'use client'

import { useEffect, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { ChevronDown, ChevronRight, MessagesSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/ui/section'
import { LoadingRows } from '@/components/ui/loading-rows'
import { EmptyState } from '@/components/ui/empty-state'
import { Row, RowList } from '@/components/ui/row-list'
import AppShell from './AppShell'
import SessionSummary from './SessionSummary'
import SettingsSheet from './SettingsSheet'
import { useSettings } from '@/lib/useSettings'
import { api, type DiscussionSessionSummary, type DiscussionSessionDetail } from '@/lib/api'
import { FOCUS_RING } from '@/lib/focus-ring'

interface Props {
  user: User
}

export default function SessionHistory({ user }: Props) {
  const { levels, language, setLevels, setLanguage } = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)

  const [sessions, setSessions] = useState<DiscussionSessionSummary[] | null>(null)
  const [details, setDetails] = useState<Record<string, DiscussionSessionDetail>>({})
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [detailErrors, setDetailErrors] = useState<Record<string, true>>({})

  const clearDetailError = (id: string) => {
    setDetailErrors(prev => {
      if (!prev[id]) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const loadSessions = async () => {
    setError(null)
    try {
      const result = await api.listDiscussionSessions()
      setSessions(result.sessions)
    } catch {
      setError("Couldn't load your discussion history. Try again.")
    }
  }

  useEffect(() => {
    loadSessions()
  }, [])

  const detailRequestSeq = useRef<Record<string, number>>({})

  const fetchDetail = async (id: string) => {
    const seq = (detailRequestSeq.current[id] ?? 0) + 1
    detailRequestSeq.current[id] = seq
    clearDetailError(id)
    try {
      const detail = await api.getDiscussionSession(id)
      if (detailRequestSeq.current[id] !== seq) return
      setDetails(prev => ({ ...prev, [id]: detail }))
      clearDetailError(id)
    } catch {
      if (detailRequestSeq.current[id] !== seq) return
      setDetailErrors(prev => ({ ...prev, [id]: true }))
    }
  }

  const toggle = async (id: string) => {
    if (openId === id) {
      setOpenId(null)
      return
    }
    setOpenId(id)
    if (!details[id]) {
      await fetchDetail(id)
    }
  }

  return (
    <AppShell user={user} current="history" onOpenSettings={() => setSettingsOpen(true)}>
      <div className="mx-auto max-w-2xl p-4 md:p-6 lg:max-w-6xl">
        <h2 className="mb-4 text-xl font-bold text-foreground">Discussion History</h2>

        {error ? (
          <Section className="space-y-2">
            <p className="text-foreground">{error}</p>
            <Button onClick={loadSessions} className="w-full">
              Try Again
            </Button>
          </Section>
        ) : sessions === null ? (
          <LoadingRows label="Loading your discussion history…" columns={1} />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title="No discussions yet"
            description="Finished discussions show up here with their summary."
            actionLabel="Start a discussion"
            actionHref="/discussion"
          />
        ) : (
          <RowList aria-label="Past discussions">
            {sessions.map(session => {
              const open = openId === session.id
              const detail = open ? details[session.id] : undefined
              const Chevron = open ? ChevronDown : ChevronRight
              return (
                <Row key={session.id} className="space-y-4">
                  <button
                    type="button"
                    onClick={() => toggle(session.id)}
                    aria-label={session.question_en}
                    aria-expanded={open}
                    className={`flex w-full items-start gap-2 rounded-md text-left ${FOCUS_RING}`}
                  >
                    <Chevron className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="space-y-1">
                      {!detail && <span className="block font-semibold text-foreground">{session.question_en}</span>}
                      <span className="block text-sm text-muted-foreground">
                        <span>{session.topic}</span>
                        {' · '}
                        <span>{new Date(session.created_at).toLocaleDateString()}</span>
                      </span>
                    </span>
                  </button>
                  {open && detailErrors[session.id] && (
                    <div className="space-y-2">
                      <p className="text-foreground">Couldn&apos;t load this session. Try again.</p>
                      <Button onClick={() => fetchDetail(session.id)} className="w-full">
                        Try Again
                      </Button>
                    </div>
                  )}
                  {detail && (
                    <SessionSummary
                      question={detail.question_en}
                      headingLevel={3}
                      transcript={detail.transcript}
                      reflectionJa={detail.reflection_ja}
                      refinedMessages={detail.refined_messages ?? []}
                      naturalnessWhyEn={detail.naturalness_why_en}
                      naturalnessFixEn={detail.naturalness_fix_en}
                      phrases={detail.phrases}
                    />
                  )}
                </Row>
              )
            })}
          </RowList>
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
