import type { Metadata } from 'next'
import { TransactionDetailsPage } from '../../../../features/transactions/TransactionDetailsPage'

export const metadata: Metadata = {
  title: 'Transaction details',
}

export default function Page() {
  return <TransactionDetailsPage />
}
