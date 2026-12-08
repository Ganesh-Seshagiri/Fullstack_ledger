'use client'

import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import styles from './CopyButton.module.css'

export interface CopyButtonProps {
  value: string
  label?: string
  copiedLabel?: string
  ariaLabel?: string
  compact?: boolean
}

export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  ariaLabel,
  compact = false,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
        setCopied(true)
        return
      }
    } catch {
      // Fallback below
    }

    try {
      const textarea = document.createElement('textarea')
      textarea.value = value
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(textarea)
      if (ok) setCopied(true)
    } catch {
      // Ignore if clipboard is blocked
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={ariaLabel ?? (copied ? copiedLabel : `${label} ${value}`)}
      className={`${styles.copyButton} ${compact ? styles.compact : ''}`.trim()}
    >
      {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  )
}
