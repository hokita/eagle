'use client'

import { useState } from 'react'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { Button } from '@/components/ui/button'
import Image from 'next/image'

const SIGN_IN_ERROR = 'Sign-in failed. Please try again.'

export default function LoginScreen() {
  const [error, setError] = useState<string | null>(null)

  async function handleSignIn() {
    setError(null)
    try {
      await signInWithPopup(auth, new GoogleAuthProvider())
    } catch {
      setError(SIGN_IN_ERROR)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-6">
          <Image src="/eagle-thumbnail.png" alt="Eagle logo" width={40} height={40} />
          <h1 className="text-title font-bold text-foreground">Eagle</h1>
        </div>
        <Button onClick={handleSignIn}>Sign in with Google</Button>
        {error && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
