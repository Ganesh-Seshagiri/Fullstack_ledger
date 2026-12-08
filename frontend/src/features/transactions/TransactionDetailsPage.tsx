'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { getTransactionById } from '../../api/endpoints'
import { Banner } from '../../components/ui/Banner'
import { CopyButton } from '../../components/ui/CopyButton'
import { Skeleton } from '../../components/ui/Skeleton'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { formatCurrency, formatDateTime, formatShortId, isValidObjectId } from '../../utils/format'
import styles from './TransactionDetailsPage.module.css'

export function TransactionDetailsPage() {
  const params = useParams<{ transactionId?: string }>()
  const transactionId = params.transactionId ?? ''
  const validId = isValidObjectId(transactionId)

  const query = useQuery({
    queryKey: ['transaction', transactionId],
    queryFn: ({ signal }) => getTransactionById(transactionId, signal),
    enabled: validId,
  })

  if (!validId) {
    return (
      <div className={styles.page}>
        <Link href="/transactions" className={styles.backLink}>
          <ArrowLeft size={14} aria-hidden /> Back to transactions
        </Link>
        <Banner tone="error" title="Invalid transaction ID">
          The requested transaction identifier does not match the 24-character ObjectId format.
        </Banner>
      </div>
    )
  }

  const tx = query.data?.transaction
  const entries = query.data?.ledgerEntries ?? []
  const currency = tx?.fromAccount?.currency || tx?.toAccount?.currency || 'INR'

  return (
    <div className={`${styles.page} page-enter`}>
      <Link href="/transactions" className={styles.backLink}>
        <ArrowLeft size={14} aria-hidden /> Back to transactions
      </Link>

      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <h1 className="type-page-heading">Transaction details</h1>
            {tx && <StatusBadge status={tx.status} />}
          </div>
          <div className={styles.idRow}>
            <span className="mono">{transactionId}</span>
            <CopyButton value={transactionId} label="Copy ID" copiedLabel="Copied" compact />
          </div>
        </div>
      </div>

      {query.isPending ? (
        <Skeleton width="100%" height={240} />
      ) : query.isError ? (
        <Banner tone="error" title="Unable to retrieve transaction">
          {query.error instanceof Error ? query.error.message : 'Request failed.'}
        </Banner>
      ) : (
        <>
          <dl className={styles.summaryGrid}>
            <div className={styles.row}>
              <dt>Amount</dt>
              <dd className="tabular-nums">{formatCurrency(tx!.amount, currency)}</dd>
            </div>
            <div className={styles.row}>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={tx!.status} />
              </dd>
            </div>
            <div className={styles.row}>
              <dt>From account</dt>
              <dd className="mono">{tx!.fromAccount?._id ?? '—'}</dd>
            </div>
            <div className={styles.row}>
              <dt>To account</dt>
              <dd className="mono">{tx!.toAccount?._id ?? '—'}</dd>
            </div>
            <div className={styles.row}>
              <dt>Idempotency key</dt>
              <dd className="mono">{tx!.idempotencyKey}</dd>
            </div>
            <div className={styles.row}>
              <dt>Created</dt>
              <dd>{formatDateTime(tx!.createdAt)}</dd>
            </div>
          </dl>

          <section className={styles.ledgerSection}>
            <h2 className="type-section-heading">Immutable ledger entries</h2>
            <p className="type-compact" style={{ color: 'var(--color-muted)' }}>
              Double-entry postings generated atomically within the transaction session.
            </p>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Entry ID</th>
                    <th scope="col">Type</th>
                    <th scope="col">Account</th>
                    <th scope="col">Recorded</th>
                    <th scope="col" className={styles.alignRight}>
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry._id}>
                      <td className="mono">{entry._id}</td>
                      <td>
                        <StatusBadge status={entry.type} />
                      </td>
                      <td className="mono">{entry.account}</td>
                      <td className={styles.mutedCell}>{formatDateTime(entry.createdAt)}</td>
                      <td className={`${styles.alignRight} tabular-nums`}>
                        {formatCurrency(entry.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={styles.mobileList}>
                {entries.map((entry) => (
                  <div key={entry._id} className={styles.mobileRow}>
                    <div className={styles.mobileTop}>
                      <span className="mono">{formatShortId(entry._id)}</span>
                      <StatusBadge status={entry.type} />
                    </div>
                    <div className={styles.mobileMeta}>
                      <span className="mono">Account: {formatShortId(entry.account)}</span>
                    </div>
                    <div className={styles.mobileBottom}>
                      <span className={styles.mutedCell}>{formatDateTime(entry.createdAt)}</span>
                      <span className={`${styles.mobileAmount} tabular-nums`}>
                        {formatCurrency(entry.amount, currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
