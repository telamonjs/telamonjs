'use client'

import { useState } from 'react'
import { DateRangeCalendar, DateRangePicker, type DayRange } from '@telamonjs/ui'
import { ComponentPreview } from '../component-preview'

const CODE = `const [period, setPeriod] = useState<DayRange>({ from: '2026-03-02', to: '2026-03-08' })

<DateRangePicker
  value={period}
  onChange={(_dates, days) => setPeriod(days)}
  presets={['today', 'last7Days', 'thisMonth', 'allTime']}
/>

<DateRangeCalendar value={period} onChange={(_dates, days) => setPeriod(days)} presets={[]} />`

export function DateRangePreview() {
  const [period, setPeriod] = useState<DayRange>({ from: '2026-03-02', to: '2026-03-08' })
  return (
    <ComponentPreview
      code={CODE}
      controls={[
        { prop: 'confirm', type: 'boolean' },
        { prop: 'withTime', type: 'boolean' },
      ]}
    >
      {values => (
        <>
          <DateRangePicker
            className='w-72'
            value={period}
            onChange={(_dates, days) => setPeriod(days)}
            presets={['today', 'last7Days', 'thisMonth', 'allTime']}
            confirm={Boolean(values.confirm)}
            withTime={Boolean(values.withTime)}
          />
          <DateRangeCalendar
            className='w-80 rounded-md border'
            value={period}
            onChange={(_dates, days) => setPeriod(days)}
            presets={[]}
            confirm={Boolean(values.confirm)}
            withTime={Boolean(values.withTime)}
          />
        </>
      )}
    </ComponentPreview>
  )
}
