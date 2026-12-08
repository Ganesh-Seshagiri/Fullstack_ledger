'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { getAccountBalance, getAccounts } from '../api/endpoints'
import type { Account, AccountBalanceResponse, AccountStatus } from '../types/api'

export interface BalanceEntryState {
  status: 'loading' | 'success' | 'error'
  data?: AccountBalanceResponse
  error?: string
}

export interface CurrencyTotalSummary {
  currency: string
  total: number
  isPartial: boolean
  resolvedCount: number
  accountCount: number
}

const MAX_BALANCE_CONCURRENCY = 4
const BALANCE_STALE_MS = 30_000

export function useAccountsWithBalances({
  page = 1,
  limit = 50,
  statusFilter,
}: {
  page?: number
  limit?: number
  statusFilter?: AccountStatus
} = {}) {
  const queryClient = useQueryClient()
  const [balancesById, setBalancesById] = useState<Record<string, BalanceEntryState>>({})
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null)
  const [isRefreshingBalances, setIsRefreshingBalances] = useState(false)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const accountsQuery = useQuery({
    queryKey: ['accounts', { page, limit, status: statusFilter ?? 'ALL' }],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      getAccounts({ page, limit, status: statusFilter }, { signal }),
  })

  const accounts = accountsQuery.data?.accounts ?? []

  const fetchBalancesForAccounts = useCallback(
    async (targetAccounts: Account[], forceRefresh = false) => {
      const currentRequestId = ++requestIdRef.current

      if (targetAccounts.length === 0) {
        setBalancesById({})
        setLastRefreshedAt(new Date())
        return
      }

      const now = Date.now()
      const freshFromCache: Record<string, BalanceEntryState> = {}
      const pendingAccounts: Account[] = []

      for (const acc of targetAccounts) {
        if (!forceRefresh) {
          const cachedData = queryClient.getQueryData<AccountBalanceResponse>([
            'account-balance',
            acc._id,
          ])
          const queryState = queryClient.getQueryState(['account-balance', acc._id])
          const isFresh =
            Boolean(cachedData) &&
            Boolean(queryState) &&
            queryState!.status === 'success' &&
            !queryState!.isInvalidated &&
            now - queryState!.dataUpdatedAt < BALANCE_STALE_MS

          if (isFresh && cachedData) {
            freshFromCache[acc._id] = { status: 'success', data: cachedData }
            continue
          }
        }
        pendingAccounts.push(acc)
      }

      // If every requested balance is already fresh in TanStack Query cache, avoid loading states or extra renders.
      if (pendingAccounts.length === 0) {
        setBalancesById((prev) => {
          const sameKeys =
            Object.keys(prev).length === targetAccounts.length &&
            targetAccounts.every(
              (acc) =>
                prev[acc._id]?.status === 'success' &&
                prev[acc._id]?.data === freshFromCache[acc._id]?.data,
            )
          return sameKeys ? prev : freshFromCache
        })
        setLastRefreshedAt((prev) => prev ?? new Date())
        return
      }

      setIsRefreshingBalances(true)
      setBalancesById((prev) => {
        const next: Record<string, BalanceEntryState> = { ...freshFromCache }
        for (const acc of pendingAccounts) {
          const existing =
            prev[acc._id] ??
            (() => {
              const stale = queryClient.getQueryData<AccountBalanceResponse>([
                'account-balance',
                acc._id,
              ])
              return stale ? { status: 'success' as const, data: stale } : undefined
            })()
          next[acc._id] = { status: 'loading', data: existing?.data }
        }
        return next
      })

      for (let i = 0; i < pendingAccounts.length; i += MAX_BALANCE_CONCURRENCY) {
        const chunk = pendingAccounts.slice(i, i + MAX_BALANCE_CONCURRENCY)
        const chunkEntries = await Promise.all(
          chunk.map(async (account): Promise<[string, BalanceEntryState]> => {
            try {
              const data = forceRefresh
                ? await queryClient.fetchQuery({
                    queryKey: ['account-balance', account._id],
                    queryFn: ({ signal }) => getAccountBalance(account._id, signal),
                    staleTime: 0,
                  })
                : await queryClient.ensureQueryData({
                    queryKey: ['account-balance', account._id],
                    queryFn: ({ signal }) => getAccountBalance(account._id, signal),
                    staleTime: BALANCE_STALE_MS,
                  })
              return [account._id, { status: 'success', data }]
            } catch (error) {
              const message =
                error instanceof Error ? error.message : 'Unable to retrieve balance'
              return [account._id, { status: 'error', error: message }]
            }
          }),
        )

        if (!mountedRef.current || requestIdRef.current !== currentRequestId) {
          return
        }

        setBalancesById((prev) => {
          const updated = { ...prev }
          for (const [id, entry] of chunkEntries) {
            updated[id] = entry
          }
          return updated
        })
      }

      if (mountedRef.current && requestIdRef.current === currentRequestId) {
        setLastRefreshedAt(new Date())
        setIsRefreshingBalances(false)
      }
    },
    [queryClient],
  )

  useEffect(() => {
    if (accountsQuery.isSuccess) {
      void fetchBalancesForAccounts(accounts, false)
    }
  }, [accountsQuery.isSuccess, accounts, fetchBalancesForAccounts])

  const refreshAll = useCallback(async () => {
    const result = await accountsQuery.refetch()
    const freshAccounts = result.data?.accounts ?? []
    await fetchBalancesForAccounts(freshAccounts, true)
  }, [accountsQuery, fetchBalancesForAccounts])

  const refreshSingleBalance = useCallback(
    async (accountId: string) => {
      setBalancesById((prev) => ({
        ...prev,
        [accountId]: { status: 'loading', data: prev[accountId]?.data },
      }))
      try {
        const data = await queryClient.fetchQuery({
          queryKey: ['account-balance', accountId],
          queryFn: ({ signal }) => getAccountBalance(accountId, signal),
          staleTime: 0,
        })
        setBalancesById((prev) => ({
          ...prev,
          [accountId]: { status: 'success', data },
        }))
        setLastRefreshedAt(new Date())
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to retrieve balance'
        setBalancesById((prev) => ({
          ...prev,
          [accountId]: { status: 'error', error: message },
        }))
      }
    },
    [queryClient],
  )

  // Synchronously read cached balances so tab transitions never flash "Loading..." for warm entries.
  const resolvedBalancesById = useMemo(() => {
    const resolved: Record<string, BalanceEntryState> = {}
    for (const acc of accounts) {
      const local = balancesById[acc._id]
      if (local) {
        resolved[acc._id] = local
        continue
      }
      const cached = queryClient.getQueryData<AccountBalanceResponse>([
        'account-balance',
        acc._id,
      ])
      if (cached) {
        resolved[acc._id] = { status: 'success', data: cached }
      }
    }
    return resolved
  }, [accounts, balancesById, queryClient])

  const currencyTotals = useMemo<CurrencyTotalSummary[]>(() => {
    const grouped = new Map<string, CurrencyTotalSummary>()

    for (const account of accounts) {
      const code = account.currency.toUpperCase()
      const current = grouped.get(code) ?? {
        currency: code,
        total: 0,
        isPartial: false,
        resolvedCount: 0,
        accountCount: 0,
      }
      current.accountCount += 1

      const entry = resolvedBalancesById[account._id]
      if (entry?.status === 'success' && entry.data) {
        current.total += entry.data.balance
        current.resolvedCount += 1
      } else {
        current.isPartial = true
      }

      grouped.set(code, current)
    }

    return Array.from(grouped.values())
  }, [accounts, resolvedBalancesById])

  const statusCounts = useMemo(() => {
    return accounts.reduce(
      (acc, item) => {
        acc[item.status] += 1
        return acc
      },
      { ACTIVE: 0, FROZEN: 0, CLOSED: 0 } as Record<AccountStatus, number>,
    )
  }, [accounts])

  const hasBalanceErrors = useMemo(
    () => Object.values(resolvedBalancesById).some((entry) => entry.status === 'error'),
    [resolvedBalancesById],
  )

  return {
    accountsQuery,
    accounts,
    pagination: accountsQuery.data?.pagination,
    balancesById: resolvedBalancesById,
    currencyTotals,
    statusCounts,
    hasBalanceErrors,
    isRefreshingBalances,
    lastRefreshedAt,
    refreshAll,
    refreshSingleBalance,
  }
}
