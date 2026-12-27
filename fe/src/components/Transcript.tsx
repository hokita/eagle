import type { DiscussionMessage } from '@/lib/api'
import { SECTION_LABEL } from '@/components/ui/section-label'

interface Props {
  messages: DiscussionMessage[]
  refinements?: string[]
}

export default function Transcript({ messages, refinements }: Props) {
  let userIndex = 0
  return (
    <div className="space-y-2">
      {messages.map((message, i) => {
        const refined = message.role === 'user' ? refinements?.[userIndex++] : undefined
        const unchanged = refined !== undefined && refined.trim() === message.text.trim()
        return (
          <div key={i} className={message.role === 'user' ? 'text-right' : 'text-left'}>
            <span
              className={
                message.role === 'user'
                  ? 'inline-block rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground'
                  : 'inline-block rounded-md border border-border bg-muted px-3 py-2 text-sm text-foreground'
              }
            >
              {message.text}
            </span>
            {refined !== undefined && !unchanged && (
              <div className="mt-1">
                <span className="inline-block rounded-md border border-border bg-background px-3 py-2 text-left text-sm text-foreground">
                  <span className={`block ${SECTION_LABEL}`}>
                    More natural
                  </span>
                  {refined}
                </span>
              </div>
            )}
            {unchanged && (
              <div className="mt-1">
                <span className="inline-block rounded-md border border-success-subtle-border bg-success-subtle px-2 py-0.5 text-xs font-semibold text-success-subtle-foreground">
                  Already natural
                </span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
