import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/client'

export function createAppQueryClient(options: { disableRetry?: boolean } = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 45_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: options.disableRetry
          ? false
          : (failureCount, error) => {
              if (error instanceof ApiError) {
                if (
                  error.kind === 'unauthorized' ||
                  error.kind === 'forbidden' ||
                  error.kind === 'validation' ||
                  error.kind === 'not_found'
                ) {
                  return false
                }
              }
              return failureCount < 1
            },
      },
      mutations: {
        // Money-moving and account-creating mutations must never auto-retry silently.
        retry: false,
      },
    },
  })
}
