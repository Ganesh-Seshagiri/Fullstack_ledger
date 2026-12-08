import React from 'react'
import { LedgerWordmark } from '../components/ui/LedgerLogo'
import styles from './AuthLayout.module.css'

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className={styles.page}>
      <div className={styles.formColumn}>
        <header className={styles.header}>
          <LedgerWordmark />
        </header>

        <main className={styles.formWrap}>
          <div className={styles.headingGroup}>
            <h1 className="type-page-heading">{title}</h1>
            <p className={styles.subtitle}>{subtitle}</p>
          </div>
          {children}
        </main>

        <footer className={styles.footer}>
          <span>Double-entry ledger · Same-origin authenticated session</span>
        </footer>
      </div>

      <aside className={styles.showcaseColumn} aria-hidden="true">
        <div className={styles.showcaseCanvas}>
          <div className={styles.bentoPreview}>
            <div className={styles.cobaltBanner}>
              <span className={styles.pillTag}>Atomic ACID Sessions</span>
              <p className={styles.cobaltTitle}>Derived ledger balances</p>
              <p className={styles.cobaltFormula}>Σ Credit − Σ Debit</p>
            </div>

            <div className={styles.previewRow}>
              <div className={styles.previewTile}>
                <span className={styles.tileLabel}>Double-entry</span>
                <span className={styles.tileValue}>Immutable</span>
              </div>
              <div className={styles.previewTileLime}>
                <span className={styles.tileLabelDark}>Replay guard</span>
                <span className={styles.tileValueDark}>Idempotent</span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
