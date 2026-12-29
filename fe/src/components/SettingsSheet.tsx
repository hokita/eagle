'use client'

import { Sheet } from '@/components/ui/sheet'
import { Segmented } from '@/components/ui/segmented'
import { LEVELS, toggleLevel, type ExplainLanguage } from '@/lib/useSettings'
import { Section } from '@/components/ui/section'

interface SettingsSheetProps {
  open: boolean
  onClose: () => void
  levels: number[]
  onLevelsChange: (levels: number[]) => void
  language: ExplainLanguage
  onLanguageChange: (language: ExplainLanguage) => void
}

const LEVEL_CHIP_FOCUS_RING =
  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-card'

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
]

export default function SettingsSheet({
  open,
  onClose,
  levels,
  onLevelsChange,
  language,
  onLanguageChange,
}: SettingsSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <div className="space-y-5">
        <Section title="Sentence levels">
          <div className="flex flex-wrap gap-2">
            {LEVELS.map(n => {
              const checked = levels.includes(n)
              return (
                <label
                  key={n}
                  className={`${LEVEL_CHIP_FOCUS_RING} ${
                    checked
                      ? 'relative cursor-pointer rounded-full border border-foreground bg-foreground px-3 py-1 text-sm font-semibold text-background'
                      : 'relative cursor-pointer rounded-full border border-border bg-card px-3 py-1 text-sm text-muted-foreground'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:outline-none"
                    checked={checked}
                    aria-label={`Level ${n}`}
                    onChange={() => onLevelsChange(toggleLevel(levels, n))}
                  />
                  {n}
                </label>
              )
            })}
          </div>
        </Section>

        <Section title="AI language">
          <Segmented
            options={LANGUAGE_OPTIONS}
            value={language}
            onChange={value => onLanguageChange(value as ExplainLanguage)}
            label="AI language"
          />
          <p className="mt-2 text-sm text-muted-foreground">
            Used for explanations and weakness insight
          </p>
        </Section>
      </div>
    </Sheet>
  )
}
