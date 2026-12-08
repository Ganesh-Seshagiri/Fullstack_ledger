import React from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import styles from './Banner.module.css'

export type BannerTone = 'info' | 'success' | 'warning' | 'error'

const ICON_MAP = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
}

export interface BannerProps {
  tone?: BannerTone
  title?: string
  children: React.ReactNode
  action?: React.ReactNode
  className?: string
}

export function Banner({
  tone = 'info',
  title,
  children,
  action,
  className = '',
}: BannerProps) {
  const Icon = ICON_MAP[tone]
  const role = tone === 'error' || tone === 'warning' ? 'alert' : 'status'

  return (
    <div role={role} className={`${styles.banner} ${styles[tone]} ${className}`.trim()}>
      <Icon size={18} className={styles.icon} aria-hidden />
      <div className={styles.body}>
        {title && <p className={styles.title}>{title}</p>}
        <div className={styles.content}>{children}</div>
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  )
}
