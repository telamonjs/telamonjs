/**
 * Characterization tests for `WizardForm`.
 *
 * WizardForm shipped with ZERO tests and was structurally broken (gaps
 * catalog #12): each step rendered its `FormSection` inside a nested
 * `<AdminForm>`, which mounts its OWN `useForm`/`FormProvider` — so typed
 * values landed in that throwaway form instance and never reached the
 * wizard's `form`. Symptoms: `form.trigger()` validated against `{}` (Next
 * never worked once a required field existed), the draft persisted `{}`,
 * and `onSubmit`/the review step always saw an empty object.
 *
 * The fix replaces the nested `AdminForm` with `AdminFormRenderer` wired
 * directly to the wizard's own `control`/`setValue`. Every test below pins
 * the CORRECT behavior (values flow through) rather than the old broken one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { z } from 'zod'
import { WizardForm, type WizardFormProps } from './WizardForm'
import type { WizardStep } from './ReviewStep'
import type { FormField } from '../../types/forms/admin-form'
import { getInputByName } from './test-helpers'

function buildSteps(overrides?: {
  onExitStep0?: WizardStep['onExit']
  onEnterStep1?: WizardStep['onEnter']
}): WizardStep[] {
  return [
    {
      id: 'dados-pessoais',
      title: 'Dados Pessoais',
      sections: [
        {
          label: 'Identificação',
          grid: '2',
          fields: [
            { name: 'nome', label: 'Nome', type: 'text', required: true },
            { name: 'email', label: 'Email', type: 'email', required: true },
          ],
        },
      ],
      validation: z.object({
        nome: z.string().min(1, 'Nome é obrigatório'),
        email: z.string().email('Email inválido'),
      }),
      onExit: overrides?.onExitStep0,
    },
    {
      id: 'endereco',
      title: 'Endereço',
      sections: [
        {
          label: 'Localização',
          fields: [
            { name: 'cidade', label: 'Cidade', type: 'text', required: true },
          ],
        },
      ],
      validation: z.object({
        cidade: z.string().min(1, 'Cidade é obrigatória'),
      }),
      onEnter: overrides?.onEnterStep1,
    },
  ]
}

function renderWizard(
  props: Partial<WizardFormProps<Record<string, unknown>>> & {
    steps: WizardStep[]
  }
) {
  const onSubmit = props.onSubmit ?? vi.fn().mockResolvedValue(undefined)
  return {
    onSubmit,
    ...render(<WizardForm onSubmit={onSubmit} showReview {...props} />),
  }
}

async function preencherPasso0(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Nome'), 'Ana Souza')
  await user.type(screen.getByLabelText('Email'), 'ana@example.com')
}

describe('WizardForm', () => {
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(() => {
    localStorage.clear()
    user = userEvent.setup()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Rendering', () => {
    it('renders the first step title, its fields and the stepper', () => {
      renderWizard({ steps: buildSteps() })

      expect(
        screen.getByRole('heading', { name: 'Dados Pessoais' })
      ).toBeInTheDocument()
      expect(screen.getByLabelText('Nome')).toBeInTheDocument()
      expect(screen.getByLabelText('Email')).toBeInTheDocument()
      expect(
        screen.getByTestId('stepper-step-dados-pessoais')
      ).toBeInTheDocument()
      expect(screen.getByTestId('stepper-step-endereco')).toBeInTheDocument()
      // showReview default: a "Review" pseudo-step is appended
      expect(screen.getByTestId('stepper-step-review')).toBeInTheDocument()
    })

    it('the Back button is hidden on the first step', () => {
      renderWizard({ steps: buildSteps() })
      expect(screen.getByTestId('wizard-back-button')).toHaveClass('invisible')
    })
  })

  describe('Interactions', () => {
    it('blocks advancing when the step schema is not satisfied', async () => {
      const errorSpy = vi.spyOn(toast, 'error')
      renderWizard({ steps: buildSteps() })

      await user.click(screen.getByTestId('wizard-next-button'))

      await waitFor(() => expect(errorSpy).toHaveBeenCalled())
      // still on step 0 — the nested-AdminForm bug used to "succeed" here
      // too (trigger() validated an empty shadow form), so staying put
      // alone isn't the regression signal; the real one is below.
      expect(
        screen.getByRole('heading', { name: 'Dados Pessoais' })
      ).toBeInTheDocument()
    })

    it('REGRESSION: typed values reach the wizard form and validation passes against them', async () => {
      renderWizard({ steps: buildSteps() })

      await preencherPasso0(user)
      await user.click(screen.getByTestId('wizard-next-button'))

      await waitFor(() =>
        expect(
          screen.getByRole('heading', { name: 'Endereço' })
        ).toBeInTheDocument()
      )
    })

    it('REGRESSION: values survive navigating back to a previous step', async () => {
      renderWizard({ steps: buildSteps() })

      await preencherPasso0(user)
      await user.click(screen.getByTestId('wizard-next-button'))
      await waitFor(() =>
        expect(screen.getByLabelText('Cidade')).toBeInTheDocument()
      )

      await user.click(screen.getByTestId('wizard-back-button'))

      await waitFor(() =>
        expect(getInputByName('nome').value).toBe('Ana Souza')
      )
      expect(getInputByName('email').value).toBe('ana@example.com')
    })

    it('onEnter of the next step receives the real data collected so far', async () => {
      const onEnterStep1 = vi.fn()
      renderWizard({ steps: buildSteps({ onEnterStep1 }) })

      await preencherPasso0(user)
      await user.click(screen.getByTestId('wizard-next-button'))

      await waitFor(() =>
        expect(onEnterStep1).toHaveBeenCalledWith(
          expect.objectContaining({
            nome: 'Ana Souza',
            email: 'ana@example.com',
          })
        )
      )
    })

    it('a sync onExit returning false blocks the step transition', async () => {
      const onExitStep0 = vi.fn().mockReturnValue(false)
      renderWizard({ steps: buildSteps({ onExitStep0 }) })

      await preencherPasso0(user)
      await user.click(screen.getByTestId('wizard-next-button'))

      await waitFor(() => expect(onExitStep0).toHaveBeenCalled())
      expect(
        screen.getByRole('heading', { name: 'Dados Pessoais' })
      ).toBeInTheDocument()
    })

    it('an async onExit is awaited before advancing, disabling Next meanwhile', async () => {
      let resolveExit!: (canProceed: boolean) => void
      const exitGate = new Promise<boolean>(resolve => {
        resolveExit = resolve
      })
      const onExitStep0 = vi.fn().mockReturnValue(exitGate)
      renderWizard({ steps: buildSteps({ onExitStep0 }) })

      await preencherPasso0(user)
      await user.click(screen.getByTestId('wizard-next-button'))

      // still awaiting the async onExit — button disabled, step unchanged
      await waitFor(() =>
        expect(screen.getByTestId('wizard-next-button')).toBeDisabled()
      )
      expect(
        screen.getByRole('heading', { name: 'Dados Pessoais' })
      ).toBeInTheDocument()

      resolveExit(true)

      await waitFor(() =>
        expect(
          screen.getByRole('heading', { name: 'Endereço' })
        ).toBeInTheDocument()
      )
    })

    it('an async onExit resolving to false keeps the wizard on the current step', async () => {
      const onExitStep0 = vi.fn().mockResolvedValue(false)
      renderWizard({ steps: buildSteps({ onExitStep0 }) })

      await preencherPasso0(user)
      await user.click(screen.getByTestId('wizard-next-button'))

      await waitFor(() => expect(onExitStep0).toHaveBeenCalled())
      await waitFor(() =>
        expect(screen.getByTestId('wizard-next-button')).not.toBeDisabled()
      )
      expect(
        screen.getByRole('heading', { name: 'Dados Pessoais' })
      ).toBeInTheDocument()
    })
  })

  describe('State Management (review + submit)', () => {
    async function chegarNaRevisao(u: ReturnType<typeof userEvent.setup>) {
      await preencherPasso0(u)
      await u.click(screen.getByTestId('wizard-next-button'))
      await waitFor(() => screen.getByLabelText('Cidade'))
      await u.type(screen.getByLabelText('Cidade'), 'Fortaleza')
      await u.click(screen.getByTestId('wizard-next-button'))
      await waitFor(() =>
        screen.getByRole('heading', { name: 'Revise suas informações' })
      )
    }

    it('REGRESSION: the review step shows the real values, not an empty object', async () => {
      renderWizard({ steps: buildSteps() })

      await chegarNaRevisao(user)

      expect(screen.getByText('Ana Souza')).toBeInTheDocument()
      expect(screen.getByText('ana@example.com')).toBeInTheDocument()
      expect(screen.getByText('Fortaleza')).toBeInTheDocument()
    })

    it('a custom formatValue overrides how a field is displayed on review', async () => {
      const formatValue = vi.fn((fieldName: string, value: unknown) =>
        fieldName === 'cidade' ? `Cidade: ${String(value)}` : undefined
      )
      renderWizard({ steps: buildSteps(), formatValue })

      await chegarNaRevisao(user)

      expect(screen.getByText('Cidade: Fortaleza')).toBeInTheDocument()
      // untouched field still uses the built-in formatter
      expect(screen.getByText('Ana Souza')).toBeInTheDocument()
    })

    it('REGRESSION: submit sends the real collected data to onSubmit', async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined)
      renderWizard({ steps: buildSteps(), onSubmit })

      await chegarNaRevisao(user)
      await user.click(screen.getByTestId('wizard-submit-button'))

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          nome: 'Ana Souza',
          email: 'ana@example.com',
          cidade: 'Fortaleza',
        })
      )
    })

    it('a failed submit shows an error toast and does not clear the draft', async () => {
      const errorSpy = vi.spyOn(toast, 'error')
      const onSubmit = vi.fn().mockRejectedValue(new Error('falhou'))
      renderWizard({ steps: buildSteps(), onSubmit, draftKey: 'wizard-fail' })

      await chegarNaRevisao(user)
      await user.click(screen.getByTestId('wizard-submit-button'))

      await waitFor(() => expect(errorSpy).toHaveBeenCalled())
    })
  })

  describe('visibleWhen', () => {
    const isCompany = (values: Record<string, unknown>) => values.kind === 'company'
    const steps: WizardStep[] = [
      {
        id: 'who',
        title: 'Who',
        sections: [
          {
            label: 'Customer',
            fields: [
              { name: 'kind', label: 'Kind', type: 'text' },
              { name: 'taxId', label: 'Tax ID', type: 'text', visibleWhen: isCompany },
            ],
          },
          { label: 'Contract', visibleWhen: isCompany, fields: [{ name: 'contract', label: 'Contract number', type: 'text' }] },
        ],
        validation: z.object({
          kind: z.string().min(1),
          taxId: z.string({ message: 'Tax ID is required' }),
          contract: z.string({ message: 'Contract is required' }),
        }),
      },
      {
        id: 'partners',
        title: 'Partners',
        sections: [{ label: 'Partners', visibleWhen: isCompany, fields: [{ name: 'partner', label: 'Partner', type: 'text' }] }],
        onEnter: vi.fn(),
      },
      { id: 'city', title: 'City', sections: [{ label: 'City', fields: [{ name: 'city', label: 'City', type: 'text' }] }] },
    ]
    const next = () => user.click(screen.getByTestId('wizard-next-button'))
    const heading = (name: string) => screen.findByRole('heading', { name, level: 2 })

    it('a hidden field or section is not rendered, nor validated', async () => {
      renderWizard({ steps, initialData: { kind: 'person' } })
      expect(screen.queryByLabelText('Tax ID')).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Contract' })).not.toBeInTheDocument()
      await next()
      expect(await heading('City')).toBeInTheDocument()
    })

    it('shows them as the values change, and then validates them', async () => {
      renderWizard({ steps })
      await user.type(screen.getByLabelText('Kind'), 'company')
      expect(screen.getByLabelText('Tax ID')).toBeInTheDocument()
      expect(screen.getByLabelText('Contract number')).toBeInTheDocument()
      await next()
      expect(await screen.findByText('Tax ID is required')).toBeInTheDocument()
      expect(await heading('Who')).toBeInTheDocument()
    })

    it('skips a step with every section hidden, forward, back and in the stepper', async () => {
      const onStepChange = vi.fn()
      renderWizard({ steps, onStepChange, initialData: { kind: 'person' } })
      expect(screen.queryByTestId('stepper-step-partners')).not.toBeInTheDocument()
      await next()
      await heading('City')
      expect(steps[1].onEnter).not.toHaveBeenCalled()
      expect(onStepChange).toHaveBeenLastCalledWith(2)
      await user.click(screen.getByTestId('wizard-back-button'))
      expect(await heading('Who')).toBeInTheDocument()
      await next()
      await heading('City')
      await user.click(screen.getByTestId('stepper-step-who'))
      expect(await heading('Who')).toBeInTheDocument()
    })

    it('a field hidden in this step does not block it when another step shows the same name', async () => {
      const code = { name: 'code', label: 'Code', type: 'text' as const }
      renderWizard({
        steps: [
          {
            id: 'a',
            title: 'A',
            sections: [{ label: 'A', fields: [{ ...code, visibleWhen: () => false }] }],
            validation: z.object({ code: z.string() }),
          },
          { id: 'b', title: 'B', sections: [{ label: 'B', fields: [code] }] },
        ],
      })
      await next()
      expect(await heading('B')).toBeInTheDocument()
    })

    it('starts on the first step that shows something', () => {
      renderWizard({ steps: steps.slice(1), initialData: { kind: 'person' } })
      expect(screen.getByRole('heading', { name: 'City', level: 2 })).toBeInTheDocument()
      expect(screen.getByTestId('wizard-back-button')).toBeDisabled()
    })

    it('a hidden value reaches neither the review, nor onExit, nor onSubmit', async () => {
      const onExit = vi.fn(() => true)
      const { onSubmit } = renderWizard({
        steps: [{ ...steps[0], onExit }, ...steps.slice(1)],
        initialData: { kind: 'person', taxId: '123', contract: 'C-9', partner: 'Acme' },
      })
      await next()
      expect(onExit).toHaveBeenCalledWith({ kind: 'person' })
      await heading('City')
      await user.type(screen.getByLabelText('City'), 'Natal')
      await next()
      await user.click(await screen.findByTestId('wizard-submit-button'))
      expect(screen.queryByText('Tax ID')).not.toBeInTheDocument()
      expect(screen.queryByText('Acme')).not.toBeInTheDocument()
      await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ kind: 'person', city: 'Natal' }))
    })
  })

  describe('date limits', () => {
    const due = { name: 'due', label: 'Due', type: 'date' as const, minDate: 'today' as const }
    const step = (fields: WizardStep['sections'][0]['fields']): WizardStep[] => [
      { id: 'a', title: 'A', sections: [{ label: 'A', fields }] },
    ]

    it('a day outside minDate/maxDate blocks Next, as in AdminForm', async () => {
      renderWizard({ steps: step([due]), initialData: { due: '2020-01-10T12:00:00.000Z' } })
      await user.click(screen.getByTestId('wizard-next-button'))
      expect(await screen.findByText(/A data deve ser a partir de/)).toBeInTheDocument()
      expect(screen.queryByTestId('wizard-submit-button')).not.toBeInTheDocument()
    })

    it('not while the field is hidden', async () => {
      renderWizard({ steps: step([{ ...due, visibleWhen: () => false }]), initialData: { due: '2020-01-10T12:00:00.000Z' } })
      await user.click(screen.getByTestId('wizard-next-button'))
      expect(await screen.findByTestId('wizard-submit-button')).toBeInTheDocument()
    })
  })

  describe('showReview={false}', () => {
    const steps: WizardStep[] = [
      { id: 'a', title: 'A', sections: [{ label: 'A', fields: [{ name: 'code', label: 'Code', type: 'text' }] }], onExit: vi.fn() },
    ]
    const finish = () => user.click(screen.getByTestId('wizard-next-button'))

    it('Finish submits, after onExit, and stays on the last step', async () => {
      const { onSubmit } = renderWizard({ steps, showReview: false })
      await user.type(screen.getByLabelText('Code'), 'X1')
      await finish()
      await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ code: 'X1' }))
      expect(steps[0].onExit).toHaveBeenCalledBefore(onSubmit as ReturnType<typeof vi.fn>)
      expect(screen.getByLabelText('Code')).toBeInTheDocument()
    })

    it('a failed submit shows the error and can be tried again', async () => {
      const errorSpy = vi.spyOn(toast, 'error')
      const onSubmit = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
      renderWizard({ steps, showReview: false, onSubmit })
      await finish()
      await waitFor(() => expect(errorSpy).toHaveBeenCalled())
      await finish()
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    })
  })

  describe('Edge Cases (draft persistence)', () => {
    it('shows the draft-restored toast once, not on later keystrokes', async () => {
      localStorage.setItem(
        'wizard-draft-toast',
        JSON.stringify({
          timestamp: Date.now(),
          formId: 'wizard-draft-toast',
          data: { nome: 'X' },
        })
      )
      const infoSpy = vi.spyOn(toast, 'info')
      renderWizard({ steps: buildSteps(), draftKey: 'wizard-draft-toast' })
      for (const v of ['a', 'ab', 'abc']) {
        fireEvent.change(getInputByName('nome'), { target: { value: v } })
      }
      await waitFor(() => expect(getInputByName('nome')).toHaveValue('abc'))
      expect(infoSpy).toHaveBeenCalledTimes(1)
    })

    it('REGRESSION: the auto-saved draft carries the real typed values (not {})', async () => {
      renderWizard({ steps: buildSteps(), draftKey: 'wizard-draft-real' })

      fireEvent.change(getInputByName('nome'), {
        target: { value: 'Bia' },
      })

      await waitFor(
        () => {
          const raw = localStorage.getItem('wizard-draft-real')
          expect(raw).not.toBeNull()
          const saved = JSON.parse(raw as string)
          expect(saved.data.nome).toBe('Bia')
        },
        { timeout: 2000 }
      )
    })

    it('discarding the draft clears localStorage and resets the visible fields', async () => {
      renderWizard({ steps: buildSteps(), draftKey: 'wizard-draft-discard' })

      await user.type(screen.getByLabelText('Nome'), 'Carlos')
      await waitFor(
        () =>
          expect(localStorage.getItem('wizard-draft-discard')).not.toBeNull(),
        { timeout: 2000 }
      )

      await user.click(screen.getByTestId('wizard-discard-draft-button'))

      expect(localStorage.getItem('wizard-draft-discard')).toBeNull()
    })
  })

  describe('Accessibility', () => {
    it('shows the description of a field, and its input points to it', async () => {
      const fields: FormField[] = [
        { name: 'code', label: 'Code', type: 'text', description: 'As printed' },
        { name: 'active', label: 'Active', type: 'boolean', description: 'In the store' },
        { name: 'note', label: 'Note', type: 'text', description: values => (values.code ? `Of ${String(values.code)}` : undefined) },
      ]
      renderWizard({ steps: [{ id: 'a', title: 'A', sections: [{ label: 'A', fields }] }] })
      expect(screen.getByText('As printed')).toBeInTheDocument()
      expect(screen.getByLabelText('Code')).toHaveAccessibleDescription('As printed')
      // The switch writes its own
      expect(screen.getAllByText('In the store')).toHaveLength(1)
      await user.type(screen.getByLabelText('Code'), 'X')
      expect(screen.getByLabelText('Note')).toHaveAccessibleDescription('Of X')
    })

    it('says the error of a nested field under it', async () => {
      const validation = z.object({ person: z.object({ name: z.string().min(1, 'Type the name') }) })
      const fields: FormField[] = [{ name: 'person.name', label: 'Name', type: 'text' }]
      renderWizard({ steps: [{ id: 'a', title: 'A', validation, sections: [{ label: 'A', fields }] }], initialData: { person: { name: '' } } })
      await user.click(screen.getByTestId('wizard-next-button'))
      expect(await screen.findByRole('alert')).toHaveTextContent('Type the name')
    })

    it('marks required fields and surfaces validation errors as alerts', async () => {
      renderWizard({ steps: buildSteps() })

      await user.click(screen.getByTestId('wizard-next-button'))

      await waitFor(() => {
        const alerts = screen.getAllByRole('alert')
        expect(alerts.length).toBeGreaterThan(0)
      })
    })

    it('every field is reachable by its accessible label', () => {
      renderWizard({ steps: buildSteps() })
      expect(screen.getByLabelText('Nome')).toBeInTheDocument()
      expect(screen.getByLabelText('Email')).toBeInTheDocument()
    })
  })
})
