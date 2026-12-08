'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ReceiptText, RefreshCw } from 'lucide-react'
import { getAccounts, getTransactions } from '../../api/endpoints'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Pagination } from '../../components/ui/Pagination'
import { Skeleton } from '../../components/ui/Skeleton'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useSession } from '../../hooks/useSession'
import type { LedgerEntryType, TransactionStatus } from '../../types/api'
import { formatCurrency, formatDateTime, formatShortId, isValidObjectId } from '../../utils/format'
import styles from './TransactionsPage.module.css'

const TX_STATUSES: Array<{ label: string; value: 'ALL' | TransactionStatus }> = [
  { label: 'All statuses', value: 'ALL' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Failed', value: 'FAILED' },
  { label: 'Reversed', value: 'REVERSED' },
]

export function TransactionsPage() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { sessionReceipts } = useSession()

  const rawAccountParam = searchParams.get('accountId') || ''
  const initialAccount = isValidObjectId(rawAccountParam) ? rawAccountParam : ''
  const [page, setPage] = useState(1)
  const [accountId, setAccountId] = useState(initialAccount)
  const [status, setStatus] = useState<'ALL' | TransactionStatus>('ALL')
  const [type, setType] = useState<'ALL' | LedgerEntryType>('ALL')

  const accountsQuery = useQuery({
    queryKey: ['accounts', { page: 1, limit: 100, status: 'ALL' }],
    queryFn: ({ signal }) => getAccounts({ page: 1, limit: 100 }, { signal }),
  })

  const txQuery = useQuery({
    queryKey: [
      'transactions',
      {
        page,
        limit: 10,
        accountId: accountId || undefined,
        status: status === 'ALL' ? undefined : status,
        type: accountId && type !== 'ALL' ? type : undefined,
      },
    ],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      getTransactions(
        {
          page,
          limit: 10,
          accountId: accountId || undefined,
          status: status === 'ALL' ? undefined : status,
          type: accountId && type !== 'ALL' ? type : undefined,
        },
        signal,
      ),
  })

  function handleAccountChange(nextId: string) {
    setAccountId(nextId)
    setPage(1)
    const nextParams = new URLSearchParams(searchParams.toString())
    if (!nextId) {
      setType('ALL')
      nextParams.delete('accountId')
    } else {
      nextParams.set('accountId', nextId)
    }
    const qs = nextParams.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname)
  }

  const accounts = accountsQuery.data?.accounts ?? []
  const transactions = txQuery.data?.transactions ?? []
  const pagination = txQuery.data?.pagination

  return (
    <div className={`${styles.page} page-enter`}>
      <div className={styles.header}>
        <div>
          <h1 className="type-page-heading">Transactions</h1>
          <p className={styles.subtitle}>
            Paginated transfer history and immutable double-entry ledger records.
          </p>
        </div>

        <Button
          variant="secondary"
          loading={txQuery.isFetching}
          onClick={() => void txQuery.refetch()}
        >
          <RefreshCw size={14} aria-hidden />
          Refresh
        </Button>
      </div>

      <div className={styles.filters}>
        <div className={styles.filterGroup}>
          <label htmlFor="tx-account-filter" className={styles.filterLabel}>
            Account
          </label>
          <select
            id="tx-account-filter"
            value={accountId}
            onChange={(e) => handleAccountChange(e.target.value)}
            className={styles.select}
          >
            <option value="">All accounts</option>
            {accounts.map((acc) => (
              <option key={acc._id} value={acc._id}>
                {formatShortId(acc._id)} ({acc.currency} · {acc.status})
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filterGroup}>
          <label htmlFor="tx-status-filter" className={styles.filterLabel}>
            Status
          </label>
          <select
            id="tx-status-filter"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'ALL' | TransactionStatus)
              setPage(1)
            }}
            className={styles.select}
          >
            {TX_STATUSES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filterGroup}>
          <label htmlFor="tx-type-filter" className={styles.filterLabel}>
            Direction
          </label>
          <select
            id="tx-type-filter"
            value={accountId ? type : 'ALL'}
            disabled={!accountId}
            onChange={(e) => {
              setType(e.target.value as 'ALL' | LedgerEntryType)
              setPage(1)
            }}
            className={styles.select}
            title={
              accountId
                ? 'Filter by debit or credit for the selected account'
                : 'Select an account to filter by debit or credit'
            }
          >
            <option value="ALL">All directions</option>
            <option value="DEBIT">Debit (outgoing)</option>
            <option value="CREDIT">Credit (incoming)</option>
          </select>
        </div>
      </div>

      {txQuery.isError && (
        <Banner
          tone="error"
          title="Unable to load transactions"
          action={
            <Button size="sm" variant="secondary" onClick={() => void txQuery.refetch()}>
              Retry
            </Button>
          }
        >
          {txQuery.error instanceof Error
            ? txQuery.error.message
            : 'Transaction query failed.'}
        </Banner>
      )}

      {txQuery.isPending ? (
        <Skeleton width="100%" height={240} />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={<ReceiptText size={20} aria-hidden />}
          title="No transactions found"
          description="Adjust your filters or issue a fund transfer to record a double-entry transaction."
          action={
            <Link href="/transfers">
              <Button variant="primary">Transfer funds</Button>
            </Link>
          }
        />
      ) : (
        <div
          style={{
            opacity: txQuery.isPlaceholderData ? 0.68 : 1,
            transition: 'opacity 160ms var(--ease-standard)',
          }}
        >
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Transaction ID</th>
                  <th scope="col">From</th>
                  <th scope="col">To</th>
                  <th scope="col">Status</th>
                  <th scope="col">Created</th>
                  <th scope="col" className={styles.alignRight}>
                    Amount
                  </th>
                  <th scope="col" className={styles.alignRight}>
                    Ledger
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
                      <td className={styles.alignRight}>
                        <Link
                          href={`/transactions/${tx._id}`}
                          className={styles.inspectLink}
                        >
                          <span>Inspect</span>
                          <ArrowUpRight size={14} aria-hidden />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <div className={styles.mobileList}>
              {transactions.map((tx) => {
                const currency =
                  tx.fromAccount?.currency || tx.toAccount?.currency || 'INR'
                return (
                  <div key={tx._id} className={styles.mobileRow}>
                    <div className={styles.mobileTop}>
                      <Link href={`/transactions/${tx._id}`} className="mono">
                        {formatShortId(tx._id)}
                      </Link>
                      <StatusBadge status={tx.status} />
                    </div>
                    <div className={styles.mobileBottom}>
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
          {pagination && (
            <Pagination
              pagination={pagination}
              onPageChange={setPage}
              disabled={txQuery.isFetching}
            />
          )}
        </div>
      )}

      {sessionReceipts.length > 0 && (
        <section aria-labelledby="session-receipts-heading" className={styles.sessionSection}>
          <div className={styles.sessionHeader}>
            <h2 id="session-receipts-heading" className="type-subheading">
              This session
            </h2>
            <span className="type-caption">
              Client-captured receipts from transfers submitted in this browser session.
            </span>
          </div>
          <div className={styles.sessionList}>
            {sessionReceipts.map((item) => (
              <div key={item.id} className={styles.sessionItem}>
                <div>
                  <p className={styles.sessionTitle}>
                    {formatCurrency(item.amount, item.currency)} · {item.serverMessage}
                  </p>
                  <p className="type-caption mono">
                    Key: {item.idempotencyKey}
                    {item.transactionId ? ` · Tx: ${item.transactionId}` : ''}
                  </p>
                </div>
                {item.transactionId && (
                  <Link href={`/transactions/${item.transactionId}`} className={styles.inspectLink}>
                    View entries
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
