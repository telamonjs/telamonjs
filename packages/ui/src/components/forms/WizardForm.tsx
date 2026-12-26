'use client'

import { useState, useTransition, useEffect, useMemo } from 'react'
import {
  useForm,
  FormProvider,
  type DefaultValues,
  type FieldValues,
  type UseFormReturn,
} from 'react-hook-form'
import { Button } from '../../ui/button'
import { cn } from '../../utils'
import { colSpanClass, gridColsClass } from './grid-classes'
import { ChevronLeft, ChevronRight, Loader2, CheckCircle2 } from 'lucide-react'
import { Stepper, StepConfig } from './Stepper'
import { ReviewStep, WizardStep } from './ReviewStep'
import { useFormDraft } from '../../hooks/useFormDraft'
import {
  AdminFormRenderer,
  type AdminFormRendererProps,
} from './AdminFormRenderer'
import { ConditionalField, followValues } from './admin-form/conditional-field'
import { renderFieldDescription } from './admin-form/field-group'
import { formResolver } from './admin-form/form-resolver'
import { getFieldError } from './admin-form/helpers'
import { FieldLabel } from './FieldLabel'
import { hasNoLabelAbove, resolveFormField } from './i18n-fields'
import { useBoxedSwitches } from '../../providers/DialogDefaultsProvider'
import {
  collectHiddenFieldNames,
  omitHiddenFields,
} from './admin-form/visibility'
import type { FormField, FormSection } from '../../types/forms/admin-form'
import { toast } from 'sonner'
import { logger } from '../../utils/logger'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { useFormat } from '../../i18n/use-format'

export interface WizardFormProps<T extends Record<string, unknown>> {
  steps: WizardStep[]
  onSubmit: (data: T) => Promise<void>
  onStepChange?: (currentStep: number) => void
  draftKey?: string
  showReview?: boolean
  orientation?: 'horizontal' | 'vertical'
  initialData?: Partial<T>
  /** Passed through to the review step — see `ReviewStepProps.formatValue`. */
  formatValue?: (fieldName: string, value: unknown) => React.ReactNode
}

/**
 * Renders one step's fields against the WIZARD's own `control`/`setValue`
 * (never a nested `useForm`) via `AdminFormRenderer` — the field-registry
 * renderer for a single controlled field, exported by the lib for exactly
 * this: consuming field types outside of `AdminForm`'s own form instance.
 * Layout mirrors AdminForm's field-group (grid + Label + inline error).
 */
function WizardStepFields({
  fields,
  grid,
  form,
}: {
  fields: FormField[] | FormField[][]
  grid: string
  form: UseFormReturn<FieldValues>
}) {
  const text = useText()
  const boxedSwitches = useBoxedSwitches()
  const flatFields = useMemo(
    () => (fields as (FormField | FormField[])[]).flat().map(f => resolveFormField(f, text, boxedSwitches)),
    [fields, text, boxedSwitches]
  )

  return (
    <div className={cn('grid gap-4', gridColsClass(grid))} role='group'>
      {flatFields.map(field => {
        const error = getFieldError(form.formState.errors, field.name)

        return followValues(form, field, field => (
          <div
            key={field.name}
            className={cn('space-y-2', field.span && colSpanClass(field.span))}
          >
            {!hasNoLabelAbove(field) && (
              <FieldLabel name={field.name}>
                {field.label}{' '}
                {field.required && <span className='text-red-700 dark:text-red-400 ml-1'>*</span>}
              </FieldLabel>
            )}
            <AdminFormRenderer
              // The resolver's inferred `Control<FieldValues, unknown, unknown>`
              // doesn't structurally match `AdminFormRendererProps.control`'s
              // `Control<FieldValues>` (extra RHF v7 generic params) — same
              // shape at runtime, cast at the boundary like every other
              // AdminFormRenderer consumer outside AdminForm's own form.
              {...({
                field,
                control: form.control,
                setValue: form.setValue,
                form,
              } as unknown as AdminFormRendererProps)}
            />
            {renderFieldDescription(field)}
            {error?.message && (
              <p className='text-sm text-red-700 dark:text-red-400 mt-1' role='alert'>
                {error.message}
              </p>
            )}
          </div>
        ))
      })}
    </div>
  )
}

/** Every section hidden by `visibleWhen`: the wizard skips the step. */
const isStepHidden = (step: WizardStep, values: Record<string, unknown>) =>
  step.sections.length > 0 &&
  step.sections.every(section => section.visibleWhen && !section.visibleWhen(values))

export function WizardForm<T extends Record<string, unknown>>({
  steps,
  onSubmit,
  onStepChange,
  draftKey,
  showReview = true,
  orientation = 'horizontal',
  initialData,
  formatValue,
}: WizardFormProps<T>) {
  // react-hook-form's form.watch() returns a subscription API the compiler
  // can't safely memoize (documented incompatible-library case).
  'use no memo'

  const t = useTelamonjsT()
  const text = useText()
  const { time: formatTime } = useFormat()
  const [isPending, startTransition] = useTransition()
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())

  // Draft management
  const {
    draft,
    updateDraft,
    clearDraft,
    hasDraft: checkHasDraft,
    lastSaved,
  } = useFormDraft<T>(draftKey || 'wizard-form', initialData)
  const [currentStep, setCurrentStep] = useState(() =>
    Math.max(0, steps.findIndex(step => !isStepHidden(step, draft)))
  )

  // Show toast if draft exists on mount (once per draftKey; `checkHasDraft`
  // and `t` are intentionally read from the first render of each key).
  useEffect(() => {
    if (draftKey && checkHasDraft()) {
      toast.info(t('form.draftRestored.title'), {
        description: t('form.draftRestored.description'),
        duration: 5000,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per draftKey, not on every identity change
  }, [draftKey])

  const allSections = steps.flatMap(step => step.sections)
  const currentStepConfig = steps[currentStep]
  const isReviewStep = showReview && currentStep === steps.length

  // Form for current step
  const form = useForm<FieldValues>({
    defaultValues: draft as DefaultValues<FieldValues>,
    resolver: formResolver(
      currentStepConfig?.validation,
      { sections: currentStepConfig?.sections },
      t
    ),
  })

  // The steps on screen, by their index in `steps`. Every change of a value
  // renders the wizard again (`updateDraft` below), so this never goes stale.
  const formValues = form.getValues()
  const shownSteps = steps
    .map((_, index) => index)
    .filter(index => index === currentStep || !isStepHidden(steps[index], formValues))
  const isFirstStep = shownSteps[0] === currentStep
  const isLastStep = shownSteps[shownSteps.length - 1] === currentStep

  /** What leaves the wizard: a field hidden by `visibleWhen` stays out, as in AdminForm */
  const visibleValues = () => {
    const values = form.getValues()
    return omitHiddenFields(values, collectHiddenFieldNames({ sections: allSections }, values))
  }

  // Update draft when form values change
  useEffect(() => {
    // eslint-disable-next-line react-hooks/incompatible-library -- form.watch() returns a subscription the compiler can't memoize; 'use no memo' above documents the opt-out but this eslint-plugin-react-hooks version still reports the diagnostic regardless (verified empirically), so the disable is the only way to silence it.
    const subscription = form.watch(values => {
      updateDraft(values as Partial<T>)
    })
    return () => subscription.unsubscribe()
  }, [form, updateDraft])

  // Call onStepChange when step changes
  useEffect(() => {
    onStepChange?.(currentStep)
  }, [currentStep, onStepChange])

  const validateCurrentStep = async (): Promise<boolean> => {
    if (isReviewStep) return true

    const isValid = await form.trigger()
    return isValid
  }

  const submit = async () => {
    try {
      const formData = visibleValues() as T
      await onSubmit(formData)
      clearDraft()
      toast.success(t('form.submitSuccess'))
    } catch (error) {
      logger.error('Error submitting wizard', {
        error: error instanceof Error ? error : String(error),
      })
      toast.error(t('form.submitError'))
    }
  }

  // Wrapped in startTransition (shared `isPending` with submit) because
  // `onExit` may be async (e.g. persist the step before advancing) — the
  // Back/Next/Submit buttons all disable while it resolves.
  const handleNext = () => {
    startTransition(async () => {
      const isValid = await validateCurrentStep()

      if (!isValid) {
        toast.error(t('form.fillRequiredFields'))
        return
      }

      // Execute onExit if defined — may be sync or async
      const formData = visibleValues()
      if (currentStepConfig.onExit) {
        const canProceed = await currentStepConfig.onExit(formData)
        if (canProceed === false) {
          return
        }
      }

      // Mark step as completed
      setCompletedSteps(prev => new Set([...prev, currentStep]))

      // Move to the next step that shows something (else the review)
      const nextStep = shownSteps.find(index => index > currentStep) ?? steps.length
      // Without a review there is nothing after the last step: "Finish" submits
      if (nextStep === steps.length && !showReview) {
        await submit()
        return
      }
      setCurrentStep(nextStep)

      // Execute onEnter for next step
      if (nextStep < steps.length) {
        const nextStepConfig = steps[nextStep]
        nextStepConfig.onEnter?.(formData)
      }
    })
  }

  const handleBack = () => {
    const previous = shownSteps.filter(index => index < currentStep).pop()
    if (previous !== undefined) setCurrentStep(previous)
  }

  const handleStepClick = (position: number) => {
    const stepIndex = shownSteps[position] ?? steps.length
    // Can navigate to completed steps or current step
    if (completedSteps.has(stepIndex) || stepIndex === currentStep) {
      setCurrentStep(stepIndex)
    }
  }

  const handleSubmit = () => startTransition(submit)

  // Generate stepper config
  const stepperConfig: StepConfig[] = [
    ...shownSteps.map(index => ({
      id: steps[index].id,
      title: steps[index].title,
      description: steps[index].description,
      icon: steps[index].icon,
      status: (completedSteps.has(index)
        ? 'completed'
        : index === currentStep
          ? 'current'
          : 'pending') as 'pending' | 'current' | 'completed' | 'error',
    })),
    ...(showReview
      ? [
          {
            id: 'review',
            title: t('form.reviewTitle'),
            description: t('form.reviewDescription'),
            icon: <CheckCircle2 className='w-5 h-5' />,
            status: (currentStep === steps.length ? 'current' : 'pending') as
              | 'pending'
              | 'current'
              | 'completed'
              | 'error',
          },
        ]
      : []),
  ]

  return (
    <div
      className='w-full space-y-8'
      // The wizard is a field of a form: Enter in one of its inputs would submit that form
      onKeyDown={e => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.type !== 'file')
          e.preventDefault()
      }}
    >
      {/* Stepper */}
      <div className='bg-card p-6 rounded-lg shadow-sm border border-border'>
        <Stepper
          steps={stepperConfig}
          currentStep={isReviewStep ? shownSteps.length : shownSteps.indexOf(currentStep)}
          onStepClick={handleStepClick}
          orientation={orientation}
          allowSkip={false}
        />
      </div>

      {/* Step content */}
      <div className='bg-card p-8 rounded-lg shadow-sm border border-border'>
        {isReviewStep ? (
          <ReviewStep
            data={form.getValues()}
            steps={steps}
            onEdit={stepIndex => setCurrentStep(stepIndex)}
            formatValue={formatValue}
          />
        ) : (
          <div className='space-y-6'>
            {/* Step header */}
            <div className='mb-6'>
              <div className='flex items-center gap-3 mb-2'>
                {currentStepConfig.icon && (
                  <div className='text-blue-600 dark:text-blue-300'>
                    {currentStepConfig.icon}
                  </div>
                )}
                <h2 className='text-2xl font-bold text-foreground'>
                  {currentStepConfig.title}
                </h2>
              </div>
              {currentStepConfig.description && (
                <p className='text-sm text-muted-foreground'>
                  {currentStepConfig.description}
                </p>
              )}
            </div>

            {/* Step form fields — rendered against THIS wizard's own
                control/setValue via AdminFormRenderer. FormProvider is kept
                only because file/image field types read useFormContext(). */}
            <FormProvider {...form}>
              <div className='space-y-6'>
                {currentStepConfig.sections.map((section: FormSection, idx) => {
                  const element = (
                    <div key={idx} className='space-y-4'>
                      <div className='flex items-center gap-2'>
                        {section.icon && (
                          <span className='text-muted-foreground'>
                            {section.icon}
                          </span>
                        )}
                        <h3 className='text-lg font-semibold text-foreground'>
                          {text(section.label)}
                        </h3>
                      </div>
                      {section.description && (
                        <p className='text-sm text-muted-foreground mb-4'>
                          {text(section.description)}
                        </p>
                      )}
                      <WizardStepFields
                        fields={section.fields}
                        grid={section.grid || '2'}
                        form={form}
                      />
                    </div>
                  )
                  return section.visibleWhen ? (
                    <ConditionalField key={idx} form={form} visibleWhen={section.visibleWhen}>
                      {() => element}
                    </ConditionalField>
                  ) : (
                    element
                  )
                })}
              </div>
            </FormProvider>
          </div>
        )}

        {/* Draft save indicator */}
        {draftKey && lastSaved && (
          <div className='mt-4 text-xs text-muted-foreground flex items-center gap-2'>
            <div className='w-2 h-2 bg-green-500 rounded-full animate-pulse' />
            {t('form.draftSavedAt', { time: formatTime(lastSaved) })}
          </div>
        )}
      </div>

      {/* Navigation buttons */}
      <div className='flex items-center justify-between'>
        <Button
          type='button'
          variant='outline'
          onClick={handleBack}
          disabled={isFirstStep || isPending}
          data-testid='wizard-back-button'
          className={cn('gap-2 max-md:h-11', isFirstStep && 'invisible')}
        >
          <ChevronLeft className='w-4 h-4' />
          {t('common.previous')}
        </Button>

        <div className='flex items-center gap-3'>
          {draftKey && (
            <Button
              type='button'
              variant='ghost'
              onClick={clearDraft}
              disabled={isPending}
              data-testid='wizard-discard-draft-button'
              className='text-muted-foreground hover:text-foreground max-md:h-11'
            >
              {t('form.discardDraft')}
            </Button>
          )}

          {isReviewStep ? (
            <Button
              type='button'
              onClick={handleSubmit}
              disabled={isPending}
              data-testid='wizard-submit-button'
              className='gap-2 max-md:h-11'
            >
              {isPending ? (
                <>
                  <Loader2 className='w-4 h-4 animate-spin' />
                  {t('form.sending')}
                </>
              ) : (
                <>
                  <CheckCircle2 className='w-4 h-4' />
                  {t('form.confirmAndSubmit')}
                </>
              )}
            </Button>
          ) : (
            <Button
              type='button'
              onClick={handleNext}
              disabled={isPending}
              data-testid='wizard-next-button'
              className='gap-2 max-md:h-11'
            >
              {isLastStep && !showReview ? (
                <>
                  <CheckCircle2 className='w-4 h-4' />
                  {t('form.finish')}
                </>
              ) : (
                <>
                  {t('common.next')}
                  <ChevronRight className='w-4 h-4' />
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export type { WizardStep }
