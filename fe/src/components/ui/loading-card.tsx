import { Card, CardContent } from '@/components/ui/card'

export function LoadingCard({ label }: { label: string }) {
  return (
    <Card role="status">
      <CardContent className="space-y-3 p-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div aria-hidden="true" className="h-5 w-2/3 rounded-md bg-muted" />
        <div aria-hidden="true" className="h-4 w-full rounded-md bg-muted" />
        <div aria-hidden="true" className="h-4 w-5/6 rounded-md bg-muted" />
      </CardContent>
    </Card>
  )
}
