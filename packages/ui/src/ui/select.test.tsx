import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Select, SelectTrigger, SelectValue } from './select'

vi.unmock('./select')

it('SelectTrigger: a value cut in one line starts at the left (a button centres its text)', () => {
  render(
    <Select>
      <SelectTrigger aria-label='Carrier'>
        <SelectValue placeholder='A long name' />
      </SelectTrigger>
    </Select>
  )
  expect(screen.getByRole('combobox')).toHaveClass('text-left', '[&>span]:line-clamp-1')
})
