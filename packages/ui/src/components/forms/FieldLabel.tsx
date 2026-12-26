'use client'

import type { ComponentPropsWithoutRef, MouseEvent } from 'react'
import { Label } from '../../ui/label'

/** In this order: what a click on the label of a field goes to */
const TARGETS = [
  '[contenteditable=true]',
  '[role=radio][aria-checked=true]',
  'input:not([type=hidden], [aria-hidden=true], .hidden), textarea, select',
  'button',
]

/**
 * The label above a field. The controls name themselves (`aria-label`) and their id is not the
 * label's `htmlFor`: two forms on the page, a dialog over another, may have the same field, and the
 * browser would go to the first. So the click looks inside the box of its own field. It only
 * focuses: a switch does not turn, a list does not open.
 */
export function FieldLabel({ name, ...props }: { name: string } & ComponentPropsWithoutRef<typeof Label>) {
  const focus = ({ currentTarget: label }: MouseEvent<HTMLLabelElement>) => {
    // `file`, or an app's own field, with the name as its id: the browser does it
    if (label.control) return
    for (const target of TARGETS) {
      const control = label.parentElement?.querySelector<HTMLElement>(target)
      if (control) return control.focus()
    }
  }
  return <Label htmlFor={name} onClick={focus} {...props} />
}
