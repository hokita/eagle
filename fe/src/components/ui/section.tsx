import { useId, type HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface SectionProps extends HTMLAttributes<HTMLElement> {
  title?: string
}

export function Section({ title, className, children, ...props }: SectionProps) {
  const titleId = useId()
  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className={cn('[section+&]:border-t [section+&]:border-border [section+&]:pt-5', className)}
      {...props}
    >
      {title && (
        <h3 id={titleId} className="mb-3 text-base font-semibold text-foreground">
          {title}
        </h3>
      )}
      {children}
    </section>
  )
}
