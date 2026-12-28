import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DetailPage } from './DetailPage'

vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn() }) }))

const page = (
  <DetailPage
    title='Order 1'
    fieldGroups={[{ title: 'Data', fields: [{ label: 'Code', value: 'A-1', copyable: true }] }]}
  />
)
const copy = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })))

describe('DetailPage: "Copied" of a field', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn(async () => undefined) } })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('goes back to "Copy" after 2 s, counted from the last copy', async () => {
    render(page)
    await copy('Copiar')
    act(() => void vi.advanceTimersByTime(1500))
    await copy('Copiado!')
    act(() => void vi.advanceTimersByTime(1500))
    expect(screen.getByRole('button', { name: 'Copiado!' })).toBeInTheDocument()
    act(() => void vi.advanceTimersByTime(500))
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument()
  })

  it('leaves no timer behind when the page unmounts before', async () => {
    const { unmount } = render(page)
    await copy('Copiar')
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
