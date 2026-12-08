import { Suspense } from 'react'
import type { Metadata } from 'next'
import { TransferPage } from '../../../features/transfers/TransferPage'

export const metadata: Metadata = {
  title: 'Transfer funds',
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TransferPage />
    </Suspense>
  )
}
