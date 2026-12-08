'use client'

import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { ApiError } from '../../api/client'
import { createInitialFundsTransfer } from '../../api/endpoints'
import { TransactionReceipt } from '../../components/financial/TransactionReceipt'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/FormField'
import { useSession } from '../../hooks/useSession'
import type { InitialFundsRequest, SessionReceipt } from '../../types/api'
import { createIdempotencyKey, formatCurrency, roundCurrencyAmount } from '../../utils/format'
import { systemFundingSchema, type SystemFundingValues } from '../transfers/transferSchema'
import styles from '../transfers/TransferPage.module.css'

type Stage = 'enter' | 'review' | 'processing' | 'unconfirmed' | 'receipt'

export function SystemFundingPage() {
  const queryClient = useQueryClient()
  const { recordSessionReceipt } = useSession()
  const inFlightRef = useRef(false)

  const [stage, setStage] = useState<Stage>('enter')
  const [payload, setPayload] = useState<InitialFundsRequest | null>(null)
  const [receipt, setReceipt] = useState<SessionReceipt | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isForbidden, setIsForbidden] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SystemFundingValues>({
    resolver: zodResolver(systemFundingSchema),
    defaultValues: { toAccount: '', amountInput: '' },
  })

  function handleReview(values: SystemFundingValues) {
    setErrorMessage(null)
    setIsForbidden(false)
    const amount = roundCurrencyAmount(Number(values.amountInput))

    setPayload({
      toAccount: values.toAccount.trim(),
      amount,
      idempotencyKey:
        payload &&
        payload.toAccount === values.toAccount.trim() &&
        payload.amount === amount
          ? payload.idempotencyKey
          : createIdempotencyKey('sys'),
    })
    setStage('review')
  }

  async function executeFunding(activePayload: InitialFundsRequest) {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setErrorMessage(null)
    setIsForbidden(false)
    setStage('processing')

    try {
      const response = await createInitialFundsTransfer(activePayload)
      if (!response.transaction) {
        setErrorMessage(response.message)
        setStage('unconfirmed')
        return
      }

      const nextReceipt: SessionReceipt = {
        id: response.transaction._id || activePayload.idempotencyKey,
        transactionId: response.transaction._id,
        fromAccount: response.transaction.fromAccount,
        toAccount: response.transaction.toAccount || activePayload.toAccount,
        amount: response.transaction.amount ?? activePayload.amount,
        currency: 'INR',
        idempotencyKey: activePayload.idempotencyKey,
        serverMessage: response.message,
        documentStatus: response.transaction.status,
        kind: 'initial-funds',
        recordedAt:
          response.transaction.updatedAt ||
          response.transaction.createdAt ||
          new Date().toISOString(),
      }

      recordSessionReceipt(nextReceipt)
      setReceipt(nextReceipt)
      setStage('receipt')

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['account-balance'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      ])
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'forbidden') {
        setIsForbidden(true)
        setErrorMessage(error.message)
        setStage('review')
        return
      }
      if (
        error instanceof ApiError &&
        (error.kind === 'timeout' || error.kind === 'offline' || error.status === 500)
      ) {
        setErrorMessage(error.message)
        setStage('unconfirmed')
        return
      }
      setErrorMessage(error instanceof Error ? error.message : 'Funding request failed.')
      setStage('review')
    } finally {
      inFlightRef.current = false
    }
  }

  function handleReset() {
    setPayload(null)
    setReceipt(null)
    setErrorMessage(null)
    setIsForbidden(false)
    reset()
    setStage('enter')
  }

  return (
    <div className={`${styles.page} page-enter`}>
      <div className={styles.centered}>
        <div className={styles.header}>
          <h1 className="type-page-heading">System initial funding</h1>
          <p className={styles.subtitle}>
            Privileged administrative demonstration route. Server middleware enforces{' '}
            <span className="mono">systemUser</span> authorization.
          </p>
        </div>

        <Banner tone="info" title="Server-enforced authorization">
          Enabling this demonstration route in frontend environment configuration does not
          grant privileges. Standard user sessions receive HTTP 403 Forbidden from the
          backend.
        </Banner>

        {stage === 'enter' && (
          <form onSubmit={handleSubmit(handleReview)} noValidate className={styles.card}>
            <div className={styles.formStack}>
              <Input
                label="Destination account ID"
                type="text"
                placeholder="Paste 24-character destination account ObjectId"
                className="mono"
                error={errors.toAccount?.message}
                {...register('toAccount')}
              />

              <Input
                label="Funding amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                className="tabular-nums"
                error={errors.amountInput?.message}
                {...register('amountInput')}
              />

              <div className={styles.cardFooter}>
                <Button type="submit" variant="primary">
                  Review initial funding
                </Button>
              </div>
            </div>
          </form>
        )}

        {stage === 'review' && payload && (
          <div className={styles.card}>
            <div className={styles.formStack}>
              <h2 className="type-subheading">Review initial funding</h2>

              {errorMessage && (
                <Banner
                  tone={isForbidden ? 'error' : 'warning'}
                  title={isForbidden ? 'Forbidden (HTTP 403)' : 'Funding request failed'}
                >
                  {errorMessage}
                </Banner>
              )}

              <dl className={styles.reviewList}>
                <div className={styles.reviewRow}>
                  <dt>Destination account</dt>
                  <dd className="mono">{payload.toAccount}</dd>
                </div>
                <div className={styles.reviewRow}>
                  <dt>Amount</dt>
                  <dd className="tabular-nums">{formatCurrency(payload.amount, 'INR')}</dd>
                </div>
                <div className={styles.reviewRow}>
                  <dt>Idempotency key</dt>
                  <dd className="mono">{payload.idempotencyKey}</dd>
                </div>
              </dl>

              <div className={styles.reviewActions}>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setErrorMessage(null)
                    setStage('enter')
                  }}
                >
                  <ArrowLeft size={14} aria-hidden />
                  Edit
                </Button>
                <Button variant="primary" onClick={() => void executeFunding(payload)}>
                  Submit system funding
                </Button>
              </div>
            </div>
          </div>
        )}

        {stage === 'processing' && payload && (
          <div className={styles.card} role="status" aria-live="polite">
            <div className={styles.processingBox}>
              <div className={styles.processingSpinner} aria-hidden="true" />
              <h2 className="type-subheading">Your transfer is being processed.</h2>
              <p className="type-caption mono">Idempotency key: {payload.idempotencyKey}</p>
            </div>
          </div>
        )}

        {stage === 'unconfirmed' && payload && (
          <div className={styles.card}>
            <div className={styles.formStack}>
              <Banner tone="warning" title="Funding outcome unconfirmed">
                {errorMessage || 'Outcome could not be confirmed.'}
              </Banner>
              <div className={styles.reviewActions}>
                <Button variant="secondary" onClick={handleReset}>
                  Start over
                </Button>
                <Button variant="primary" onClick={() => void executeFunding(payload)}>
                  Retry with same key
                </Button>
              </div>
            </div>
          </div>
        )}

        {stage === 'receipt' && receipt && (
          <TransactionReceipt receipt={receipt} onNewTransfer={handleReset} />
        )}
      </div>
    </div>
  )
}
