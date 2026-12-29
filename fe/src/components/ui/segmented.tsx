'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { FOCUS_RING } from '@/lib/focus-ring'

interface SegmentedOption {
  value: string
  label: string
}

interface SegmentedProps {
  options: SegmentedOption[]
  value: string
  onChange: (value: string) => void
  label: string
  className?: string
}

export function Segmented({ options, value, onChange, label, className }: SegmentedProps) {
  const buttonRefs = React.useRef<Map<string, HTMLButtonElement>>(new Map())

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const index = options.findIndex(o => o.value === value)
    const delta = e.key === 'ArrowRight' ? 1 : -1
    const next = (index + delta + options.length) % options.length
    const nextValue = options[next].value
    onChange(nextValue)

    const nextButton = buttonRefs.current.get(nextValue)
    if (nextButton) {
      nextButton.focus()
    }
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cn('flex gap-1 rounded-md border border-border bg-muted p-1', className)}
    >
      {options.map(option => {
        const selected = option.value === value
        return (
          <button
            ref={button => {
              if (button) {
                buttonRefs.current.set(option.value, button)
              }
            }}
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex-1 rounded-md px-2 py-1.5 text-sm transition-colors',
              FOCUS_RING,
              selected
                ? 'bg-card font-semibold text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
