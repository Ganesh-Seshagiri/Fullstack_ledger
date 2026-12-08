'use client'

import { Button } from '../components/ui/Button'

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div
      style={{
        maxWidth: '520px',
        margin: '72px auto',
        padding: '24px',
        border: '1px solid var(--color-hairline)',
        borderRadius: 'var(--radius-card)',
        backgroundColor: 'var(--color-surface)',
      }}
    >
      <h1 className="type-section-heading">Unable to render this view</h1>
      <p
        className="type-compact"
        style={{ color: 'var(--color-muted)', margin: '8px 0 16px' }}
      >
        {error.message || 'An unexpected rendering error occurred.'}
      </p>
      <Button variant="primary" onClick={reset}>
        Try again
      </Button>
    </div>
  )
}
