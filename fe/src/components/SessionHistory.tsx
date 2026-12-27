'use client'

import { useEffect, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { MessagesSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { LoadingCard } from '@/components/ui/loading-card'
import { EmptyState } from '@/components/ui/empty-state'
import AppHeader from './AppHeader'
import SessionSummary from './SessionSummary'
import SettingsSheet from './SettingsSheet'
import { useSettings } from '@/lib/useSettings'
import { api, type DiscussionSessionSummary, type DiscussionSessionDetail } from '@/lib/api'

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
    <div className="min-h-screen p-4">
      <div className="max-w-2xl mx-auto">
        <AppHeader user={user} onOpenSettings={() => setSettingsOpen(true)} current="discussion" />
        <h2 className="mb-4 text-lg font-bold text-foreground">Discussion History</h2>

        {error ? (
          <Card>
            <CardContent className="pt-6 space-y-2">
              <p className="text-foreground">{error}</p>
              <Button onClick={loadSessions} className="w-full">
                Try Again
              </Button>
            </CardContent>
          </Card>
        ) : sessions === null ? (
          <LoadingCard label="Loading your discussion history…" />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title="No discussions yet"
            description="Finished discussions show up here with their summary."
            actionLabel="Start a discussion"
            actionHref="/discussion"
          />
        ) : (
          <div className="space-y-6">
            {sessions.map(session => {
              const open = openId === session.id
              const detail = open ? details[session.id] : undefined
              const meta = (
                <p className="text-xs text-muted-foreground">
                  <span>{session.topic}</span>
                  {' · '}
                  <span>{new Date(session.created_at).toLocaleDateString()}</span>
                </p>
              )
              return (
                <div key={session.id} className="space-y-3">
                  {detail ? (
                    <button
                      type="button"
                      onClick={() => toggle(session.id)}
                      aria-label={session.question_en}
                      className="w-full text-left"
                    >
                      {meta}
                    </button>
                  ) : (
                    <Card>
                      <CardContent className="pt-6">
                        <button
                          type="button"
                          onClick={() => toggle(session.id)}
                          aria-label={session.question_en}
                          className="w-full text-left"
                        >
                          <p className="font-semibold text-foreground">{session.question_en}</p>
                          {meta}
                        </button>
                      </CardContent>
                    </Card>
                  )}
                  {open && detailErrors[session.id] && (
                    <Card>
                      <CardContent className="pt-6 space-y-2 text-sm">
                        <p className="text-foreground">Couldn&apos;t load this session. Try again.</p>
                        <Button onClick={() => fetchDetail(session.id)} className="w-full">
                          Try Again
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                  {detail && (
                    <SessionSummary
                      question={detail.question_en}
                      transcript={detail.transcript}
                      reflectionJa={detail.reflection_ja}
                      refinedMessages={detail.refined_messages ?? []}
                      naturalnessWhyEn={detail.naturalness_why_en}
                      naturalnessFixEn={detail.naturalness_fix_en}
                      phrases={detail.phrases}
                    />
                  )}
                </div>
              )
            })}
          </div>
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
    </div>
  )
}
