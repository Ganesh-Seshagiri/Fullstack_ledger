'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ArrowLeftRight,
  ChevronDown,
  Landmark,
  LayoutGrid,
  LogOut,
  Menu,
  ReceiptText,
  ShieldAlert,
  X,
} from 'lucide-react'
import { APP_CONFIG } from '../app/config'
import { Banner } from '../components/ui/Banner'
import { LedgerMark, LedgerWordmark } from '../components/ui/LedgerLogo'
import { Tooltip } from '../components/ui/Tooltip'
import { useBackendHealth } from '../hooks/useBackendHealth'
import { useSession } from '../hooks/useSession'
import styles from './AppShell.module.css'

const PAGE_TITLES: Array<{ match: (path: string) => boolean; title: string; parent?: string }> = [
  { match: (p) => p === '/', title: 'Overview' },
  { match: (p) => p === '/accounts', title: 'Accounts' },
  { match: (p) => p.startsWith('/accounts/'), title: 'Account details', parent: 'Accounts' },
  { match: (p) => p === '/transfers', title: 'Transfer funds' },
  { match: (p) => p === '/transactions', title: 'Transactions' },
  {
    match: (p) => p.startsWith('/transactions/'),
    title: 'Transaction details',
    parent: 'Transactions',
  },
  { match: (p) => p === '/system/funding', title: 'System initial funding' },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/'
  const router = useRouter()
  const { user, signOut } = useSession()
  const { state: healthState } = useBackendHealth()

  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const menuContainerRef = useRef<HTMLDivElement>(null)

  const pageMeta: { title: string; parent?: string } =
    PAGE_TITLES.find((item) => item.match(pathname)) ?? { title: 'Ledger' }
  const isOverview = pathname === '/'

  useEffect(() => {
    const runPrefetch = () => {
      router.prefetch('/')
      router.prefetch('/accounts')
      router.prefetch('/transfers')
      router.prefetch('/transactions')
    }
    const timer = window.setTimeout(runPrefetch, 120)
    return () => window.clearTimeout(timer)
  }, [router])

  useEffect(() => {
    setMobileNavOpen(false)
    setAccountMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!accountMenuOpen) return
    function handleOutside(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false)
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setAccountMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [accountMenuOpen])

  useEffect(() => {
    if (!mobileNavOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileNavOpen(false)
    }
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', handleEscape)
    }
  }, [mobileNavOpen])

  async function handleSignOut() {
    if (isSigningOut) return
    setIsSigningOut(true)
    await signOut()
    setIsSigningOut(false)
    router.replace('/login')
  }

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
    { to: '/accounts', label: 'Accounts', icon: Landmark, end: false },
    { to: '/transfers', label: 'Transfer funds', icon: ArrowLeftRight, end: false },
    { to: '/transactions', label: 'Transactions', icon: ReceiptText, end: false },
    ...(APP_CONFIG.enableSystemFunding
      ? [{ to: '/system/funding', label: 'System funding', icon: ShieldAlert, end: false }]
      : []),
  ]

  return (
    <div className={styles.viewport}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className={styles.stage}>
        <aside className={styles.railDesktop} aria-label="Primary navigation rail">
          <Link href="/" className={styles.logoAnchor} aria-label="Ledger home">
            <LedgerMark size={34} />
          </Link>

          <nav aria-label="Primary navigation" className={styles.pillDock}>
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = item.end
                ? pathname === item.to
                : pathname === item.to || pathname.startsWith(`${item.to}/`)
              return (
                <Tooltip key={item.to} content={item.label} side="right">
                  <Link
                    href={item.to}
                    aria-label={item.label}
                    className={`${styles.railButton} ${isActive ? styles.railButtonActive : ''}`.trim()}
                  >
                    <Icon size={18} aria-hidden />
                  </Link>
                </Tooltip>
              )
            })}
          </nav>

          <span className={styles.railSpacer} aria-hidden="true" />
        </aside>

        {mobileNavOpen && (
          <div
            className={styles.drawerBackdrop}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setMobileNavOpen(false)
            }}
          >
            <aside className={styles.drawerPanel} aria-label="Mobile navigation">
              <div className={styles.drawerHeader}>
                <Link href="/" aria-label="Ledger home">
                  <LedgerWordmark compact />
                </Link>
                <button
                  type="button"
                  className={styles.drawerClose}
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>

              <nav aria-label="Mobile primary navigation" className={styles.drawerNav}>
                {navItems.map((item) => {
                  const Icon = item.icon
                  const isActive = item.end
                    ? pathname === item.to
                    : pathname === item.to || pathname.startsWith(`${item.to}/`)
                  return (
                    <Link
                      key={item.to}
                      href={item.to}
                      className={`${styles.drawerLink} ${isActive ? styles.drawerLinkActive : ''}`.trim()}
                    >
                      <Icon size={18} aria-hidden />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
              </nav>
            </aside>
          </div>
        )}

        <div className={styles.workspace}>
          <header className={styles.topbar}>
            <div className={styles.topbarLeft}>
              <button
                type="button"
                className={styles.menuButton}
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileNavOpen}
              >
                <Menu size={20} aria-hidden />
              </button>

              {isOverview ? (
                <div className={styles.greetingBlock}>
                  <p className={styles.greetingTitle}>
                    {user?.name ? `Hello, ${user.name}` : 'Overview'}
                  </p>
                  <p className={styles.greetingSub}>
                    Accounts, derived balances, and double-entry transfers
                  </p>
                </div>
              ) : (
                <div className={styles.breadcrumb}>
                  {pageMeta.parent && (
                    <>
                      <span className={styles.breadcrumbParent}>{pageMeta.parent}</span>
                      <span className={styles.breadcrumbSep} aria-hidden>
                        /
                      </span>
                    </>
                  )}
                  <span className={styles.breadcrumbCurrent}>{pageMeta.title}</span>
                </div>
              )}
            </div>

            <div className={styles.topbarRight}>
              <Tooltip
                content="HTTP reachability of the Express backend (GET /). Does not verify database or transaction readiness."
                side="bottom"
                align="end"
              >
                <span
                  tabIndex={0}
                  className={`${styles.healthPill} ${
                    healthState === 'reachable'
                      ? styles.healthOk
                      : healthState === 'unreachable'
                        ? styles.healthDown
                        : styles.healthChecking
                  }`}
                >
                  <span className={styles.healthDot} aria-hidden />
                  <span>
                    {healthState === 'reachable'
                      ? 'API live'
                      : healthState === 'unreachable'
                        ? 'Offline'
                        : 'Checking'}
                  </span>
                </span>
              </Tooltip>

              <div className={styles.accountMenuWrap} ref={menuContainerRef}>
                <button
                  type="button"
                  className={styles.accountTrigger}
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                >
                  <span className={styles.avatar} aria-hidden>
                    {(user?.name?.charAt(0) || 'L').toUpperCase()}
                  </span>
                  <span className={styles.triggerLabel}>
                    {user?.name || 'Session'}
                  </span>
                  <ChevronDown size={14} aria-hidden />
                </button>

                {accountMenuOpen && (
                  <div role="menu" className={styles.dropdownMenu}>
                    <div className={styles.dropdownMeta}>
                      <p className={styles.dropdownName}>
                        {user?.name || 'Authenticated session'}
                      </p>
                      <p className={styles.dropdownEmail}>
                        {user?.email || 'Cookie-verified session'}
                      </p>
                    </div>
                    <div className={styles.dropdownDivider} />
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.dropdownItem}
                      disabled={isSigningOut}
                      onClick={() => void handleSignOut()}
                    >
                      <LogOut size={15} aria-hidden />
                      <span>{isSigningOut ? 'Signing out…' : 'Sign out'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main id="main-content" className={styles.main}>
            <div className={styles.contentInner}>
              {healthState === 'unreachable' && (
                <div className={styles.healthAlert}>
                  <Banner tone="warning" title="Backend API server unreachable">
                    HTTP reachability check to the Ledger server failed. Ensure the backend
                    process is running on port 3000.
                  </Banner>
                </div>
              )}
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
