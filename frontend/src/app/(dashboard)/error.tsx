'use client'

import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <Banner
      tone="error"
      title="View encountered an error"
      action={
        <Button size="sm" variant="secondary" onClick={reset}>
          Retry
        </Button>
      }
    >
      {error.message || 'An unexpected error occurred while loading this page.'}
    </Banner>
  )
}
