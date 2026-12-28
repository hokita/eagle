import type { DiscussionMessage } from '@/lib/api'

interface Props {
  messages: DiscussionMessage[]
}

export default function Transcript({ messages }: Props) {
  return (
    <div className="space-y-3">
      {messages.map((message, i) =>
        message.role === 'user' ? (
          <div key={i} className="text-right">
            <span className="inline-block rounded-md bg-muted px-3 py-2 text-left text-foreground">
              {message.text}
            </span>
          </div>
        ) : (
          <p key={i} className="text-foreground">
            {message.text}
          </p>
        )
      )}
    </div>
  )
}
