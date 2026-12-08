import { Suspense } from 'react'
import type { Metadata } from 'next'
import { TransactionsPage } from '../../../features/transactions/TransactionsPage'

export const metadata: Metadata = {
  title: 'Transactions',
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TransactionsPage />
    </Suspense>
  )
}
