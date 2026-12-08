'use client'

import React, { useMemo } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { SessionProvider } from '../hooks/useSession'
import { createAppQueryClient } from './queryClient'

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = useMemo(() => createAppQueryClient(), [])

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>{children}</SessionProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
