import { Section } from '@/components/ui/section'

export function LoadingSection({ label }: { label: string }) {
  return (
    <Section role="status" className="space-y-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div aria-hidden="true" className="h-5 w-2/3 rounded-md bg-muted" />
      <div aria-hidden="true" className="h-4 w-full rounded-md bg-muted" />
      <div aria-hidden="true" className="h-4 w-5/6 rounded-md bg-muted" />
    </Section>
  )
}
