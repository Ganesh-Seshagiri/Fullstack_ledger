import type { Metadata } from 'next'
import { AccountDetailsPage } from '../../../../features/accounts/AccountDetailsPage'

export const metadata: Metadata = {
  title: 'Account details',
}

export default function Page() {
  return <AccountDetailsPage />
}
