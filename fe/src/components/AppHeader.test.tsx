import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import type { User } from 'firebase/auth'

vi.mock('@/lib/firebase', () => ({ auth: {} }))
vi.mock('firebase/auth', () => ({ signOut: vi.fn() }))

import AppHeader from './AppHeader'

const fakeUser = { uid: 'u1', displayName: 'Jane' } as User

describe('AppHeader', () => {
  it('renders Eagle as a heading linking home', () => {
    render(<AppHeader user={fakeUser} onOpenSettings={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Eagle' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Eagle' })).toHaveAttribute('href', '/')
  })

  it('links to the mistakes page by default', () => {
    render(<AppHeader user={fakeUser} onOpenSettings={vi.fn()} />)

    expect(screen.getByRole('link', { name: 'Mistakes' })).toHaveAttribute('href', '/mistakes')
  })


  it('opens settings when the gear is clicked', () => {
    const onOpenSettings = vi.fn()
    render(<AppHeader user={fakeUser} onOpenSettings={onOpenSettings} />)

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))

    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('renders the user menu', () => {
    render(<AppHeader user={fakeUser} onOpenSettings={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveTextContent('J')
  })

  it('shows the discussion link by default', () => {
    render(<AppHeader user={fakeUser} onOpenSettings={vi.fn()} />)

    expect(screen.getByRole('link', { name: 'Discussion' })).toHaveAttribute('href', '/discussion')
  })


  it('shows the phrases link by default', () => {
    render(<AppHeader user={fakeUser} onOpenSettings={vi.fn()} />)

    expect(screen.getByRole('link', { name: 'Phrases' })).toHaveAttribute('href', '/phrases')
  })


  it('keeps every section link on a section page, so the nav does not shift', () => {
    render(<AppHeader user={fakeUser} onOpenSettings={vi.fn()} current="mistakes" />)

    expect(screen.getByRole('link', { name: 'Mistakes' })).toHaveAttribute('href', '/mistakes')
    expect(screen.getByRole('link', { name: 'Phrases' })).toHaveAttribute('href', '/phrases')
    expect(screen.getByRole('link', { name: 'Discussion' })).toHaveAttribute('href', '/discussion')
  })

  it('marks only the current section link as the current page', () => {
    render(<AppHeader user={fakeUser} onOpenSettings={vi.fn()} current="phrases" />)

    expect(screen.getByRole('link', { name: 'Phrases' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Mistakes' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Discussion' })).not.toHaveAttribute('aria-current')
  })

  it('marks no section link on the practice page', () => {
    render(<AppHeader user={fakeUser} onOpenSettings={vi.fn()} />)

    for (const name of ['Mistakes', 'Phrases', 'Discussion']) {
      expect(screen.getByRole('link', { name })).not.toHaveAttribute('aria-current')
    }
  })
})
