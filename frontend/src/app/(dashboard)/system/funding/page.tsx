import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { APP_CONFIG } from '../../../config'
import { SystemFundingPage } from '../../../../features/system/SystemFundingPage'

export const metadata: Metadata = {
  title: 'System initial funding',
}

export default function Page() {
  if (!APP_CONFIG.enableSystemFunding) {
    redirect('/')
  }
  return <SystemFundingPage />
}
