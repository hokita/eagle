import type { HTMLAttributes, LiHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const ROW_RULE = 'border-b border-border'

export function RowList({ className, ...props }: HTMLAttributes<HTMLUListElement>) {
  return <ul className={cn('border-t border-border', className)} {...props} />
}

export function Row({ className, ...props }: LiHTMLAttributes<HTMLLIElement>) {
  return <li className={cn(ROW_RULE, 'py-4', className)} {...props} />
}
