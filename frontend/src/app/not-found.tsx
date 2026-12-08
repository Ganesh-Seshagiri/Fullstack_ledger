import Link from 'next/link'

export default function NotFound() {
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
      <h1 className="type-section-heading">Page not found</h1>
      <p
        className="type-compact"
        style={{ color: 'var(--color-muted)', margin: '8px 0 16px' }}
      >
        The requested Ledger route does not exist.
      </p>
      <Link href="/">Return to overview</Link>
    </div>
  )
}
