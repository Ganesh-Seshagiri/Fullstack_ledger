import { z } from 'zod'
import { isValidObjectId } from '../../utils/format'

export const transferFormSchema = z
  .object({
    fromAccount: z
      .string()
      .trim()
      .min(1, 'Select a source account.')
      .refine(isValidObjectId, 'Invalid source account identifier.'),
    toAccount: z
      .string()
      .trim()
      .min(1, 'Enter the recipient account ID.')
      .refine(isValidObjectId, 'Recipient account ID must be a 24-character hex ObjectId.'),
    amountInput: z
      .string()
      .trim()
      .min(1, 'Enter a transfer amount.')
      .refine((val) => /^(?:\d+|\d*\.\d{1,2})$/.test(val), {
        message: 'Enter a positive amount with at most two decimal places.',
      })
      .refine((val) => Number.isFinite(Number(val)) && Number(val) > 0, {
        message: 'Transfer amount must be greater than zero.',
      }),
  })
  .refine((data) => data.fromAccount !== data.toAccount, {
    message: 'Source and recipient accounts cannot be the same.',
    path: ['toAccount'],
  })

export type TransferFormValues = z.infer<typeof transferFormSchema>

export const systemFundingSchema = z.object({
  toAccount: z
    .string()
    .trim()
    .min(1, 'Enter the destination account ID.')
    .refine(isValidObjectId, 'Destination account ID must be a 24-character hex ObjectId.'),
  amountInput: z
    .string()
    .trim()
    .min(1, 'Enter a funding amount.')
    .refine((val) => /^(?:\d+|\d*\.\d{1,2})$/.test(val), {
      message: 'Enter a positive amount with at most two decimal places.',
    })
    .refine((val) => Number.isFinite(Number(val)) && Number(val) > 0, {
      message: 'Funding amount must be greater than zero.',
    }),
})

export type SystemFundingValues = z.infer<typeof systemFundingSchema>
