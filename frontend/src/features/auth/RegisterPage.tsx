'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { ApiError } from '../../api/client'
import { registerUser } from '../../api/endpoints'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/FormField'
import { useSession } from '../../hooks/useSession'
import { AuthLayout } from '../../layouts/AuthLayout'
import { registerSchema, type RegisterFormValues } from './authSchema'
import styles from './AuthForm.module.css'

export function RegisterPage() {
  const router = useRouter()
  const { setAuthenticatedUser, clearLogoutWarning } = useSession()
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  })

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null)
    clearLogoutWarning()

    try {
      const response = await registerUser({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      })
      setAuthenticatedUser(response.user)
      router.replace('/')
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message)
      } else {
        setServerError('Unable to create account. Verify the backend server is reachable.')
      }
    }
  }

  return (
    <AuthLayout
      title="Create your Ledger account"
      subtitle="Register a user profile to create ledger accounts and issue transfers."
    >
      {serverError && (
        <Banner tone="error" title="Registration failed">
          {serverError}
        </Banner>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className={styles.form}>
        <Input
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Priya Nair"
          error={errors.name?.message}
          {...register('name')}
        />

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="priya@company.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Minimum 6 characters"
          hint="At least 6 characters, matching backend password validation."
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
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>

        <p className={styles.switchText}>
          Already registered? <Link href="/login">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
