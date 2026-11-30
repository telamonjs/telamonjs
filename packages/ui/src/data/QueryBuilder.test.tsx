/**
 * QueryBuilder against the REAL primitives (Select, Button, Input): the
 * keyboard and labelling behavior is Radix's.
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import {
  QueryBuilder,
  type QueryBuilderField,
  type QueryBuilderGroup,
  type QueryBuilderProps,
} from './QueryBuilder'

expect.extend(axeMatchers)

vi.unmock('../ui/select')
vi.unmock('../ui/button')
vi.unmock('../ui/input')
vi.unmock('@radix-ui/react-slot')

const fields: QueryBuilderField[] = [
  {
    name: 'species',
    label: 'Species',
    type: 'enum',
    options: [
      { value: 'dog', label: 'Dog' },
      { value: 'cat', label: 'Cat' },
    ],
  },
  { name: 'age', label: 'Age', type: 'number' },
  { name: 'vaccineOverdue', label: 'Vaccine overdue', type: 'boolean' },
  { name: 'name', label: 'Name', type: 'string' },
  { name: 'bornAt', label: 'Born at', type: 'date' },
]

const empty: QueryBuilderGroup = { type: 'group', combinator: 'and', rules: [] }

/** species = dog AND (age > 7 OR vaccineOverdue = true) */
const nested: QueryBuilderGroup = {
  type: 'group',
  combinator: 'and',
  rules: [
    { type: 'rule', id: 'r1', field: 'species', operator: 'equals', value: 'dog' },
    {
      type: 'group',
      id: 'g1',
      combinator: 'or',
      rules: [
        { type: 'rule', id: 'r2', field: 'age', operator: 'gt', value: 7 },
        { type: 'rule', id: 'r3', field: 'vaccineOverdue', operator: 'equals', value: true },
      ],
    },
  ],
}

function setup(props: Partial<QueryBuilderProps> = {}) {
  const onChange = vi.fn()
  const user = userEvent.setup()
  const utils = render(
    <QueryBuilder fields={fields} value={empty} onChange={onChange} {...props} />
  )
  return { user, onChange, ...utils }
}

/** Parent that owns the tree, as an app does. */
function Controlled({ onTree }: { onTree: (tree: QueryBuilderGroup) => void }) {
  const [tree, setTree] = useState<QueryBuilderGroup>(empty)
  return (
    <QueryBuilder
      fields={fields}
      value={tree}
      onChange={next => {
        setTree(next)
        onTree(next)
      }}
    />
  )
}

const subgroup = () => screen.getAllByRole('group', { name: 'Grupo de condições' })[1]

async function pick(
  user: ReturnType<typeof userEvent.setup>,
  combobox: HTMLElement,
  option: string
) {
  await user.click(combobox)
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('QueryBuilder', () => {
  describe('Rendering', () => {
    it('renders an empty group with its add buttons and no summary', () => {
      setup()
      expect(screen.getByRole('button', { name: 'Adicionar condição' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Adicionar grupo' })).toBeInTheDocument()
      expect(screen.queryByText(/condiç(ão|ões) ativa/)).not.toBeInTheDocument()
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })

    it('renders a nested tree with labelled controls', () => {
      setup({ value: nested })
      const groups = screen.getAllByRole('group', { name: 'Grupo de condições' })
      expect(groups).toHaveLength(2)
      expect(screen.getAllByRole('combobox', { name: 'Campo' })).toHaveLength(3)
      expect(screen.getByRole('spinbutton', { name: 'Valor' })).toHaveValue(7)
      expect(within(groups[1]).getByText('OU')).toBeInTheDocument()
      expect(screen.getByText('E')).toBeInTheDocument()
      // Only the subgroup can be removed
      expect(screen.getAllByRole('button', { name: 'Remover grupo' })).toHaveLength(1)
    })

    it('counts every rule of the tree in the summary', () => {
      setup({ value: nested })
      expect(screen.getByText('3 condições ativas')).toBeInTheDocument()
    })

    it('shows the combinator only when a group has more than one child', () => {
      setup({
        value: { ...empty, rules: [{ type: 'rule', field: 'name', operator: 'equals', value: 'x' }] },
      })
      expect(screen.queryByText('Combinar condições com:')).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('adds a rule with the first field', async () => {
      const { user, onChange } = setup()
      await user.click(screen.getByRole('button', { name: 'Adicionar condição' }))
      expect(onChange).toHaveBeenCalledWith({
        ...empty,
        rules: [{ type: 'rule', id: expect.any(String), field: 'species', operator: 'equals', value: '' }],
      })
    })

    it('adds a subgroup holding one new rule', async () => {
      const { user, onChange } = setup()
      await user.click(screen.getByRole('button', { name: 'Adicionar grupo' }))
      const [group] = onChange.mock.calls[0][0].rules
      expect(group).toMatchObject({
        type: 'group',
        combinator: 'and',
        rules: [{ type: 'rule', field: 'species', operator: 'equals', value: '' }],
      })
    })

    it('removes a rule inside a subgroup, leaving the rest untouched', async () => {
      const { user, onChange } = setup({ value: nested })
      await user.click(within(subgroup()).getAllByRole('button', { name: 'Remover condição' })[0])
      const tree: QueryBuilderGroup = onChange.mock.calls[0][0]
      expect(tree.rules[0]).toBe(nested.rules[0])
      expect(tree.rules[1]).toMatchObject({ id: 'g1', rules: [{ id: 'r3' }] })
    })

    it('removes a subgroup', async () => {
      const { user, onChange } = setup({ value: nested })
      await user.click(screen.getByRole('button', { name: 'Remover grupo' }))
      expect(onChange).toHaveBeenCalledWith({ ...nested, rules: [nested.rules[0]] })
    })

    it('changes a group combinator', async () => {
      const { user, onChange } = setup({ value: nested })
      await pick(user, within(subgroup()).getByRole('combobox', { name: 'Combinar condições com:' }), 'E (AND)')
      expect(onChange.mock.calls[0][0].rules[1]).toMatchObject({ id: 'g1', combinator: 'and' })
    })

    it('resets operator and value when the field changes', async () => {
      const { user, onChange } = setup({ value: nested })
      await pick(user, screen.getAllByRole('combobox', { name: 'Campo' })[0], 'Age')
      expect(onChange.mock.calls[0][0].rules[0]).toEqual({
        type: 'rule',
        id: 'r1',
        field: 'age',
        operator: 'equals',
        value: '',
      })
    })

    it('stores numbers as numbers and dates as YYYY-MM-DD strings', async () => {
      const { user, onChange } = setup({
        value: {
          ...empty,
          rules: [
            { type: 'rule', id: 'a', field: 'age', operator: 'gt', value: '' },
            { type: 'rule', id: 'b', field: 'bornAt', operator: 'gt', value: '' },
          ],
        },
      })
      await user.type(screen.getByRole('spinbutton', { name: 'Valor' }), '8')
      expect(onChange.mock.lastCall?.[0].rules[0].value).toBe(8)
      const date = screen.getAllByLabelText('Valor')[1]
      await user.type(date, '2020-05-01')
      expect(onChange.mock.lastCall?.[0].rules[1].value).toBe('2020-05-01')
    })
  })

  describe('State Management', () => {
    it('builds "species = dog AND (age > 7 OR vaccine overdue)" as a plain tree', async () => {
      const user = userEvent.setup()
      const onTree = vi.fn()
      render(<Controlled onTree={onTree} />)

      await user.click(screen.getByRole('button', { name: 'Adicionar condição' }))
      await pick(user, screen.getByRole('combobox', { name: 'Valor' }), 'Dog')

      await user.click(screen.getAllByRole('button', { name: 'Adicionar grupo' })[0])
      await pick(user, within(subgroup()).getByRole('combobox', { name: 'Campo' }), 'Age')
      await pick(user, within(subgroup()).getByRole('combobox', { name: 'Operador' }), 'Maior que')
      await user.type(within(subgroup()).getByRole('spinbutton', { name: 'Valor' }), '7')

      await user.click(within(subgroup()).getByRole('button', { name: 'Adicionar condição' }))
      await pick(user, within(subgroup()).getAllByRole('combobox', { name: 'Campo' })[1], 'Vaccine overdue')
      await pick(user, within(subgroup()).getByRole('combobox', { name: 'Valor' }), 'Sim')
      await pick(user, within(subgroup()).getByRole('combobox', { name: 'Combinar condições com:' }), 'OU (OR)')

      const tree: QueryBuilderGroup = onTree.mock.lastCall?.[0]
      const id = expect.any(String)
      expect(tree).toEqual({
        type: 'group',
        combinator: 'and',
        rules: [
          { type: 'rule', id, field: 'species', operator: 'equals', value: 'dog' },
          {
            type: 'group',
            id,
            combinator: 'or',
            rules: [
              { type: 'rule', id, field: 'age', operator: 'gt', value: 7 },
              { type: 'rule', id, field: 'vaccineOverdue', operator: 'equals', value: true },
            ],
          },
        ],
      })
      expect(JSON.parse(JSON.stringify(tree))).toEqual(tree)
      expect(screen.getByText('3 condições ativas')).toBeInTheDocument()
    })

    it('renders the value it is given, keeping no copy of its own', () => {
      const { rerender, onChange } = setup({ value: nested })
      rerender(<QueryBuilder fields={fields} value={empty} onChange={onChange} />)
      expect(screen.queryByRole('combobox', { name: 'Campo' })).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('maxDepth=1 offers no subgroups', () => {
      setup({ maxDepth: 1 })
      expect(screen.queryByRole('button', { name: 'Adicionar grupo' })).not.toBeInTheDocument()
    })

    it('maxDepth=2 offers subgroups at the root only', () => {
      setup({ value: nested, maxDepth: 2 })
      expect(screen.getAllByRole('button', { name: 'Adicionar grupo' })).toHaveLength(1)
      expect(within(subgroup()).queryByRole('button', { name: 'Adicionar grupo' })).not.toBeInTheDocument()
    })

    it('hides the value for isNull and shows a missing value as an error', () => {
      setup({
        value: {
          ...empty,
          rules: [
            { type: 'rule', field: 'name', operator: 'isNull', value: null },
            { type: 'rule', field: 'name', operator: 'equals', value: '' },
          ],
        },
      })
      expect(screen.getAllByLabelText('Valor')).toHaveLength(1)
      expect(screen.getByText('Valor é obrigatório')).toBeInTheDocument()
    })

    it('adds a rule with an empty field when there are no fields', async () => {
      const { user, onChange } = setup({ fields: [] })
      await user.click(screen.getByRole('button', { name: 'Adicionar condição' }))
      expect(onChange.mock.calls[0][0].rules[0]).toMatchObject({ field: '' })
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations on a nested tree', async () => {
      const { container } = setup({ value: nested })
      expect(await axe(container)).toHaveNoViolations()
    })

    it('is keyboard operable', async () => {
      const { user, onChange } = setup()
      await user.tab()
      expect(screen.getByRole('button', { name: 'Adicionar condição' })).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onChange).toHaveBeenCalledTimes(1)
      await user.tab()
      expect(screen.getByRole('button', { name: 'Adicionar grupo' })).toHaveFocus()
    })
  })
})
