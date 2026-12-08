'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeftRight, ArrowUpRight, Landmark, Plus, RefreshCw } from 'lucide-react'
import { getTransactions } from '../../api/endpoints'
import { CreateAccountDialog } from '../../components/financial/CreateAccountDialog'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton } from '../../components/ui/Skeleton'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useAccountsWithBalances } from '../../hooks/useAccountsWithBalances'
import { useSession } from '../../hooks/useSession'
import type { AccountStatus } from '../../types/api'
import { formatCurrency, formatDateTime, formatShortId } from '../../utils/format'
import styles from './OverviewPage.module.css'

type AccountTab = 'ALL' | 'ACTIVE' | 'FROZEN'

export function OverviewPage() {
  const router = useRouter()
  const { sessionReceipts } = useSession()
  const [createOpen, setCreateOpen] = useState(false)
  const [createdBanner, setCreatedBanner] = useState<string | null>(null)
  const [accountTab, setAccountTab] = useState<AccountTab>('ALL')

  const {
    accountsQuery,
    accounts,
    pagination,
    balancesById,
    currencyTotals,
    statusCounts,
    hasBalanceErrors,
    isRefreshingBalances,
    lastRefreshedAt,
    refreshAll,
  } = useAccountsWithBalances({ page: 1, limit: 100 })

  const recentTxQuery = useQuery({
    queryKey: ['transactions', { page: 1, limit: 5 }],
    queryFn: ({ signal }) => getTransactions({ page: 1, limit: 5 }, signal),
  })

  const totalAccountsCount = pagination?.total ?? accounts.length
  const hasAccounts = accounts.length > 0
  const transactions = recentTxQuery.data?.transactions ?? []

  const visibleAccounts = useMemo(() => {
    const filtered =
      accountTab === 'ALL'
        ? accounts
        : accounts.filter((a) => a.status === (accountTab as AccountStatus))
    return filtered.slice(0, 3)
  }, [accounts, accountTab])

  const isSyncing = isRefreshingBalances || accountsQuery.isFetching

  return (
    <div className={`${styles.page} page-enter`}>
      <h1 className="sr-only">Overview</h1>

      {createdBanner && (
        <Banner
          tone="success"
          title="Account created"
          action={
            <Link href={`/accounts/${createdBanner}`} className={styles.inlineLink}>
              View account
            </Link>
          }
        >
          New INR ledger account <span className="mono">{createdBanner}</span> is active.
        </Banner>
      )}

      {accountsQuery.isError && (
        <Banner
          tone="error"
          title="Unable to load accounts"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refreshAll()}>
              Retry
            </Button>
          }
        >
          {accountsQuery.error instanceof Error
            ? accountsQuery.error.message
            : 'Could not retrieve your ledger accounts.'}
        </Banner>
      )}

      {hasBalanceErrors && (
        <Banner
          tone="warning"
          title="Partial balance availability"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refreshAll()}>
              Retry balances
            </Button>
          }
        >
          One or more account balance requests failed. Totals below exclude unavailable
          balances and are marked as partial.
        </Banner>
      )}

      {/* Top Row: Derived Balance Card (span 8) + Primary Actions Card (span 4) */}
      <div className={styles.topRow}>
        <section aria-labelledby="balance-summary-heading" className={styles.balanceCard}>
          <div className={styles.cardHeader}>
            <h2 id="balance-summary-heading" className={styles.cardTitle}>
              Total balance
            </h2>
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={isSyncing}
              className={styles.refreshTrigger}
            >
              <RefreshCw
                size={13}
                className={isSyncing ? styles.spinIcon : ''}
                aria-hidden
              />
              <span>{isSyncing ? 'Syncing…' : 'Refresh'}</span>
            </button>
          </div>

          {accountsQuery.isPending ? (
            <div className={styles.balanceSkeleton}>
              <Skeleton width={220} height={44} />
              <Skeleton width={160} height={18} />
            </div>
          ) : !hasAccounts ? (
            <div className={styles.balanceMain}>
              <p className={`${styles.balanceValue} tabular-nums`}>₹0.00</p>
              <p className={styles.mutedNote}>No ledger accounts created yet.</p>
            </div>
          ) : (
            <div className={styles.currencyStack}>
              {currencyTotals.map((group) => (
                <div key={group.currency} className={styles.currencyBlock}>
                  <div className={styles.valueRow}>
                    <p className={`${styles.balanceValue} tabular-nums`}>
                      {group.resolvedCount === 0
                        ? 'Unavailable'
                        : formatCurrency(group.total, group.currency)}
                    </p>
                    <span className={styles.currencyPill}>{group.currency}</span>
                  </div>
                  {group.isPartial && (
                    <p className={styles.partialNote}>
                      Partial total ({group.resolvedCount} of {group.accountCount}{' '}
                      {group.currency} accounts resolved)
                    </p>
                  )}
                  {pagination && pagination.total > accounts.length && (
                    <p className={styles.mutedNote}>
                      Showing first {accounts.length} of {pagination.total} accounts.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <dl className={styles.statsBar}>
            <div className={styles.statCell}>
              <dt>Accounts</dt>
              <dd className="tabular-nums">
                {accountsQuery.isPending ? '—' : totalAccountsCount}
              </dd>
            </div>
            <div className={styles.statCell}>
              <dt>Active</dt>
              <dd className="tabular-nums">
                {accountsQuery.isPending ? '—' : statusCounts.ACTIVE}
              </dd>
            </div>
            <div className={styles.statCell}>
              <dt>Frozen / Closed</dt>
              <dd className="tabular-nums">
                {accountsQuery.isPending
                  ? '—'
                  : statusCounts.FROZEN + statusCounts.CLOSED}
              </dd>
            </div>
            <div className={styles.statCell}>
              <dt>Last updated</dt>
              <dd className="tabular-nums">
                {lastRefreshedAt
                  ? new Intl.DateTimeFormat('en-IN', { timeStyle: 'short' }).format(
                      lastRefreshedAt,
                    )
                  : '—'}
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="quick-actions-heading" className={styles.actionsCard}>
          <div>
            <h2 id="quick-actions-heading" className={styles.actionsTitle}>
              Move funds
            </h2>
            <p className={styles.actionsSub}>
              Send an atomic double-entry transfer between active accounts in the same currency.
            </p>
          </div>

          <div className={styles.actionStack}>
            <button
              type="button"
              onClick={() => router.push('/transfers')}
              disabled={!hasAccounts}
              className={styles.actionLimeBtn}
            >
              <span className={styles.actionBtnLabel}>
                <ArrowLeftRight size={16} aria-hidden />
                <span>Transfer funds</span>
              </span>
              <ArrowUpRight size={16} className={styles.arrowNudge} aria-hidden />
            </button>
          </div>
        </section>
      </div>

      {/* Middle Row: My Accounts Bento Tiles */}
      <section aria-labelledby="my-accounts-heading" className={styles.accountsCard}>
        <div className={styles.cardHeader}>
          <div>
            <h2 id="my-accounts-heading" className={styles.cardTitle}>
              Accounts
            </h2>
            <p className={styles.cardSubtitle}>
              <span className="tabular-nums">{totalAccountsCount}</span> account
              {totalAccountsCount === 1 ? '' : 's'} on your profile
            </p>
          </div>

          <div className={styles.pillTabRow} role="tablist" aria-label="Filter account tiles">
            {(
              [
                { label: 'All', value: 'ALL' },
                { label: 'Active', value: 'ACTIVE' },
                { label: 'Frozen', value: 'FROZEN' },
              ] as Array<{ label: string; value: AccountTab }>
            ).map((tab) => {
              const active = accountTab === tab.value
              return (
                <button
                  key={tab.value}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setAccountTab(tab.value)}
                  className={`${styles.filterPill} ${active ? styles.filterPillActive : ''}`.trim()}
                >
                  {tab.label}
                </button>
              )
            })}
            <Link href="/accounts" className={styles.viewAllLink}>
              View all
            </Link>
          </div>
        </div>

        <div className={styles.tileGrid}>
          {accountsQuery.isPending ? (
            <>
              <Skeleton width="100%" height={124} />
              <Skeleton width="100%" height={124} />
              <Skeleton width="100%" height={124} />
              <Skeleton width="100%" height={124} />
            </>
          ) : (
            <>
              {visibleAccounts.map((acc, index) => {
                const balanceEntry = balancesById[acc._id]
                const isFeatured = index === 0 && acc.status === 'ACTIVE'
                return (
                  <Link
                    key={acc._id}
                    href={`/accounts/${acc._id}`}
                    className={`${styles.accountTile} ${
                      isFeatured ? styles.accountTileCobalt : ''
                    }`.trim()}
                  >
                    <div className={styles.tileTop}>
                      <span
                        className={`${styles.tileStatusChip} ${
                          isFeatured ? styles.tileChipLight : ''
                        }`.trim()}
                      >
                        {acc.status}
                      </span>
                      <ArrowUpRight size={16} className={styles.arrowNudge} aria-hidden />
                    </div>
                    <div className={styles.tileBottom}>
                      <p className={`${styles.tileId} mono`}>{formatShortId(acc._id)}</p>
                      <p className={`${styles.tileBalance} tabular-nums`}>
                        {!balanceEntry || balanceEntry.status === 'loading'
                          ? 'Loading…'
                          : balanceEntry.status === 'error' || !balanceEntry.data
                            ? 'Unavailable'
                            : formatCurrency(balanceEntry.data.balance, acc.currency)}
                      </p>
                    </div>
                  </Link>
                )
              })}

              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className={styles.addTileButton}
              >
                <Plus size={18} aria-hidden />
                <span>Create account</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Bottom Row: Recent Transactions */}
      <section aria-labelledby="recent-tx-heading" className={styles.txSection}>
        <div className={styles.cardHeader}>
          <h2 id="recent-tx-heading" className={styles.cardTitle}>
            Recent transactions
          </h2>
          <Link href="/transactions" className={styles.viewAllLink}>
            View full history
          </Link>
        </div>

        {recentTxQuery.isPending ? (
          <Skeleton width="100%" height={140} />
        ) : recentTxQuery.isError ? (
          <Banner tone="warning" title="Could not load recent transactions">
            {recentTxQuery.error instanceof Error
              ? recentTxQuery.error.message
              : 'Transaction history request failed.'}
          </Banner>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={<Landmark size={20} aria-hidden />}
            title="No recorded transactions"
            description="Completed or pending transfers involving your accounts will appear here."
          />
        ) : (
          <div className={styles.txTableWrap}>
            <table className={styles.txTable}>
              <thead>
                <tr>
                  <th scope="col">Transaction ID</th>
                  <th scope="col">From</th>
                  <th scope="col">To</th>
                  <th scope="col">Status</th>
                  <th scope="col">Date</th>
                  <th scope="col" className={styles.alignRight}>
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => {
                  const currency =
                    tx.fromAccount?.currency || tx.toAccount?.currency || 'INR'
                  return (
                    <tr key={tx._id}>
                      <td>
                        <Link href={`/transactions/${tx._id}`} className="mono">
                          {formatShortId(tx._id)}
                        </Link>
                      </td>
                      <td className="mono">
                        {tx.fromAccount ? formatShortId(tx.fromAccount._id) : '—'}
                      </td>
                      <td className="mono">
                        {tx.toAccount ? formatShortId(tx.toAccount._id) : '—'}
                      </td>
                      <td>
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className={styles.mutedCell}>{formatDateTime(tx.createdAt)}</td>
                      <td className={`${styles.alignRight} ${styles.amountCell} tabular-nums`}>
                        {formatCurrency(tx.amount, currency)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <div className={styles.txMobileList}>
              {transactions.map((tx) => {
                const currency =
                  tx.fromAccount?.currency || tx.toAccount?.currency || 'INR'
                return (
                  <div key={tx._id} className={styles.txMobileRow}>
                    <div className={styles.txMobileTop}>
                      <Link href={`/transactions/${tx._id}`} className="mono">
                        {formatShortId(tx._id)}
                      </Link>
                      <StatusBadge status={tx.status} />
                    </div>
                    <div className={styles.txMobileBottom}>
                      <span className={styles.mutedCell}>{formatDateTime(tx.createdAt)}</span>
                      <span className={`${styles.amountCell} tabular-nums`}>
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {sessionReceipts.length > 0 && (
          <div className={styles.sessionBox}>
            <p className="type-caption">
              This session ({sessionReceipts.length} submitted):{' '}
              <span className="mono">
                {sessionReceipts[0]?.transactionId || sessionReceipts[0]?.idempotencyKey}
              </span>{' '}
              — {sessionReceipts[0]?.serverMessage}
            </p>
          </div>
        )}
      </section>

      <CreateAccountDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(account) => setCreatedBanner(account._id)}
      />
    </div>
  )
}
