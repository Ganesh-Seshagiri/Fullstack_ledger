'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { ApiError } from '../../api/client'
import { loginUser } from '../../api/endpoints'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/FormField'
import { useSession } from '../../hooks/useSession'
import { AuthLayout } from '../../layouts/AuthLayout'
import { loginSchema, type LoginFormValues } from './authSchema'
import styles from './AuthForm.module.css'

export function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { setAuthenticatedUser, logoutWarning, clearLogoutWarning } = useSession()
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const rawFrom = searchParams.get('from') || '/'
  const redirectTo = rawFrom.startsWith('/') && !rawFrom.startsWith('//') ? rawFrom : '/'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(values: LoginFormValues) {
    setServerError(null)
    clearLogoutWarning()

    try {
      const response = await loginUser({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      })
      setAuthenticatedUser(response.user)
      router.replace(redirectTo)
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message)
      } else {
        setServerError('Unable to sign in. Verify the backend server is reachable.')
      }
    }
  }

  return (
    <AuthLayout
      title="Sign in to Ledger"
      subtitle="Access your accounts, derived balances, and double-entry transfers."
    >
      {logoutWarning && (
        <Banner tone="warning" title="Sign-out confirmation incomplete">
          {logoutWarning}
        </Banner>
      )}

      {serverError && (
        <Banner tone="error" title="Sign-in failed">
          {serverError}
        </Banner>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className={styles.form}>
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="alex@company.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          trailingAction={
            <button
              type="button"
              className={styles.eyeButton}
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
            </button>
          }
          {...register('password')}
        />

        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          className={styles.submitButton}
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>

        <p className={styles.switchText}>
          Need a Ledger account? <Link href="/register">Create account</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
