import { ROW_RULE } from '@/components/ui/row-list'
import { cn } from '@/lib/utils'

const PLACEHOLDER_ROWS = 3

interface LoadingRowsProps {
  label: string
  columns: 1 | 3
}

export function LoadingRows({ label, columns }: LoadingRowsProps) {
  return (
    <div role="status" className="space-y-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <ul aria-hidden="true" className="border-t border-border">
        {Array.from({ length: PLACEHOLDER_ROWS }, (_, row) => (
          <li
            key={row}
            className={cn(ROW_RULE, 'grid gap-2 py-4', columns === 3 && 'md:grid-cols-3 md:gap-6')}
          >
            {Array.from({ length: columns }, (_, column) => (
              <div
                key={column}
                className={cn('h-4 rounded-md bg-muted', column === 0 ? 'w-5/6' : 'w-2/3')}
              />
            ))}
          </li>
        ))}
      </ul>
    </div>
  )
}
