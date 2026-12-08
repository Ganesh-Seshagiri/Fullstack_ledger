'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PaginationMeta } from '../../types/api'
import { Button } from './Button'
import styles from './Pagination.module.css'

export interface PaginationProps {
  pagination: PaginationMeta
  onPageChange: (page: number) => void
  disabled?: boolean
}

export function Pagination({ pagination, onPageChange, disabled = false }: PaginationProps) {
  if (pagination.totalPages <= 1) return null

  return (
    <nav aria-label="Pagination" className={styles.nav}>
      <p className={styles.summary}>
        Page <span className="tabular-nums">{pagination.page}</span> of{' '}
        <span className="tabular-nums">{pagination.totalPages}</span> ·{' '}
        <span className="tabular-nums">{pagination.total}</span> total
      </p>
      <div className={styles.controls}>
        <Button
          size="sm"
          variant="secondary"
          disabled={disabled || !pagination.hasPrevPage}
          onClick={() => onPageChange(pagination.page - 1)}
        >
          <ChevronLeft size={14} aria-hidden />
          Previous
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={disabled || !pagination.hasNextPage}
          onClick={() => onPageChange(pagination.page + 1)}
        >
          Next
          <ChevronRight size={14} aria-hidden />
        </Button>
      </div>
    </nav>
  )
}
