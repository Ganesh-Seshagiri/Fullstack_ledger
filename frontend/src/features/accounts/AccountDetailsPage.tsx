'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowLeftRight, RefreshCw } from 'lucide-react'
import { getAccountBalance, getAccounts, getTransactions } from '../../api/endpoints'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { CopyButton } from '../../components/ui/CopyButton'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton } from '../../components/ui/Skeleton'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { formatCurrency, formatDateTime, formatShortId, isValidObjectId } from '../../utils/format'
import styles from './AccountDetailsPage.module.css'

export function AccountDetailsPage() {
  const params = useParams<{ accountId?: string }>()
  const accountId = params.accountId ?? ''
  const router = useRouter()
  const validId = isValidObjectId(accountId)

  const accountsQuery = useQuery({
    queryKey: ['accounts', { page: 1, limit: 100, status: 'ALL' }],
    queryFn: ({ signal }) => getAccounts({ page: 1, limit: 100 }, { signal }),
    enabled: validId,
  })

  const balanceQuery = useQuery({
    queryKey: ['account-balance', accountId],
    queryFn: ({ signal }) => getAccountBalance(accountId, signal),
    enabled: validId,
  })

  const txQuery = useQuery({
    queryKey: ['transactions', { accountId, page: 1, limit: 10 }],
    queryFn: ({ signal }) => getTransactions({ accountId, page: 1, limit: 10 }, signal),
    enabled: validId,
  })

  if (!validId) {
    return (
      <div className={styles.page}>
        <Link href="/accounts" className={styles.backLink}>
          <ArrowLeft size={14} aria-hidden /> Back to accounts
        </Link>
        <Banner tone="error" title="Invalid account identifier">
          The requested account ID does not match the expected 24-character format.
        </Banner>
      </div>
    )
  }

  const account = accountsQuery.data?.accounts.find((a) => a._id === accountId)
  const currency = balanceQuery.data?.currency || account?.currency || 'INR'
  const canTransfer = account ? account.status === 'ACTIVE' : true

  return (
    <div className={`${styles.page} page-enter`}>
      <Link href="/accounts" className={styles.backLink}>
        <ArrowLeft size={14} aria-hidden /> Back to accounts
      </Link>

      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <h1 className="type-page-heading">Account details</h1>
            {account && <StatusBadge status={account.status} />}
          </div>
          <div className={styles.idRow}>
            <span className="mono">{accountId}</span>
            <CopyButton value={accountId} label="Copy ID" copiedLabel="Copied" compact />
          </div>
        </div>

        <div className={styles.actions}>
          <Button
            variant="secondary"
            loading={balanceQuery.isFetching}
            onClick={() => void balanceQuery.refetch()}
          >
            <RefreshCw size={14} aria-hidden />
            Refresh balance
          </Button>
          <Button
            variant="primary"
            disabled={!canTransfer || balanceQuery.isError}
            onClick={() =>
              router.push(`/transfers?from=${encodeURIComponent(accountId)}`)
            }
          >
            <ArrowLeftRight size={15} aria-hidden />
            Transfer funds
          </Button>
        </div>
      </div>

      {account && account.status !== 'ACTIVE' && (
        <Banner tone="warning" title={`Account is ${account.status}`}>
          Transfers are disabled for {account.status.toLowerCase()} accounts. Account
          status changes are not exposed via the API.
        </Banner>
      )}

      {balanceQuery.isError && (
        <Banner
          tone="error"
          title="Balance unavailable"
          action={
            <Button size="sm" variant="secondary" onClick={() => void balanceQuery.refetch()}>
              Retry
            </Button>
          }
        >
          {balanceQuery.error instanceof Error
            ? balanceQuery.error.message
            : 'Unable to retrieve account balance.'}
        </Banner>
      )}

      <section className={styles.detailGrid}>
        <div className={styles.balanceCard}>
          <p className="type-caption">CURRENT DERIVED BALANCE</p>
          {balanceQuery.isPending ? (
            <Skeleton width={220} height={44} />
          ) : balanceQuery.isError ? (
            <p className={styles.unavailable}>Unavailable</p>
          ) : (
            <p className={`${styles.balanceValue} tabular-nums`}>
              {formatCurrency(balanceQuery.data.balance, currency)}
            </p>
          )}
          <p className="type-caption">
            Calculated as total credits minus total debits in {currency}.
          </p>
        </div>

        <dl className={styles.metaCard}>
          <div className={styles.metaRow}>
            <dt>Account ID</dt>
            <dd className="mono">{accountId}</dd>
          </div>
          <div className={styles.metaRow}>
            <dt>Currency</dt>
            <dd>{currency}</dd>
          </div>
          <div className={styles.metaRow}>
            <dt>Status</dt>
            <dd>{account ? <StatusBadge status={account.status} /> : '—'}</dd>
          </div>
          <div className={styles.metaRow}>
            <dt>Created</dt>
            <dd>{formatDateTime(account?.createdAt)}</dd>
          </div>
          {account?.updatedAt && (
            <div className={styles.metaRow}>
              <dt>Last updated</dt>
              <dd>{formatDateTime(account.updatedAt)}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className={styles.activitySection}>
        <div className={styles.sectionHeader}>
          <h2 className="type-section-heading">Account activity</h2>
          <Link href={`/transactions?accountId=${encodeURIComponent(accountId)}`}>
            Filter in Transactions
          </Link>
        </div>

        {txQuery.isPending ? (
          <Skeleton width="100%" height={140} />
        ) : txQuery.isError ? (
          <Banner tone="warning" title="Could not retrieve account transactions">
            {txQuery.error instanceof Error
              ? txQuery.error.message
              : 'Request failed.'}
          </Banner>
        ) : txQuery.data.transactions.length === 0 ? (
          <EmptyState
            title="No transactions for this account"
            description="Transfers crediting or debiting this account will appear here."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Transaction</th>
                  <th scope="col">Direction</th>
                  <th scope="col">Counterparty</th>
                  <th scope="col">Status</th>
                  <th scope="col">Date</th>
                  <th scope="col" className={styles.alignRight}>
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {txQuery.data.transactions.map((tx) => {
                  const isDebit = tx.fromAccount?._id === accountId
                  const counterparty = isDebit ? tx.toAccount?._id : tx.fromAccount?._id
                  return (
                    <tr key={tx._id}>
                      <td>
                        <Link href={`/transactions/${tx._id}`} className="mono">
                          {formatShortId(tx._id)}
                        </Link>
                      </td>
                      <td>
                        <StatusBadge status={isDebit ? 'DEBIT' : 'CREDIT'} />
                      </td>
                      <td className="mono">
                        {counterparty ? formatShortId(counterparty) : '—'}
                      </td>
                      <td>
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className={styles.mutedCell}>{formatDateTime(tx.createdAt)}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>
                        {isDebit ? '−' : '+'}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <div className={styles.mobileList}>
              {txQuery.data.transactions.map((tx) => {
                const isDebit = tx.fromAccount?._id === accountId
                const counterparty = isDebit ? tx.toAccount?._id : tx.fromAccount?._id
                return (
                  <div key={tx._id} className={styles.mobileRow}>
                    <div className={styles.mobileTop}>
                      <Link href={`/transactions/${tx._id}`} className="mono">
                        {formatShortId(tx._id)}
                      </Link>
                      <div className={styles.mobileBadges}>
                        <StatusBadge status={isDebit ? 'DEBIT' : 'CREDIT'} />
                        <StatusBadge status={tx.status} />
                      </div>
                    </div>
                    <div className={styles.mobileBottom}>
                      <span className={`${styles.mutedCell} mono`}>
                        {counterparty ? formatShortId(counterparty) : '—'} ·{' '}
                        {formatDateTime(tx.createdAt)}
                      </span>
                      <span className={`${styles.mobileAmount} tabular-nums`}>
                        {isDebit ? '−' : '+'}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
