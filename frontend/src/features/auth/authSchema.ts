import { z } from 'zod'

// Matches backend user.model.js email regex and password minlength: 6
const BACKEND_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .regex(BACKEND_EMAIL_REGEX, 'Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
})

export type LoginFormValues = z.infer<typeof loginSchema>

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required.'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .regex(BACKEND_EMAIL_REGEX, 'Enter a valid email address.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.'),
})

export type RegisterFormValues = z.infer<typeof registerSchema>
