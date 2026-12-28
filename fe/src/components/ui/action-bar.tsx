import type { ReactNode } from 'react'

interface ActionBarProps {
  error?: string | null
  children: ReactNode
}

export function ActionBar({ error, children }: ActionBarProps) {
  return (
    <div className="sticky bottom-0 mt-1 bg-background pb-4 pt-2">
      {error && (
        <p
          role="alert"
          className="mb-2 rounded-md border border-destructive-subtle-border bg-destructive-subtle px-3 py-2 text-sm text-destructive-subtle-foreground"
        >
          {error}
        </p>
      )}
      {children}
    </div>
  )
}
