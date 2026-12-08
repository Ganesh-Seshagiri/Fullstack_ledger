'use client'

import { useQuery } from '@tanstack/react-query'
import { checkBackendHealth } from '../api/endpoints'

export type BackendReachability = 'checking' | 'reachable' | 'unreachable'

export function useBackendHealth() {
  const query = useQuery({
    queryKey: ['backend-health'],
    queryFn: ({ signal }) => checkBackendHealth(signal),
    staleTime: 60_000,
    retry: false,
  })

  const state: BackendReachability = query.isPending
    ? 'checking'
    : query.isSuccess && query.data.status === 'ok'
      ? 'reachable'
      : 'unreachable'

  return {
    state,
    message: query.data?.message,
    refetch: query.refetch,
    isFetching: query.isFetching,
  }
}
