'use client'

import React, { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { LedgerWordmark } from '../../components/ui/LedgerLogo'
import { useSession } from '../../hooks/useSession'
import { AppShell } from '../../layouts/AppShell'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { status, revalidateSession } = useSession()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (status === 'unauthenticated') {
      const next = pathname && pathname !== '/' ? `?from=${encodeURIComponent(pathname)}` : ''
      router.replace(`/login${next}`)
    }
  }, [status, pathname, router])

  if (status === 'checking' || status === 'unauthenticated') {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          padding: '24px',
        }}
      >
        <LedgerWordmark />
        <p className="type-compact" style={{ color: 'var(--color-muted)' }}>
          {status === 'checking'
            ? 'Verifying authenticated session…'
            : 'Redirecting to sign in…'}
        </p>
      </div>
    )
  }

  if (status === 'backend_unreachable') {
    return (
      <div style={{ maxWidth: '520px', margin: '72px auto', padding: '0 16px' }}>
        <Banner
          tone="error"
          title="Backend service unavailable"
          action={
            <Button size="sm" variant="secondary" onClick={() => void revalidateSession()}>
              Retry
            </Button>
          }
        >
          Unable to verify your session because the Ledger API server did not respond.
        </Banner>
      </div>
    )
  }

  return <AppShell>{children}</AppShell>
}
