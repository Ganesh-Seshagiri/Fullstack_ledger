'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Landmark, Plus, RefreshCw } from 'lucide-react'
import { AccountsTable } from '../../components/financial/AccountsTable'
import { CreateAccountDialog } from '../../components/financial/CreateAccountDialog'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Pagination } from '../../components/ui/Pagination'
import { Skeleton } from '../../components/ui/Skeleton'
import { useAccountsWithBalances } from '../../hooks/useAccountsWithBalances'
import type { AccountStatus } from '../../types/api'
import styles from './AccountsPage.module.css'

const STATUS_FILTERS: Array<{ label: string; value: 'ALL' | AccountStatus }> = [
  { label: 'All statuses', value: 'ALL' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Frozen', value: 'FROZEN' },
  { label: 'Closed', value: 'CLOSED' },
]

export function AccountsPage() {
  const searchParams = useSearchParams()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL')
  const [idQuery, setIdQuery] = useState(() => searchParams.get('q') ?? '')
  const [createOpen, setCreateOpen] = useState(false)
  const [createdId, setCreatedId] = useState<string | null>(null)

  useEffect(() => {
    const q = searchParams.get('q')
    if (q !== null) setIdQuery(q)
  }, [searchParams])

  const {
    accountsQuery,
    accounts,
    pagination,
    balancesById,
    hasBalanceErrors,
    isRefreshingBalances,
    refreshAll,
  } = useAccountsWithBalances({
    page,
    limit: 10,
    statusFilter: statusFilter === 'ALL' ? undefined : statusFilter,
  })

  const filteredAccounts = useMemo(() => {
    const trimmed = idQuery.trim().toLowerCase()
    if (!trimmed) return accounts
    return accounts.filter((acc) => acc._id.toLowerCase().includes(trimmed))
  }, [accounts, idQuery])

  return (
    <div className={`${styles.page} page-enter`}>
      <div className={styles.header}>
        <div>
          <h1 className="type-page-heading">Accounts</h1>
          <p className={styles.subtitle}>
            Manage ledger accounts and inspect live balances derived from immutable entries.
          </p>
        </div>

        <div className={styles.headerActions}>
          <Button
            variant="secondary"
            loading={isRefreshingBalances || accountsQuery.isFetching}
            onClick={() => void refreshAll()}
          >
            <RefreshCw size={14} aria-hidden />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus size={15} aria-hidden />
            Create account
          </Button>
        </div>
      </div>

      {createdId && (
        <Banner
          tone="success"
          title="Account created"
          action={<Link href={`/accounts/${createdId}`}>View account</Link>}
        >
          Account <span className="mono">{createdId}</span> has been added.
        </Banner>
      )}

      {accountsQuery.isError && (
        <Banner
          tone="error"
          title="Unable to retrieve accounts"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refreshAll()}>
              Retry
            </Button>
          }
        >
          {accountsQuery.error instanceof Error
            ? accountsQuery.error.message
            : 'Request failed.'}
        </Banner>
      )}

      {hasBalanceErrors && (
        <Banner tone="warning" title="Some balances could not be retrieved">
          Rows marked Unavailable failed their balance lookup. Use Refresh to retry.
        </Banner>
      )}

      <div className={styles.toolbar}>
        <div role="tablist" aria-label="Filter accounts by status" className={styles.tabs}>
          {STATUS_FILTERS.map((tab) => {
            const active = statusFilter === tab.value
            return (
              <button
                key={tab.value}
                role="tab"
                type="button"
                aria-selected={active}
                className={`${styles.tab} ${active ? styles.tabActive : ''}`.trim()}
                onClick={() => {
                  setStatusFilter(tab.value)
                  setPage(1)
                }}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className={styles.searchWrap}>
          <label htmlFor="account-id-filter" className="sr-only">
            Filter retrieved accounts by ID
          </label>
          <input
            id="account-id-filter"
            type="search"
            value={idQuery}
            onChange={(e) => setIdQuery(e.target.value)}
            placeholder="Filter by account ID…"
            className={styles.searchInput}
          />
        </div>
      </div>

      {accountsQuery.isPending ? (
        <Skeleton width="100%" height={240} />
      ) : filteredAccounts.length === 0 ? (
        <EmptyState
          icon={<Landmark size={20} aria-hidden />}
          title={
            idQuery.trim()
              ? 'No matching account on this page'
              : statusFilter !== 'ALL'
                ? `No ${statusFilter.toLowerCase()} accounts`
                : 'No accounts yet'
          }
          description={
            idQuery.trim()
              ? 'Clear the local ID filter or check another page.'
              : 'Create a ledger account to start receiving or transferring funds.'
          }
          action={
            idQuery.trim() ? (
              <Button variant="secondary" onClick={() => setIdQuery('')}>
                Clear filter
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus size={15} aria-hidden />
                Create account
              </Button>
            )
          }
        />
      ) : (
        <div
          style={{
            opacity: accountsQuery.isPlaceholderData ? 0.68 : 1,
            transition: 'opacity 160ms var(--ease-standard)',
          }}
        >
          <AccountsTable accounts={filteredAccounts} balancesById={balancesById} />
          {pagination && (
            <Pagination
              pagination={pagination}
              onPageChange={setPage}
              disabled={accountsQuery.isFetching}
            />
          )}
        </div>
      )}

      <CreateAccountDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(acc) => {
          setCreatedId(acc._id)
          setPage(1)
        }}
      />
    </div>
  )
}
