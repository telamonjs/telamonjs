'use client'

import { useId, type ReactNode } from 'react'
import Link from 'next/link'
import { AlertCircle, CheckCircle2, Circle, Minus, XCircle } from 'lucide-react'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { useFormat, useTickingNow } from '../../i18n/use-format'
import type { I18nText } from '../../i18n/msg'
import type { StatusTone } from '../../types/dialog-header'
import { Button } from '../../ui/button'
import { Progress } from '../../ui/progress'
import { StatusBadge } from '../base/StatusBadge'
import { cn } from '../../utils/cn'

export type ReadinessStatus = 'passing' | 'failing' | 'notUsed' | 'notApplicable' | 'unknown'

/** One verified check of a go-live checklist. */
export interface ReadinessItem {
  id: string
  title: I18nText
  status: ReadinessStatus
  /** What was verified, in one sentence ("The branch has a tax id on file"). */
  checkSentence: I18nText
  /** When the check last ran: shown as relative time ("Checked 5 minutes ago"). */
  checkedAt?: Date | string
  /** How long fixing it usually takes. */
  estimatedMinutes?: number
  /** Where to fix it: the title becomes a link. */
  href?: string
  /** Blocks the go-live: sorted first among the failing ones and marked. */
  blocking?: boolean
  /** Nice to have: marked, and left out of the percentage (unless the checklist sets `countOptional`). */
  optional?: boolean
  /**
   * Whether this item offers "Not used" (still needs `onNotUsed`). When set, it decides alone: `true`
   * shows it in any status but `notUsed`/`notApplicable` (a passing item too), `false` hides it.
   * Default: shown on failing and unknown items.
   */
  canMarkNotUsed?: boolean
}

export interface ReadinessGroup {
  id: string
  title: I18nText
  items: ReadinessItem[]
}

export interface ReadinessChecklistProps {
  /** Shown in the order given; only the items inside each group are sorted. */
  groups: ReadinessGroup[]
  /**
   * Shown on failing and unknown items (or per `ReadinessItem.canMarkNotUsed`): "we do not use this",
   * which moves it out of the count.
   */
  onNotUsed?: (id: string) => void
  /** Shown on notUsed items: puts the item back in the count. */
  onCountAgain?: (id: string) => void
  /** Optional items count like any other in the percentage (still marked "Optional"). Default: `false`. */
  countOptional?: boolean
  /** Accessible name of the checklist. Default: "Readiness checklist". */
  label?: I18nText
  className?: string
}

const STATUS: Record<ReadinessStatus, { tone: StatusTone; icon: typeof CheckCircle2 }> = {
  passing: { tone: 'success', icon: CheckCircle2 },
  failing: { tone: 'danger', icon: XCircle },
  unknown: { tone: 'warning', icon: AlertCircle },
  notUsed: { tone: 'neutral', icon: Minus },
  notApplicable: { tone: 'neutral', icon: Circle },
}

/** Sort class: failing+blocking, failing, unknown, passing, notUsed, notApplicable. */
const rank = (item: ReadinessItem): number =>
  item.status === 'failing' ? (item.blocking ? 0 : 1) : { unknown: 2, passing: 3, notUsed: 4, notApplicable: 5 }[item.status]

/** Items sorted by `rank`; `Array.prototype.sort` is stable, so the given order holds within a class. */
const sortReadinessItems = (items: readonly ReadinessItem[]): ReadinessItem[] =>
  [...items].sort((a, b) => rank(a) - rank(b))

/**
 * passing ÷ counted, where counted leaves out notUsed, notApplicable and, unless `countOptional`,
 * optional items (optional ones then count in neither side).
 */
function readinessScore(groups: readonly ReadinessGroup[], countOptional: boolean): { passing: number; total: number } {
  const counted = groups
    .flatMap(g => g.items)
    .filter(i => (countOptional || !i.optional) && i.status !== 'notUsed' && i.status !== 'notApplicable')
  return { passing: counted.filter(i => i.status === 'passing').length, total: counted.length }
}

const toDate = (v: Date | string) => (v instanceof Date ? v : new Date(v))

/** `canMarkNotUsed`, when set, decides alone; otherwise failing and unknown items offer it. */
const offersNotUsed = (item: ReadinessItem): boolean =>
  item.canMarkNotUsed === undefined
    ? item.status === 'failing' || item.status === 'unknown'
    : item.canMarkNotUsed && item.status !== 'notUsed' && item.status !== 'notApplicable'

/**
 * A verified go-live checklist: groups of checks, each passing, failing, unknown, not used or not
 * applicable, with a percentage over the checks that count. Not a linear stepper: any check can be
 * fixed in any order, and the app re-runs the checks.
 */
export function ReadinessChecklist({
  groups,
  onNotUsed,
  onCountAgain,
  countOptional = false,
  label,
  className,
}: ReadinessChecklistProps) {
  const t = useTelamonjsT()
  const text = useText()
  const format = useFormat()
  const now = useTickingNow()
  const { passing, total } = readinessScore(groups, countOptional)
  const ratio = total > 0 ? passing / total : 0
  const name = text(label) ?? t('business.readiness.label')
  const uid = useId()

  const item = (it: ReadinessItem): ReactNode => {
    const { tone, icon: Icon } = STATUS[it.status]
    const title = text(it.title) ?? it.id
    const checked = it.checkedAt !== undefined ? toDate(it.checkedAt) : undefined
    const validChecked = checked && !Number.isNaN(checked.getTime()) ? checked : undefined
    return (
      <li key={it.id} data-testid={`readiness-item-${it.id}`} data-status={it.status} className='flex flex-wrap items-start gap-3 py-3'>
        <StatusBadge
          tone={tone}
          icon={<Icon aria-hidden='true' className='inline h-3 w-3' />}
          label={t(`business.readiness.status.${it.status}`)}
        />
        <div className='min-w-0 flex-1 space-y-1'>
          <div className='flex flex-wrap items-center gap-2'>
            {it.href ? (
              <Link href={it.href} className='font-medium text-foreground underline-offset-4 hover:underline'>
                {title}
              </Link>
            ) : (
              <span className='font-medium text-foreground'>{title}</span>
            )}
            {it.blocking && <StatusBadge tone='danger' label={t('business.readiness.blocking')} />}
            {it.optional && <StatusBadge tone='neutral' label={t('business.readiness.optional')} />}
          </div>
          <p className='text-sm text-muted-foreground'>
            {text(it.checkSentence)}
            {validChecked && (
              <>
                {' · '}
                <time dateTime={validChecked.toISOString()} title={format.dateTime(validChecked)}>
                  {t('business.readiness.checked', { when: format.relative(validChecked, now) })}
                </time>
              </>
            )}
            {it.estimatedMinutes !== undefined && (
              <>
                {' · '}
                {t('business.readiness.minutes', { minutes: it.estimatedMinutes })}
              </>
            )}
          </p>
        </div>
        {onNotUsed && offersNotUsed(it) && (
          <Button
            type='button'
            variant='ghost'
            size='sm'
            aria-label={t('business.readiness.markNotUsedItem', { item: title })}
            onClick={() => onNotUsed(it.id)}
          >
            {t('business.readiness.markNotUsed')}
          </Button>
        )}
        {onCountAgain && it.status === 'notUsed' && (
          <Button
            type='button'
            variant='ghost'
            size='sm'
            aria-label={t('business.readiness.countAgainItem', { item: title })}
            onClick={() => onCountAgain(it.id)}
          >
            {t('business.readiness.countAgain')}
          </Button>
        )}
      </li>
    )
  }

  return (
    <section aria-label={name} className={cn('space-y-4', className)}>
      <div className='space-y-2'>
        <div className='flex items-baseline justify-between gap-2'>
          <span className='text-2xl font-semibold text-foreground' data-testid='readiness-percent'>
            {total > 0 ? format.percent(ratio, 0) : '—'}
          </span>
          <span className='text-sm text-muted-foreground' data-testid='readiness-count'>
            {total > 0 ? t('business.readiness.progress', { passing, total }) : t('business.readiness.nothingToCount')}
          </span>
        </div>
        {total > 0 && (
          <Progress value={Math.round(ratio * 100)} aria-label={t('business.readiness.progressLabel')} className='h-2' />
        )}
      </div>
      {groups.map(group => (
        <section key={group.id} aria-labelledby={`${uid}-${group.id}`} className='space-y-1'>
          <h3 id={`${uid}-${group.id}`} className='text-sm font-semibold text-foreground'>
            {text(group.title)}
          </h3>
          <ul className='divide-y divide-border'>{sortReadinessItems(group.items).map(item)}</ul>
        </section>
      ))}
    </section>
  )
}
