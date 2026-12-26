'use client'

import { Switch } from '../../ui/switch'
import { Label } from '../../ui/label'
import { cn } from '../../utils'
import { getFieldAccessibilityAttrs, TEST_IDS } from '../../utils/test-ids'
import type { FieldRenderer } from './types'

export const BooleanRenderer: FieldRenderer = {
  render: ({ field }) => {
    const accessibilityAttrs = getFieldAccessibilityAttrs({
      name: field.name,
      label: field.label,
      required: field.required,
      error: field.error,
      description: field.description,
    })
    const control = (
      <Switch
        {...accessibilityAttrs}
        disabled={field.readOnly}
        checked={Boolean(field.value || false)}
        onCheckedChange={checked => {
          field.onChange(checked)
        }}
      />
    )
    const descriptionId = TEST_IDS.FORM.description(field.name)

    if (field.boxed) {
      return (
        <label
          data-slot='switch-box'
          className={cn(
            'flex items-center justify-between gap-4 rounded-lg border border-input bg-background px-4 py-3',
            field.readOnly ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-muted/50'
          )}
        >
          <span className='min-w-0 space-y-0.5'>
            <span className='block text-sm font-medium leading-snug'>
              {field.label}
              {field.required && <span className='ml-1 text-red-700 dark:text-red-400'>*</span>}
            </span>
            {field.description && (
              <span id={descriptionId} className='block text-xs text-muted-foreground'>
                {field.description}
              </span>
            )}
          </span>
          {control}
        </label>
      )
    }

    return (
      <div className='flex items-center space-x-2 pt-2'>
        {control}
        {field.description && (
          <Label
            id={descriptionId}
            htmlFor={TEST_IDS.FORM.field(field.name)}
            className='text-sm text-muted-foreground'
          >
            {field.description}
          </Label>
        )}
      </div>
    )
  },
}
