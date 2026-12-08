'use client'

import React, { useCallback, useLayoutEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './Tooltip.module.css'

export interface TooltipProps {
  content: string
  side?: 'top' | 'bottom' | 'right' | 'left'
  align?: 'center' | 'end'
  children: React.ReactNode
}

interface Coords {
  top: number
  left: number
}

export function Tooltip({
  content,
  side = 'top',
  align = 'center',
  children,
}: TooltipProps) {
  const tooltipId = useId()
  const triggerRef = useRef<HTMLSpanElement>(null)
  const bubbleRef = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<Coords>({ top: -9999, left: -9999 })

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    const bubble = bubbleRef.current
    if (!trigger || !bubble) return

    const rect = trigger.getBoundingClientRect()
    const bubbleRect = bubble.getBoundingClientRect()
    const gap = side === 'right' || side === 'left' ? 20 : 10
    const pad = 10

    let top = 0
    let left = 0

    if (side === 'right') {
      top = rect.top + rect.height / 2 - bubbleRect.height / 2
      left = rect.right + gap
    } else if (side === 'left') {
      top = rect.top + rect.height / 2 - bubbleRect.height / 2
      left = rect.left - bubbleRect.width - gap
    } else if (side === 'bottom') {
      top = rect.bottom + gap
      left =
        align === 'end'
          ? rect.right - bubbleRect.width
          : rect.left + rect.width / 2 - bubbleRect.width / 2
    } else {
      top = rect.top - bubbleRect.height - gap
      left =
        align === 'end'
          ? rect.right - bubbleRect.width
          : rect.left + rect.width / 2 - bubbleRect.width / 2
    }

    const maxLeft = Math.max(pad, window.innerWidth - bubbleRect.width - pad)
    const maxTop = Math.max(pad, window.innerHeight - bubbleRect.height - pad)

    setCoords({
      left: Math.min(Math.max(pad, left), maxLeft),
      top: Math.min(Math.max(pad, top), maxTop),
    })
  }, [side, align])

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
    window.addEventListener('scroll', updatePosition, true)
    window.addEventListener('resize', updatePosition)
    return () => {
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [open, updatePosition])

  return (
    <span
      ref={triggerRef}
      className={styles.wrapper}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            ref={bubbleRef}
            id={tooltipId}
            role="tooltip"
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className={`${styles.bubble} ${align === 'end' ? styles.wrapText : ''}`.trim()}
          >
            {content}
          </span>,
          document.body,
        )}
    </span>
  )
}
