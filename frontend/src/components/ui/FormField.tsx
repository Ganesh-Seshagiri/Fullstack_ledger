'use client'

import React, { useId } from 'react'
import styles from './FormField.module.css'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
  trailingAction?: React.ReactNode
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, trailingAction, id, className = '', ...rest }, ref) => {
    const autoId = useId()
    const inputId = id ?? autoId
    const hintId = hint ? `${inputId}-hint` : undefined
    const errorId = error ? `${inputId}-error` : undefined
    const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

    return (
      <div className={styles.field}>
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
        <div className={styles.controlWrap}>
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className={`${styles.input} ${trailingAction ? styles.withTrailing : ''} ${error ? styles.hasError : ''} ${className}`.trim()}
            {...rest}
          />
          {trailingAction && <div className={styles.trailing}>{trailingAction}</div>}
        </div>
        {error && (
          <p id={errorId} role="alert" className={styles.errorText}>
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className={styles.hintText}>
            {hint}
          </p>
        )}
      </div>
    )
  },
)

Input.displayName = 'Input'

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  error?: string
  hint?: string
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, id, className = '', children, ...rest }, ref) => {
    const autoId = useId()
    const selectId = id ?? autoId
    const hintId = hint ? `${selectId}-hint` : undefined
    const errorId = error ? `${selectId}-error` : undefined
    const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

    return (
      <div className={styles.field}>
        <label htmlFor={selectId} className={styles.label}>
          {label}
        </label>
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={`${styles.select} ${error ? styles.hasError : ''} ${className}`.trim()}
          {...rest}
        >
          {children}
        </select>
        {error && (
          <p id={errorId} role="alert" className={styles.errorText}>
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className={styles.hintText}>
            {hint}
          </p>
        )}
      </div>
    )
  },
)

Select.displayName = 'Select'
