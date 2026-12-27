import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/firebase', () => ({ auth: {} }))
vi.mock('firebase/auth', () => ({ signOut: vi.fn() }))

import { signOut } from 'firebase/auth'
import UserMenu, { type MenuUser } from './UserMenu'

const fakeUser: MenuUser = {
  displayName: 'Jane Doe',
  photoURL: 'https://example.com/avatar.jpg',
  email: 'jane@example.com',
}

const accountButton = () => screen.getByRole('button', { name: 'Account menu' })

beforeEach(() => {
  vi.clearAllMocks()
})

describe('UserMenu', () => {
  it('shows the user photo inside the account button', () => {
    render(<UserMenu user={fakeUser} />)
    expect(accountButton().querySelector('img')).toHaveAttribute('src', fakeUser.photoURL)
  })

  it('shows the first letter of the name when the account has no photo', () => {
    render(<UserMenu user={{ ...fakeUser, photoURL: null }} />)
    expect(accountButton().querySelector('img')).toBeNull()
    expect(accountButton()).toHaveTextContent('J')
  })

  it('falls back to the email initial when the account has no name or photo', () => {
    render(<UserMenu user={{ displayName: null, photoURL: null, email: 'kai@example.com' }} />)
    expect(accountButton()).toHaveTextContent('K')
  })

  it('swaps a photo that fails to load for the initial', () => {
    render(<UserMenu user={fakeUser} />)
    const img = accountButton().querySelector('img')
    expect(img).not.toBeNull()
    if (img) fireEvent.error(img)
    expect(accountButton().querySelector('img')).toBeNull()
    expect(accountButton()).toHaveTextContent('J')
  })

  it('does not show the dropdown menu initially', () => {
    render(<UserMenu user={fakeUser} />)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(accountButton()).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens the dropdown menu when the account button is clicked', () => {
    render(<UserMenu user={fakeUser} />)
    fireEvent.click(accountButton())
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(accountButton()).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows a Sign out button inside the dropdown', () => {
    render(<UserMenu user={fakeUser} />)
    fireEvent.click(accountButton())
    expect(screen.getByRole('menuitem', { name: /sign out/i })).toBeInTheDocument()
  })

  it('calls signOut when Sign out is clicked', () => {
    render(<UserMenu user={fakeUser} />)
    fireEvent.click(accountButton())
    fireEvent.click(screen.getByRole('menuitem', { name: /sign out/i }))
    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it('closes the dropdown when clicking outside', () => {
    render(<UserMenu user={fakeUser} />)
    fireEvent.click(accountButton())
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('closes the dropdown when the account button is clicked again', () => {
    render(<UserMenu user={fakeUser} />)
    fireEvent.click(accountButton())
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.click(accountButton())
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('displays the user name inside the dropdown', () => {
    render(<UserMenu user={fakeUser} />)
    fireEvent.click(accountButton())
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
  })
})
