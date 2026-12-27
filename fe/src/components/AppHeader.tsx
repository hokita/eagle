'use client'

import Image from 'next/image'
import Link from 'next/link'
import { BookmarkCheck, CircleX, MessagesSquare, Settings, type LucideIcon } from 'lucide-react'
import type { User } from 'firebase/auth'
import UserMenu from './UserMenu'

type Section = 'mistakes' | 'phrases' | 'discussion'

interface AppHeaderProps {
  user: User
  onOpenSettings: () => void
  current?: Section
}

const SECTIONS: { section: Section; href: string; label: string; icon: LucideIcon }[] = [
  { section: 'mistakes', href: '/mistakes', label: 'Mistakes', icon: CircleX },
  { section: 'phrases', href: '/phrases', label: 'Phrases', icon: BookmarkCheck },
  { section: 'discussion', href: '/discussion', label: 'Discussion', icon: MessagesSquare },
]

function NavLink({
  href,
  label,
  icon: Icon,
  isCurrent,
}: {
  href: string
  label: string
  icon: LucideIcon
  isCurrent: boolean
}) {
  return (
    <Link
      href={href}
      title={label}
      aria-current={isCurrent ? 'page' : undefined}
      className={
        isCurrent
          ? 'flex items-center gap-1.5 rounded-md bg-accent p-1.5 text-sm font-medium text-foreground sm:px-2 sm:py-1'
          : 'flex items-center gap-1.5 rounded-md p-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground sm:px-2 sm:py-1'
      }
    >
      <Icon aria-hidden="true" className="h-5 w-5 sm:h-4 sm:w-4" />
      <span className="sr-only sm:not-sr-only">{label}</span>
    </Link>
  )
}

export default function AppHeader({ user, onOpenSettings, current }: AppHeaderProps) {
  return (
    <header className="mb-6 flex items-center justify-between gap-2">
      <Link href="/" className="flex shrink-0 items-center gap-2">
        <Image src="/eagle-thumbnail.png" alt="" width={28} height={28} />
        <h1 className="text-xl font-bold text-foreground">Eagle</h1>
      </Link>

      <div className="flex items-center gap-1 sm:gap-2">
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          {SECTIONS.map(({ section, href, label, icon }) => (
            <NavLink key={section} href={href} label={label} icon={icon} isCurrent={section === current} />
          ))}
        </nav>
        <button
          type="button"
          aria-label="Settings"
          title="Settings"
          onClick={onOpenSettings}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          <Settings className="h-5 w-5" />
        </button>
        <UserMenu user={user} />
      </div>
    </header>
  )
}
