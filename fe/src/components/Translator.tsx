'use client'

import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'
import type { User } from 'firebase/auth'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/ui/section'
import { LoadingSection } from '@/components/ui/loading-section'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import AppShell from './AppShell'
import SettingsSheet from './SettingsSheet'
import QuestionCard from './QuestionCard'
import ReviewPanel from './ReviewPanel'
import SavePhraseForm from './SavePhraseForm'
import { api, type Sentence, type AnswerHistory, type FollowUpTurn } from '@/lib/api'
import { speakJapanese } from '@/lib/speech'
import {
  useSettings,
  loadStoredLevels,
  levelsForRequest,
  type ExplainLanguage,
} from '@/lib/useSettings'

interface Props {
  user: User
}

function ActionBar({ error, children }: { error: string | null; children: ReactNode }) {
  return (
    <div className="sticky bottom-0 bg-background pb-4 pt-3">
      {error && (
        <p role="alert" className="mb-2 rounded-md border border-destructive-subtle-border bg-destructive-subtle px-3 py-2 text-sm text-destructive-subtle-foreground">
          {error}
        </p>
      )}
      {children}
    </div>
  )
}

const MAX_FOLLOW_UP_HISTORY = 5

export default function Translator({ user }: Props) {
  const { levels, language, setLevels, setLanguage } = useSettings()

  const [currentSentence, setCurrentSentence] = useState<Sentence | null>(null)
  const [userTranslation, setUserTranslation] = useState('')
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null)
  const [showAnswer, setShowAnswer] = useState(false)
  const [loading, setLoading] = useState(true)
  const [histories, setHistories] = useState<AnswerHistory[]>([])
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const [incorrectCount, setIncorrectCount] = useState(0)
  const [isReported, setIsReported] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [explanation, setExplanation] = useState<string | null>(null)
  const [explaining, setExplaining] = useState(false)
  const [explainError, setExplainError] = useState<string | null>(null)
  const [followUps, setFollowUps] = useState<FollowUpTurn[]>([])
  const [asking, setAsking] = useState(false)
  const [askError, setAskError] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const latestRequestId = useRef(0)
  const explainRequestId = useRef(0)
  const askRequestId = useRef(0)

  const getRandomSentence = useCallback(async (selectedLevels: number[]) => {
    const requestId = ++latestRequestId.current
    try {
      setLoading(true)
      setError(null)
      const sentence = await api.getRandomSentence(levelsForRequest(selectedLevels))
      if (requestId !== latestRequestId.current) return
      setCurrentSentence(sentence)
      setCorrectCount(sentence.correct_count)
      setIncorrectCount(sentence.incorrect_count)
    } catch {
      if (requestId !== latestRequestId.current) return
      setError("Couldn't load a sentence. Try again.")
    } finally {
      if (requestId === latestRequestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    getRandomSentence(loadStoredLevels())
  }, [getRandomSentence])

  const resetFollowUps = () => {
    askRequestId.current++
    setFollowUps([])
    setAsking(false)
    setAskError(null)
  }

  const resetQuestionState = () => {
    explainRequestId.current++
    resetFollowUps()
    setUserTranslation('')
    setFeedback(null)
    setShowAnswer(false)
    setHistories([])
    setError(null)
    setActionError(null)
    setCorrectCount(0)
    setIncorrectCount(0)
    setIsReported(false)
    setIsSpeaking(false)
    setExplanation(null)
    setExplaining(false)
    setExplainError(null)
    if ('speechSynthesis' in window) speechSynthesis.cancel()
  }

  const handleLevelsChange = (next: number[]) => {
    setLevels(next)
    resetQuestionState()
    getRandomSentence(next)
  }

  const handleLanguageChange = (next: ExplainLanguage) => {
    setLanguage(next)
    if (explanation || explainError || explaining) explainAnswer(next)
  }

  const explainAnswer = async (lang: ExplainLanguage) => {
    if (!currentSentence) return
    const requestId = ++explainRequestId.current
    setExplaining(true)
    setExplainError(null)
    setExplanation(null)
    resetFollowUps()
    try {
      const result = await api.explainAnswer(currentSentence.id, userTranslation, lang)
      if (requestId !== explainRequestId.current) return
      setExplanation(result.explanation)
    } catch {
      if (requestId !== explainRequestId.current) return
      setExplainError("Couldn't load the explanation. Try again.")
    } finally {
      if (requestId === explainRequestId.current) setExplaining(false)
    }
  }

  const askFollowUp = async (question: string) => {
    if (!currentSentence || !explanation) return
    const requestId = ++askRequestId.current
    setAsking(true)
    setAskError(null)
    try {
      const result = await api.askFollowUp(
        currentSentence.id,
        userTranslation,
        language,
        explanation,
        followUps.slice(-MAX_FOLLOW_UP_HISTORY),
        question
      )
      if (requestId !== askRequestId.current) return
      setFollowUps(prev => [...prev, { question, answer: result.answer }])
    } catch {
      if (requestId !== askRequestId.current) return
      setAskError("Couldn't answer your question. Try again.")
    } finally {
      if (requestId === askRequestId.current) setAsking(false)
    }
  }

  const checkTranslation = async () => {
    if (!currentSentence) return
    setActionError(null)
    try {
      const result = await api.checkAnswer(currentSentence.id, userTranslation.trim())
      setFeedback(result.is_correct ? 'correct' : 'incorrect')
      setHistories(result.histories)
      setShowAnswer(true)
      if (result.is_correct) setCorrectCount(prev => prev + 1)
      else setIncorrectCount(prev => prev + 1)
    } catch {
      setActionError("Couldn't check your answer. Try again.")
    }
  }

  const nextSentence = () => {
    resetQuestionState()
    getRandomSentence(levels)
  }

  const reportSentence = async (sentenceId: number) => {
    setActionError(null)
    try {
      await api.reportSentence(sentenceId)
      setIsReported(true)
    } catch {
      setActionError("Couldn't report this sentence. Try again.")
    }
  }

  const capitalizeFirstLetter = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

  return (
    <AppShell user={user} current="translate" onOpenSettings={() => setSettingsOpen(true)}>
      <div className="mx-auto max-w-2xl p-4 md:p-6 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-10">
        {loading ? (
          <LoadingSection label="Loading a sentence…" />
        ) : error || !currentSentence ? (
          <Section>
            <p className="mb-4 text-foreground">{error}</p>
            <Button onClick={() => getRandomSentence(levels)} className="w-full">
              Try Again
            </Button>
          </Section>
        ) : (
          <>
            <div>
              <div className="space-y-5">
                <QuestionCard
                  sentence={currentSentence}
                  correctCount={correctCount}
                  incorrectCount={incorrectCount}
                  isSpeaking={isSpeaking}
                  onSpeak={() => speakJapanese(currentSentence.japanese, setIsSpeaking)}
                />
                <form
                  onSubmit={e => {
                    e.preventDefault()
                    if (userTranslation.trim()) checkTranslation()
                  }}
                  className="space-y-2"
                >
                  <Label htmlFor="translation">Your translation</Label>
                  <Textarea
                    id="translation"
                    value={userTranslation}
                    readOnly={showAnswer}
                    onChange={e => setUserTranslation(e.target.value)}
                    placeholder="Type the English sentence"
                    onBlur={e => {
                      if (!showAnswer && e.target.value.trim()) {
                        setUserTranslation(capitalizeFirstLetter(e.target.value.trim()))
                      }
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && e.ctrlKey && !showAnswer && userTranslation.trim()) {
                        checkTranslation()
                      }
                    }}
                    className="read-only:resize-none read-only:bg-muted"
                    aria-label="Your English translation"
                    aria-required="true"
                  />
                </form>
              </div>
              {!showAnswer && (
                <ActionBar error={actionError}>
                  <Button onClick={checkTranslation} disabled={!userTranslation.trim()} className="w-full lg:w-auto">
                    Check translation
                  </Button>
                </ActionBar>
              )}
            </div>

            {showAnswer && feedback ? (
              <div className="max-lg:mt-5 max-lg:border-t max-lg:border-border max-lg:pt-5">
                <div className="space-y-5">
                  <ReviewPanel
                    feedback={feedback}
                    userAnswer={userTranslation}
                    correctAnswer={currentSentence.english}
                    histories={histories}
                    explanation={explanation}
                    explaining={explaining}
                    explainError={explainError}
                    onExplain={() => explainAnswer(language)}
                    followUps={followUps}
                    asking={asking}
                    askError={askError}
                    onAsk={askFollowUp}
                  />
                  <SavePhraseForm sentenceId={currentSentence.id} />
                </div>
                <ActionBar error={actionError}>
                  <div className="flex gap-2">
                    <Button onClick={nextSentence} className="flex-1 lg:flex-none">
                      Next sentence
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => reportSentence(currentSentence.id)}
                      disabled={isReported}
                    >
                      {isReported ? 'Reported' : 'Report a problem'}
                    </Button>
                  </div>
                </ActionBar>
              </div>
            ) : (
              <p className="hidden rounded-md border border-dashed border-border p-4 text-muted-foreground lg:block">
                Check your translation to see the correction, an explanation and your earlier attempts here.
              </p>
            )}
          </>
        )}
      </div>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        levels={levels}
        onLevelsChange={handleLevelsChange}
        language={language}
        onLanguageChange={handleLanguageChange}
      />
    </AppShell>
  )
}
