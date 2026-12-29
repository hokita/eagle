'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { signOut } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { FOCUS_RING, FOCUS_RING_INSET } from '@/lib/focus-ring'

export type MenuUser = Pick<User, 'displayName' | 'photoURL' | 'email'>

interface Props {
  user: MenuUser
}

function initialOf(user: MenuUser): string {
  return (user.displayName || user.email || '').charAt(0).toUpperCase()
}

export default function UserMenu({ user }: Props) {
  const [open, setOpen] = useState(false)
  const [photoFailed, setPhotoFailed] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [])

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-border bg-background text-sm font-medium text-foreground ${FOCUS_RING}`}
      >
        {user.photoURL && !photoFailed ? (
          <Image
            src={user.photoURL}
            alt=""
            width={32}
            height={32}
            unoptimized
            onError={() => setPhotoFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          initialOf(user)
        )}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-48 bg-card rounded-md shadow-lg border border-border py-1 z-50 md:right-auto md:left-0 md:top-auto md:bottom-full md:mt-0 md:mb-2"
        >
          <div className="px-4 py-2 text-sm text-foreground font-medium border-b border-border">
            {user.displayName ?? user.email}
          </div>
          <button
            role="menuitem"
            onClick={() => signOut(auth)}
            className={`w-full text-left px-4 py-2 text-sm text-destructive hover:bg-accent cursor-pointer ${FOCUS_RING_INSET}`}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
