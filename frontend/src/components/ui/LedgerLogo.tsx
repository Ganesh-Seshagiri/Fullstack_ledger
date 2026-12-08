export function LedgerMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="10" fill="#222427" />
      <path d="M9.5 8.5h4.2v11.3h9.3V24H9.5V8.5Z" fill="#f4f5f6" />
      <rect x="17.5" y="8.5" width="5.5" height="4.2" rx="1.4" fill="#c9f269" />
    </svg>
  )
}

export function LedgerWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        color: 'var(--color-ink)',
        fontWeight: 600,
        fontSize: compact ? '16px' : '18px',
        letterSpacing: '-0.02em',
        lineHeight: 1,
      }}
    >
      <LedgerMark size={compact ? 26 : 30} />
      <span>Ledger</span>
    </span>
  )
}
