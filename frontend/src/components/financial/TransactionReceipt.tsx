'use client'

import Link from 'next/link'
import type { SessionReceipt } from '../../types/api'
import { formatCurrency, formatDateTime } from '../../utils/format'
import { Banner } from '../ui/Banner'
import { Button } from '../ui/Button'
import { CopyButton } from '../ui/CopyButton'
import { StatusBadge } from '../ui/StatusBadge'
import styles from './TransactionReceipt.module.css'

interface TransactionReceiptProps {
  receipt: SessionReceipt
  onNewTransfer?: () => void
}

export function TransactionReceipt({ receipt, onNewTransfer }: TransactionReceiptProps) {
  const formattedAmount = formatCurrency(receipt.amount, receipt.currency)
  const statusMismatch =
    receipt.documentStatus !== undefined && receipt.documentStatus !== 'COMPLETED'

  const receiptText = [
    `Ledger Transfer Receipt`,
    `Result: ${receipt.serverMessage}`,
    receipt.documentStatus ? `Returned status: ${receipt.documentStatus}` : null,
    receipt.transactionId ? `Transaction ID: ${receipt.transactionId}` : null,
    receipt.fromAccount ? `From Account: ${receipt.fromAccount}` : null,
    `To Account: ${receipt.toAccount}`,
    `Amount: ${formattedAmount} (${receipt.currency})`,
    `Idempotency Key: ${receipt.idempotencyKey}`,
    `Timestamp: ${formatDateTime(receipt.recordedAt)}`,
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <div className={styles.container}>
      <Banner
        tone={statusMismatch ? 'warning' : 'success'}
        title={statusMismatch ? 'Outcome requires status verification' : 'Transfer confirmed'}
      >
        {statusMismatch ? (
          <span>
            The server confirmed the request, while the returned transaction document
            still reports status <strong>{receipt.documentStatus}</strong>. Verify the
            latest status in Transactions before retrying.
          </span>
        ) : (
          <span>
            Affected account balances have been queued for refresh from the ledger.
          </span>
        )}
      </Banner>

      <div className={styles.card}>
        <div className={styles.header}>
          <div>
            <p className="type-caption">Transfer amount</p>
            <p className={`${styles.amount} tabular-nums`}>{formattedAmount}</p>
          </div>
          {receipt.documentStatus && <StatusBadge status={receipt.documentStatus} />}
        </div>

        <dl className={styles.grid}>
          <div className={styles.row}>
            <dt>Server response</dt>
            <dd>{receipt.serverMessage}</dd>
          </div>
          {receipt.transactionId && (
            <div className={styles.row}>
              <dt>Transaction ID</dt>
              <dd className="mono">{receipt.transactionId}</dd>
            </div>
          )}
          {receipt.fromAccount && (
            <div className={styles.row}>
              <dt>Source account</dt>
              <dd className="mono">{receipt.fromAccount}</dd>
            </div>
          )}
          <div className={styles.row}>
            <dt>Recipient account</dt>
            <dd className="mono">{receipt.toAccount}</dd>
          </div>
          <div className={styles.row}>
            <dt>Currency</dt>
            <dd>{receipt.currency}</dd>
          </div>
          <div className={styles.row}>
            <dt>Idempotency key</dt>
            <dd className="mono">{receipt.idempotencyKey}</dd>
          </div>
          <div className={styles.row}>
            <dt>Recorded at</dt>
            <dd>{formatDateTime(receipt.recordedAt)}</dd>
          </div>
        </dl>

        <div className={styles.actions}>
          <CopyButton
            value={receiptText}
            label="Copy receipt"
            copiedLabel="Receipt copied"
          />
          <div className={styles.rightActions}>
            {receipt.transactionId && (
              <Link href={`/transactions/${receipt.transactionId}`} className={styles.linkBtn}>
                Inspect ledger entries
              </Link>
            )}
            <Link href="/" className={styles.linkBtn}>
              Return to overview
            </Link>
            {onNewTransfer && (
              <Button variant="primary" size="sm" onClick={onNewTransfer}>
                New transfer
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
