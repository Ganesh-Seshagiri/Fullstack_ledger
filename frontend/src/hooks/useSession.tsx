'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError, subscribeUnauthorized } from '../api/client'
import { getAccounts, logoutUser } from '../api/endpoints'
import type { SessionReceipt, UserProfile } from '../types/api'

const PROFILE_STORAGE_KEY = 'ledger_profile_display_v1'

export type SessionStatus = 'checking' | 'authenticated' | 'unauthenticated' | 'backend_unreachable'

interface SessionContextValue {
  status: SessionStatus
  user: UserProfile | null
  sessionReceipts: SessionReceipt[]
  logoutWarning: string | null
  setAuthenticatedUser: (user: UserProfile) => void
  recordSessionReceipt: (receipt: SessionReceipt) => void
  signOut: () => Promise<{ serverRevoked: boolean; message?: string }>
  revalidateSession: () => Promise<void>
  clearLogoutWarning: () => void
}

const SessionContext = createContext<SessionContextValue | null>(null)

function readStoredProfile(): UserProfile | null {
  try {
    const raw = window.sessionStorage.getItem(PROFILE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<UserProfile>
    if (
      typeof parsed._id === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.name === 'string'
    ) {
      return { _id: parsed._id, email: parsed.email, name: parsed.name }
    }
    return null
  } catch {
    return null
  }
}

function writeStoredProfile(user: UserProfile | null): void {
  try {
    if (user) {
      window.sessionStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(user))
    } else {
      window.sessionStorage.removeItem(PROFILE_STORAGE_KEY)
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<SessionStatus>('checking')
  const [user, setUser] = useState<UserProfile | null>(() => readStoredProfile())
  const [sessionReceipts, setSessionReceipts] = useState<SessionReceipt[]>([])
  const [logoutWarning, setLogoutWarning] = useState<string | null>(null)

  const clearLocalSession = useCallback(() => {
    setUser(null)
    writeStoredProfile(null)
    setSessionReceipts([])
    queryClient.clear()
  }, [queryClient])

  const revalidateSession = useCallback(async () => {
    setStatus('checking')
    try {
      const accountsData = await getAccounts(
        { page: 1, limit: 100 },
        { suppressUnauthorizedEvent: true },
      )
      queryClient.setQueryData(
        ['accounts', { page: 1, limit: 100, status: 'ALL' }],
        accountsData,
      )
      setStatus('authenticated')
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'unauthorized') {
        clearLocalSession()
        setStatus('unauthenticated')
        return
      }
      if (error instanceof ApiError && (error.kind === 'offline' || error.kind === 'timeout')) {
        setStatus('backend_unreachable')
        return
      }
      setStatus('unauthenticated')
    }
  }, [clearLocalSession])

  useEffect(() => {
    void revalidateSession()
  }, [revalidateSession])

  useEffect(() => {
    return subscribeUnauthorized(() => {
      clearLocalSession()
      setStatus('unauthenticated')
    })
  }, [clearLocalSession])

  const setAuthenticatedUser = useCallback(
    (nextUser: UserProfile) => {
      setLogoutWarning(null)
      setUser(nextUser)
      writeStoredProfile(nextUser)
      setStatus('authenticated')
      void queryClient.prefetchQuery({
        queryKey: ['accounts', { page: 1, limit: 100, status: 'ALL' }],
        queryFn: ({ signal }) => getAccounts({ page: 1, limit: 100 }, { signal }),
      })
    },
    [queryClient],
  )

  const recordSessionReceipt = useCallback((receipt: SessionReceipt) => {
    setSessionReceipts((prev) => [receipt, ...prev].slice(0, 20))
  }, [])

  const signOut = useCallback(async () => {
    try {
      const response = await logoutUser()
      clearLocalSession()
      setLogoutWarning(null)
      setStatus('unauthenticated')
      return { serverRevoked: true, message: response.message }
    } catch (error) {
      clearLocalSession()
      const msg =
        error instanceof Error
          ? error.message
          : 'Local session cleared, but server-side session revocation could not be confirmed.'
      setLogoutWarning(
        `Local session cleared, but server sign-out could not be confirmed (${msg}).`,
      )
      setStatus('unauthenticated')
      return { serverRevoked: false, message: msg }
    }
  }, [clearLocalSession])

  const clearLogoutWarning = useCallback(() => setLogoutWarning(null), [])

  return (
    <SessionContext.Provider
      value={{
        status,
        user,
        sessionReceipts,
        logoutWarning,
        setAuthenticatedUser,
        recordSessionReceipt,
        signOut,
        revalidateSession,
        clearLogoutWarning,
      }}
    >
      {children}
    </SessionContext.Provider>
  )
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) {
    throw new Error('useSession must be used inside SessionProvider')
  }
  return ctx
}
