/**
 * Type-level tests of a job contract with a schema. Type-checked by `pnpm type-check` twice,
 * against zod 4 (`tsconfig.typetest.json`) and zod 3 (`tsconfig.typetest.zod3.json`);
 * the runtime assertion only keeps vitest happy.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { JobOptionsSchema, type ValidatedJobOptions } from '../utils/validation.js'
import { JobContractRegistry } from './registry.js'
import type { JobDefinition } from './types.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Same<A, B> = Equal<{ [K in keyof A]: A[K] }, { [K in keyof B]: B[K] }>
const same = <A, B>(equal: Same<A, B>) => equal

const emailSchema = z.object({ to: z.string().email(), copies: z.array(z.string()).optional() })
type EmailData = z.infer<typeof emailSchema>

export const sendEmail: JobDefinition<EmailData, void> = {
  name: 'send-email',
  module: 'notifications',
  description: 'Send email',
  dispatchable: true,
  schema: emailSchema,
}

export const wrong: JobDefinition<EmailData> = {
  ...sendEmail,
  // @ts-expect-error -- the schema gives another shape
  schema: z.object({ to: z.number() }),
}

export const registry = new JobContractRegistry()
registry.register(sendEmail)
registry.registerMany([sendEmail, { ...sendEmail, name: 'other', schema: z.object({ id: z.string() }) }])

// The app reads its own schema back: still a schema of its zod
export const read = (): EmailData | undefined => registry.get<EmailData>('send-email')?.schema?.parse({ to: 'a@b.co' })

describe('contract types', () => {
  it('compiles', () => {
    expect(same<ValidatedJobOptions, z.infer<typeof JobOptionsSchema>>(true)).toBe(true)
    expect(read()).toEqual({ to: 'a@b.co' })
  })
})
