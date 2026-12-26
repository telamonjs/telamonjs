'use client'

/**
 * QueryBuilder — visual rule editor: a tree of groups whose children
 * (rules or subgroups) are combined by AND / OR. Fully controlled.
 */

import { useId } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { X, Plus } from 'lucide-react'
import { cn } from '../utils'
import { useTelamonjsT } from '../i18n/use-t'
import {
  FieldType,
  Operator,
  QueryBuilderGroup,
  QueryBuilderRule,
  getOperatorsForFieldType,
  validateCondition,
  generateConditionId,
} from './queryBuilderUtils'

export type {
  QueryBuilderGroup,
  QueryBuilderRule,
  QueryBuilderValue,
} from './queryBuilderUtils'

export interface QueryBuilderField {
  name: string
  label: string
  type: FieldType
  options?: Array<{ value: string; label: string }> // For enum type
}

export interface QueryBuilderProps {
  /** Fields a rule can test; the first one is the default of a new rule. */
  fields: QueryBuilderField[]
  /** The rule tree (root group). */
  value: QueryBuilderGroup
  /** Receives the whole new tree on every edit. */
  onChange: (value: QueryBuilderGroup) => void
  /** Group levels allowed, the root included: `1` is one flat group. Default `3`. */
  maxDepth?: number
  className?: string
}

function countRules(group: QueryBuilderGroup): number {
  return group.rules.reduce(
    (n, node) => n + (node.type === 'rule' ? 1 : countRules(node)),
    0
  )
}

export function QueryBuilder({
  fields,
  value,
  onChange,
  maxDepth = 3,
  className,
}: QueryBuilderProps) {
  const t = useTelamonjsT()
  const count = countRules(value)

  return (
    <div className={cn('space-y-4', className)}>
      <GroupEditor
        group={value}
        onChange={onChange}
        fields={fields}
        depth={1}
        maxDepth={maxDepth}
      />
      {count > 0 && (
        <div className='text-xs text-muted-foreground border-t pt-3'>
          {t('data.conditionsActive', { count })}
        </div>
      )}
    </div>
  )
}

interface GroupEditorProps {
  group: QueryBuilderGroup
  onChange: (group: QueryBuilderGroup) => void
  onRemove?: () => void
  fields: QueryBuilderField[]
  depth: number
  maxDepth: number
}

function GroupEditor({
  group,
  onChange,
  onRemove,
  fields,
  depth,
  maxDepth,
}: GroupEditorProps) {
  const t = useTelamonjsT()
  const combinatorLabelId = useId()

  const newRule = (): QueryBuilderRule => ({
    type: 'rule',
    id: generateConditionId(),
    field: fields[0]?.name ?? '',
    operator: 'equals',
    value: '',
  })
  const setRules = (rules: QueryBuilderGroup['rules']) =>
    onChange({ ...group, rules })
  const replaceAt = (index: number, node: QueryBuilderGroup['rules'][number]) =>
    setRules(group.rules.map((n, i) => (i === index ? node : n)))
  const removeAt = (index: number) =>
    setRules(group.rules.filter((_, i) => i !== index))

  return (
    <div
      role='group'
      aria-label={t('data.conditionGroup')}
      className={cn('space-y-4', depth > 1 && 'rounded-md border p-3')}
    >
      {(group.rules.length > 1 || onRemove) && (
        <div className='flex items-center gap-2'>
          {group.rules.length > 1 && (
            <>
              <span
                id={combinatorLabelId}
                className='text-sm text-muted-foreground'
              >
                {t('data.combineConditionsWith')}
              </span>
              <Select
                value={group.combinator}
                onValueChange={combinator =>
                  onChange({
                    ...group,
                    combinator: combinator === 'or' ? 'or' : 'and',
                  })
                }
              >
                <SelectTrigger
                  className='w-[100px]'
                  aria-labelledby={combinatorLabelId}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='and'>{t('data.andOption')}</SelectItem>
                  <SelectItem value='or'>{t('data.orOption')}</SelectItem>
                </SelectContent>
              </Select>
            </>
          )}
          {onRemove && (
            <Button
              variant='ghost'
              size='icon'
              onClick={onRemove}
              className='ml-auto flex-shrink-0'
              title={t('data.removeGroup')}
              aria-label={t('data.removeGroup')}
            >
              <X className='h-4 w-4' />
            </Button>
          )}
        </div>
      )}

      <div className='space-y-3'>
        {group.rules.map((node, index) => (
          <div key={node.id ?? index} className='space-y-2'>
            {index > 0 && (
              <div className='text-xs font-medium text-muted-foreground pl-2'>
                {group.combinator === 'or' ? t('data.logicOr') : t('data.logicAnd')}
              </div>
            )}
            {node.type === 'rule' ? (
              <RuleEditor
                rule={node}
                fields={fields}
                onChange={rule => replaceAt(index, rule)}
                onRemove={() => removeAt(index)}
              />
            ) : (
              <GroupEditor
                group={node}
                fields={fields}
                depth={depth + 1}
                maxDepth={maxDepth}
                onChange={sub => replaceAt(index, sub)}
                onRemove={() => removeAt(index)}
              />
            )}
          </div>
        ))}
      </div>

      <div className='flex gap-2'>
        <Button
          variant='outline'
          size='sm'
          onClick={() => setRules([...group.rules, newRule()])}
          className='flex-1'
          data-testid='query-builder-add-condition'
        >
          <Plus className='h-4 w-4 mr-2' />
          {t('data.addCondition')}
        </Button>
        {depth < maxDepth && (
          <Button
            variant='outline'
            size='sm'
            onClick={() =>
              setRules([
                ...group.rules,
                {
                  type: 'group',
                  id: generateConditionId(),
                  combinator: 'and',
                  rules: [newRule()],
                },
              ])
            }
            className='flex-1'
            data-testid='query-builder-add-group'
          >
            <Plus className='h-4 w-4 mr-2' />
            {t('data.addGroup')}
          </Button>
        )}
      </div>
    </div>
  )
}

interface RuleEditorProps {
  rule: QueryBuilderRule
  fields: QueryBuilderField[]
  onChange: (rule: QueryBuilderRule) => void
  onRemove: () => void
}

function RuleEditor({ rule, fields, onChange, onRemove }: RuleEditorProps) {
  const t = useTelamonjsT()
  const field = fields.find(f => f.name === rule.field)
  const operators = getOperatorsForFieldType(field?.type ?? 'string', t)
  const needsValue = rule.operator !== 'isNull' && rule.operator !== 'isNotNull'
  const update = (patch: Partial<QueryBuilderRule>) =>
    onChange({ ...rule, ...patch })
  const error = validateCondition(rule, t)
  const valueLabel = t('data.valuePlaceholder')

  return (
    <>
      <div className='flex items-start gap-2'>
        <Select
          value={rule.field}
          onValueChange={name => {
            const next = fields.find(f => f.name === name)
            if (!next) return
            // A new field resets the operator and the value
            update({
              field: name,
              operator: getOperatorsForFieldType(next.type, t)[0]?.value ?? 'equals',
              value: '',
            })
          }}
        >
          <SelectTrigger className='w-[180px]' aria-label={t('data.fieldLabel')}>
            <SelectValue placeholder={t('data.selectField')} />
          </SelectTrigger>
          <SelectContent>
            {fields.map(f => (
              <SelectItem key={f.name} value={f.name}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={rule.operator}
          onValueChange={operator => update({ operator: operator as Operator })}
        >
          <SelectTrigger
            className='w-[160px]'
            aria-label={t('data.selectOperatorPlaceholder')}
          >
            <SelectValue placeholder={t('data.selectOperatorPlaceholder')} />
          </SelectTrigger>
          <SelectContent>
            {operators.map(op => (
              <SelectItem key={op.value} value={op.value}>
                {op.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {needsValue && (
          <div className='flex-1'>
            {field?.type === 'boolean' ? (
              <Select
                value={String(rule.value)}
                onValueChange={v => update({ value: v === 'true' })}
              >
                <SelectTrigger aria-label={valueLabel}>
                  <SelectValue placeholder={t('data.selectValue')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='true'>{t('common.yes')}</SelectItem>
                  <SelectItem value='false'>{t('common.no')}</SelectItem>
                </SelectContent>
              </Select>
            ) : field?.type === 'enum' && field.options ? (
              <Select
                value={String(rule.value)}
                onValueChange={v => update({ value: v })}
              >
                <SelectTrigger aria-label={valueLabel}>
                  <SelectValue placeholder={t('data.selectValue')} />
                </SelectTrigger>
                <SelectContent>
                  {field.options.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                type={
                  field?.type === 'date' || field?.type === 'number'
                    ? field.type
                    : 'text'
                }
                value={String(rule.value ?? '')}
                onChange={e =>
                  update({
                    value:
                      field?.type === 'number' && e.target.value
                        ? Number(e.target.value)
                        : e.target.value,
                  })
                }
                placeholder={valueLabel}
                aria-label={valueLabel}
              />
            )}
          </div>
        )}

        <Button
          variant='ghost'
          size='icon'
          onClick={onRemove}
          className='flex-shrink-0'
          title={t('data.removeCondition')}
          aria-label={t('data.removeCondition')}
        >
          <X className='h-4 w-4' />
        </Button>
      </div>

      {error && <p className='text-xs text-red-700 dark:text-red-400 pl-2'>{error}</p>}
    </>
  )
}
