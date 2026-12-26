/** `renderContent` that is a form of the library: the form brings its own room, the dialog adds none */
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateForm } from '../forms/CreateForm'
import type { FormSection } from '../../types/forms/admin-form'
import { CreateDialog } from './create-dialog'

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/sheet')
const phone = vi.hoisted(() => ({ is: false }))
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => phone.is }))

const section = (label: string): FormSection => ({ label, fields: [{ name: label, label, type: 'text' }] })
const form = <CreateForm sections={[section('Role')]} onSubmitValues={async () => ({ success: true })} />
const show = (content: React.ReactNode) => {
  render(<CreateDialog open onOpenChange={() => {}} title='New member' renderContent={() => content} />)
  return [...screen.getByRole('dialog').querySelectorAll('*')].find(box => box.className?.toString().includes('[&:has('))!
}
/** The paddings that take effect: `[&:has(x)]:p` only when `x` is there (jsdom has no Tailwind) */
const taken = (box: Element) =>
  [...box.className.matchAll(/\[&:has\((\S+?)\)\]:(p\S*)/g)]
    .filter(([, inside]) => box.querySelector(`:scope ${inside}`))
    .map(([, , padding]) => padding)

describe('CreateDialog with a form of the library as its content', () => {
  beforeEach(() => void (phone.is = false))

  it('desktop: the footer of the form is the bottom of the dialog', () => {
    expect(taken(show(form))).toEqual(['pb-0'])
  })
  it('desktop: also after something of the app', () => {
    expect(taken(show(<div><p>Step 2 of 2</p>{form}</div>))).toEqual(['pb-0'])
  })
  it('phone: the form fills the screen, with its own padding', () => {
    phone.is = true
    expect(taken(show(form))).toEqual(['p-0'])
  })
  it('phone: a form with tabs too', () => {
    phone.is = true
    const tabs = <CreateForm useTabs sections={[section('Role'), section('Team')]} onSubmitValues={async () => ({ success: true })} />
    expect(taken(show(tabs))).toEqual(['p-0'])
  })
  it.each([true, false])('content of the app keeps the padding of the dialog (phone: %s)', is => {
    phone.is = is
    expect(taken(show(<p>Find a person</p>))).toEqual([])
  })
})
