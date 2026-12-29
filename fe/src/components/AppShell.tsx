'use client'

import Link from 'next/link'
import { useEffect, useRef, type FocusEvent, type ReactNode } from 'react'
import {
  Bookmark,
  CircleX,
  History,
  Languages,
  MessagesSquare,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'
import UserMenu, { type MenuUser } from './UserMenu'
import { FOCUS_RING, FOCUS_RING_INSET } from '@/lib/focus-ring'

export type ShellSection = 'translate' | 'discussion' | 'mistakes' | 'phrases' | 'history'

interface NavItem {
  section: ShellSection
  href: string
  label: string
  icon: LucideIcon
}

interface NavGroup {
  id: string
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'nav-practice',
    label: 'Practice',
    items: [
      { section: 'translate', href: '/', label: 'Translate', icon: Languages },
      { section: 'discussion', href: '/discussion', label: 'Discussion', icon: MessagesSquare },
    ],
  },
  {
    id: 'nav-review',
    label: 'Review',
    items: [
      { section: 'mistakes', href: '/mistakes', label: 'Mistakes', icon: CircleX },
      { section: 'phrases', href: '/phrases', label: 'Phrases', icon: Bookmark },
      { section: 'history', href: '/discussion/history', label: 'History', icon: History },
    ],
  },
]

const SECTIONS_WITHOUT_A_TAB: ShellSection[] = ['history']

const TAB_PARENT: Partial<Record<ShellSection, ShellSection>> = { history: 'discussion' }

const NAV_LINK = [
  'flex h-16 flex-col items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground',
  'md:h-auto md:flex-row md:justify-start md:gap-3 md:rounded-md md:px-3 md:py-2 md:text-sm md:hover:bg-accent',
  'aria-[current=page]:font-medium aria-[current=page]:text-primary md:aria-[current=page]:bg-primary/10',
  FOCUS_RING,
  'max-md:focus-visible:ring-inset',
].join(' ')

const TAB_PARENT_CURRENT = 'max-md:font-medium max-md:text-primary'

function ShellNavLink({ item, current }: { item: NavItem; current: ShellSection }) {
  const Icon = item.icon
  const isCurrent = item.section === current
  const isTabParent = TAB_PARENT[current] === item.section
  return (
    <Link
      href={item.href}
      aria-current={isCurrent ? 'page' : undefined}
      className={isTabParent ? `${NAV_LINK} ${TAB_PARENT_CURRENT}` : NAV_LINK}
    >
      <Icon aria-hidden="true" className="h-5 w-5 md:h-4 md:w-4" />
      {item.label}
    </Link>
  )
}

function ShellNav({ current }: { current: ShellSection }) {
  return (
    <nav
      aria-label="Main"
      className="col-span-2 row-start-3 border-t border-border md:flex-1 md:border-t-0 md:px-3 md:py-4"
    >
      <div className="flex md:block md:space-y-6">
        {NAV_GROUPS.map(group => (
          <div key={group.id} className="contents md:block">
            <p id={group.id} className="hidden px-3 pb-2 text-sm font-semibold text-muted-foreground md:block">
              {group.label}
            </p>
            <ul aria-labelledby={group.id} className="contents md:block md:space-y-1">
              {group.items.map(item => (
                <li
                  key={item.section}
                  className={SECTIONS_WITHOUT_A_TAB.includes(item.section) ? 'hidden md:block' : 'flex-1'}
                >
                  <ShellNavLink item={item} current={current} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  )
}

function useKeepFocusedFieldClearOfActionBar() {
  const mouseButtonHeld = useRef(false)

  useEffect(() => {
    const press = (event: PointerEvent) => {
      mouseButtonHeld.current = event.pointerType === 'mouse'
    }
    const release = () => {
      mouseButtonHeld.current = false
    }
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
    return () => {
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
    }
  }, [])

  return (event: FocusEvent) => {
    if (!mouseButtonHeld.current && event.target.matches(':focus-visible')) {
      event.target.scrollIntoView({ block: 'nearest' })
    }
  }
}

interface AppShellProps {
  user: MenuUser
  current: ShellSection
  onOpenSettings: () => void
  children: ReactNode
}

export default function AppShell({ user, current, onOpenSettings, children }: AppShellProps) {
  const keepFocusedFieldClearOfActionBar = useKeepFocusedFieldClearOfActionBar()
  return (
    <div className="grid h-dvh grid-cols-[1fr_auto] grid-rows-[auto_1fr_auto] md:grid-cols-[14rem_1fr]">
      <div className="contents md:col-start-1 md:row-span-3 md:row-start-1 md:flex md:min-h-0 md:flex-col md:border-r md:border-border">
        <Link
          href="/"
          className={`col-start-1 row-start-1 flex h-14 items-center border-b border-border px-4 md:h-auto md:border-b-0 md:px-6 md:pt-6 md:pb-2 ${FOCUS_RING_INSET}`}
        >
          <h1 className="text-xl font-bold text-foreground">Eagle</h1>
        </Link>

        <ShellNav current={current} />

        <div className="col-start-2 row-start-1 flex items-center gap-2 border-b border-border px-4 md:border-t md:border-b-0 md:px-4 md:py-4">
          <UserMenu user={user} />
          <span className="hidden min-w-0 flex-1 truncate text-sm text-foreground md:block">
            {user.displayName || user.email}
          </span>
          <button
            type="button"
            aria-label="Settings"
            title="Settings"
            onClick={onOpenSettings}
            className={`rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground ${FOCUS_RING}`}
          >
            <SlidersHorizontal aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
      </div>

      <main
        onFocus={keepFocusedFieldClearOfActionBar}
        className="col-span-2 row-start-2 min-h-0 overflow-y-auto scroll-pt-2 scroll-pb-20 md:col-span-1 md:col-start-2 md:row-span-3 md:row-start-1">
        {children}
      </main>
    </div>
  )
}
