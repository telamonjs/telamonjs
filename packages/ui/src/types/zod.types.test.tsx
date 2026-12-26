/**
 * Type-level tests of what an app writes with zod. Type-checked by `pnpm type-check` twice,
 * against zod 3 (`tsconfig.typetest.json`) and zod 4 (`tsconfig.typetest.zod4.json`);
 * the runtime assertion only keeps vitest happy.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { AdminForm } from '../components/forms/AdminForm'
import { BaseForm } from '../components/forms/BaseForm'
import { uniqueCPF } from '../components/forms/validators/async-validators'
import { cpf } from '../components/forms/validators/br-validators'
import { submittedValues } from '../testing'
import type { CrudConfig } from './crud'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <A, B>(equal: Equal<A, B>) => equal

const orderSchema = z.object({
  customer: z.string().min(1),
  document: cpf(),
  price: z.coerce.number().transform(v => Math.round(v * 100)),
  status: z.enum(['open', 'paid']).default('open'),
  note: z.string().optional(),
  due: z.date().nullable(),
})
type OrderFormData = z.infer<typeof orderSchema>

interface Order extends OrderFormData {
  id: string
}

export const config: Partial<CrudConfig<Order, OrderFormData>> & Pick<CrudConfig<Order, OrderFormData>, 'form'> = {
  form: { validation: orderSchema, sections: [{ label: 'Order', fields: [] }] },
}

export const shapes: CrudConfig<Order, OrderFormData>['form'][] = [
  { sections: [], validation: orderSchema.refine(v => v.price > 0, { path: ['price'], message: 'Too low' }) },
  { sections: [], validation: orderSchema.superRefine((v, ctx) => void (v.note ?? ctx.addIssue({ code: 'custom' }))) },
  { sections: [], validation: orderSchema.strict().partial() },
  { sections: [], validation: orderSchema.transform(v => ({ ...v, total: v.price })) },
  { sections: [], validation: z.preprocess(v => v, orderSchema) },
  { sections: [], validation: orderSchema.transform(v => ({ price: v.price })).pipe(z.object({ price: z.number() })) },
  { sections: [], validation: orderSchema.and(z.object({ code: z.string() })) },
  { sections: [], validation: z.discriminatedUnion('kind', [z.object({ kind: z.literal('a') }), z.object({ kind: z.literal('b') })]) },
  // @ts-expect-error -- a shape is not a schema
  { sections: [], validation: { price: z.number() } },
]

export const forms = () => (
  <>
    <AdminForm validation={orderSchema} fields={[]} onSubmitValues={async () => ({ success: true })} />
    <BaseForm validation={orderSchema.refine(() => true)} fields={[]} onSubmit={() => {}} />
  </>
)

export const sent = () => submittedValues({ validation: orderSchema, fields: [] }, { price: '1.50' })

// The app reads its own schema back: still a schema of its zod
export const readBack = (form: NonNullable<CrudConfig<Order, OrderFormData>['form']>) => form.validation?.safeParse({}).success

const refined = z.string().refine(value => value.length > 0)
export const inferred = [
  same<ReturnType<typeof cpf>, typeof refined>(true),
  same<ReturnType<typeof uniqueCPF>, typeof refined>(true),
  same<OrderFormData['document'], string>(true),
  same<OrderFormData['price'], number>(true),
  same<OrderFormData['status'], 'open' | 'paid'>(true),
]

describe('zod types', () => {
  it('compiles', () => {
    expect(inferred).not.toContain(false)
  })
})
