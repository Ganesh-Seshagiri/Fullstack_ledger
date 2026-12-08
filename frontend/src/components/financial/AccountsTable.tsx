'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { BalanceEntryState } from '../../hooks/useAccountsWithBalances'
import type { Account } from '../../types/api'
import { formatCurrency, formatDateShort, formatShortId } from '../../utils/format'
import { CopyButton } from '../ui/CopyButton'
import { Skeleton } from '../ui/Skeleton'
import { StatusBadge } from '../ui/StatusBadge'
import { Tooltip } from '../ui/Tooltip'
import styles from './AccountsTable.module.css'

interface AccountsTableProps {
  accounts: Account[]
  balancesById: Record<string, BalanceEntryState>
  showCreatedDate?: boolean
}

export function AccountsTable({
  accounts,
  balancesById,
  showCreatedDate = true,
}: AccountsTableProps) {
  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Account ID</th>
            <th scope="col">Status</th>
            <th scope="col">Currency</th>
            {showCreatedDate && <th scope="col">Created</th>}
            <th scope="col" className={styles.alignRight}>
              Balance
            </th>
            <th scope="col" className={styles.alignRight}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => {
            const balanceEntry = balancesById[account._id]
            return (
              <tr key={account._id}>
                <td>
                  <div className={styles.idCell}>
                    <Tooltip content={account._id} side="top">
                      <Link
                        href={`/accounts/${account._id}`}
                        className={`${styles.idLink} mono`}
                      >
                        <span className={styles.fullId}>{account._id}</span>
                        <span className={styles.shortId}>{formatShortId(account._id)}</span>
                      </Link>
                    </Tooltip>
                    <CopyButton
                      value={account._id}
                      label="Copy"
                      copiedLabel="Copied"
                      compact
                      ariaLabel={`Copy account ID ${account._id}`}
                    />
                  </div>
                </td>
                <td>
                  <StatusBadge status={account.status} />
                </td>
                <td className={styles.currencyCell}>{account.currency}</td>
                {showCreatedDate && (
                  <td className={styles.dateCell}>{formatDateShort(account.createdAt)}</td>
                )}
                <td className={`${styles.alignRight} ${styles.balanceCell} tabular-nums`}>
                  <BalanceDisplay
                    entry={balanceEntry}
                    currency={account.currency}
                  />
                </td>
                <td className={styles.alignRight}>
                  <div className={styles.rowActions}>
                    <Link
                      href={`/accounts/${account._id}`}
                      className={styles.detailLink}
                    >
                      <span>Details</span>
                      <ArrowUpRight size={14} aria-hidden />
                    </Link>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className={styles.mobileList}>
        {accounts.map((account) => {
          const balanceEntry = balancesById[account._id]
          return (
            <div key={account._id} className={styles.mobileRow}>
              <div className={styles.mobileTop}>
                <div className={styles.idCell}>
                  <Link
                    href={`/accounts/${account._id}`}
                    className={`${styles.idLink} mono`}
                  >
                    {formatShortId(account._id)}
                  </Link>
                  <CopyButton
                    value={account._id}
                    label="Copy"
                    copiedLabel="Copied"
                    compact
                    ariaLabel={`Copy account ID ${account._id}`}
                  />
                </div>
                <StatusBadge status={account.status} />
              </div>
              <div className={styles.mobileBottom}>
                <div className={styles.mobileMeta}>
                  <span>{account.currency}</span>
                  {showCreatedDate && account.createdAt && (
                    <span>· {formatDateShort(account.createdAt)}</span>
                  )}
                  <Link href={`/accounts/${account._id}`} className={styles.mobileDetailsLink}>
                    Details →
                  </Link>
                </div>
                <div className={`${styles.balanceCell} tabular-nums`}>
                  <BalanceDisplay
                    entry={balanceEntry}
                    currency={account.currency}
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function BalanceDisplay({
  entry,
  currency,
}: {
  entry?: BalanceEntryState
  currency: string
}) {
  if (!entry || entry.status === 'loading') {
    return <Skeleton width={92} height={18} />
  }
  if (entry.status === 'error' || !entry.data) {
    return <span className={styles.unavailable}>Unavailable</span>
  }
  return <>{formatCurrency(entry.data.balance, entry.data.currency || currency)}</>
}
