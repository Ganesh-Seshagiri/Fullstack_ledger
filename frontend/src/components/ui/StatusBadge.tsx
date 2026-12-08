import React from 'react'
import { AlertCircle, CheckCircle2, Clock, MinusCircle, RotateCcw } from 'lucide-react'
import type { AccountStatus, LedgerEntryType, TransactionStatus } from '../../types/api'
import styles from './StatusBadge.module.css'

type BadgeTone = 'success' | 'warning' | 'error' | 'neutral' | 'info'

type StatusValue = AccountStatus | TransactionStatus | LedgerEntryType

const STATUS_MAP: Record<
  StatusValue,
  { label: string; tone: BadgeTone; Icon: React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }> }
> = {
  ACTIVE: { label: 'Active', tone: 'success', Icon: CheckCircle2 },
  FROZEN: { label: 'Frozen', tone: 'warning', Icon: MinusCircle },
  CLOSED: { label: 'Closed', tone: 'neutral', Icon: MinusCircle },
  COMPLETED: { label: 'Completed', tone: 'success', Icon: CheckCircle2 },
  PENDING: { label: 'Pending', tone: 'warning', Icon: Clock },
  FAILED: { label: 'Failed', tone: 'error', Icon: AlertCircle },
  REVERSED: { label: 'Reversed', tone: 'neutral', Icon: RotateCcw },
  CREDIT: { label: 'Credit', tone: 'success', Icon: CheckCircle2 },
  DEBIT: { label: 'Debit', tone: 'info', Icon: MinusCircle },
}

export function StatusBadge({ status }: { status: StatusValue }) {
  const config = STATUS_MAP[status]
  const Icon = config.Icon

  return (
    <span className={`${styles.badge} ${styles[config.tone]}`}>
      <Icon size={12} aria-hidden />
      <span>{config.label}</span>
    </span>
  )
}
