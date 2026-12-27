import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/firebase', () => ({ auth: {} }))
vi.mock('firebase/auth', () => ({ signOut: vi.fn() }))

import AppShell, { type ShellSection } from './AppShell'
import type { MenuUser } from './UserMenu'

const fakeUser: MenuUser = { displayName: 'Jane', email: 'jane@example.com', photoURL: null }

function renderShell(current: ShellSection = 'translate', onOpenSettings = vi.fn(), user: MenuUser = fakeUser) {
  return render(
    <AppShell user={user} current={current} onOpenSettings={onOpenSettings}>
      <p>page body</p>
    </AppShell>
  )
}

function linksIn(listName: string) {
  return within(screen.getByRole('list', { name: listName })).getAllByRole('link')
}

describe('AppShell', () => {
  it('renders Eagle as a heading linking home', () => {
    renderShell()

    expect(screen.getByRole('heading', { name: 'Eagle' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Eagle' })).toHaveAttribute('href', '/')
  })

  it('lists the practice sections', () => {
    renderShell()

    const links = linksIn('Practice')
    expect(links.map(link => link.textContent)).toEqual(['Translate', 'Discussion'])
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/', '/discussion'])
  })

  it('lists the review sections', () => {
    renderShell()

    const links = linksIn('Review')
    expect(links.map(link => link.textContent)).toEqual(['Mistakes', 'Phrases', 'History'])
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      '/mistakes',
      '/phrases',
      '/discussion/history',
    ])
  })

  it.each([
    ['translate', 'Translate'],
    ['discussion', 'Discussion'],
    ['mistakes', 'Mistakes'],
    ['phrases', 'Phrases'],
    ['history', 'History'],
  ] as const)('marks only %s as the current page', (section, label) => {
    renderShell(section)

    const nav = screen.getByRole('navigation', { name: 'Main' })
    const current = within(nav)
      .getAllByRole('link')
      .filter(link => link.getAttribute('aria-current') === 'page')
    expect(current.map(link => link.textContent)).toEqual([label])
  })

  it('opens settings when Settings is clicked', () => {
    const onOpenSettings = vi.fn()
    renderShell('translate', onOpenSettings)

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))

    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('renders the user menu', () => {
    renderShell()

    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveTextContent('J')
  })

  it('shows the account name next to the menu', () => {
    renderShell()

    expect(screen.getByText('Jane')).toBeInTheDocument()
  })

  it('shows the email when the account has no name', () => {
    renderShell('translate', vi.fn(), { ...fakeUser, displayName: null })

    expect(screen.getByText('jane@example.com')).toBeInTheDocument()
  })

  it('renders the page inside the main landmark', () => {
    renderShell()

    expect(within(screen.getByRole('main')).getByText('page body')).toBeInTheDocument()
  })
})
