import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

import { signOut as endSession } from '@/features/auth/api'
import { queryClient } from '@/shared/api/query'
import { clearSession, hasSession, markSession } from '@/shared/lib/session'

type AuthState = {
  /** whether the last answer from the API was "you are signed in"; the cookie itself is unreadable */
  isAuthenticated: boolean
  /** the API has just set the session cookie; this only remembers the answer */
  signIn: () => void
  /** revoke this device's session and forget the answer */
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | undefined>(undefined)

export function useAuth(): AuthState {
  const value = useContext(AuthContext)

  if (value === undefined) {
    throw new Error('useAuth is only available inside <AuthProvider>')
  }

  return value
}

/**
 * The browser's credential is a cookie the shell cannot read, so this is only the shell's belief
 * about it: set after a sign-in the API accepted, cleared by any `401` and by signing out.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(() => hasSession())

  const signIn = useCallback(() => {
    markSession()
    setSignedIn(true)
  }, [])

  const signOut = useCallback(async () => {
    await endSession()
    // nothing another credential cached may outlive the session that read it
    queryClient.clear()
    clearSession()
    setSignedIn(false)
  }, [])

  const value = useMemo(
    () => ({ isAuthenticated: signedIn, signIn, signOut }),
    [signedIn, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
