import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BarChart } from './BarChart'
import { BarChartLazy } from './lazy'

// Mock Recharts
vi.mock('recharts', () => import('../../test/__mocks__/recharts'))

describe('BarChart', () => {
  const mockData = [
    { name: 'Jan', vendas: 4000 },
    { name: 'Fev', vendas: 3000 },
    { name: 'Mar', vendas: 2000 },
  ]

  describe('Rendering', () => {
    it('renders with required props', () => {
      render(<BarChart data={mockData} dataKeys={['vendas']} />)

      expect(screen.getByTestId('bar-chart')).toBeInTheDocument()
      expect(screen.getByTestId('bar-vendas')).toBeInTheDocument()
    })

    it('renders with horizontal layout', () => {
      render(
        <BarChart data={mockData} dataKeys={['vendas']} layout='horizontal' />
      )

      expect(screen.getByTestId('bar-chart')).toHaveAttribute(
        'data-layout',
        'horizontal'
      )
    })

    it('renders with vertical layout', () => {
      render(
        <BarChart data={mockData} dataKeys={['vendas']} layout='vertical' />
      )

      expect(screen.getByTestId('bar-chart')).toHaveAttribute(
        'data-layout',
        'vertical'
      )
    })
  })

  describe('Bar corner radius', () => {
    it('rounds the top corners in horizontal layout (vertical bars)', () => {
      render(<BarChart data={mockData} dataKeys={['vendas']} />)

      expect(screen.getByTestId('bar-vendas')).toHaveAttribute(
        'data-radius',
        '[4,4,0,0]'
      )
    })

    it('rounds the end (right) corners in vertical layout (horizontal bars)', () => {
      render(
        <BarChart
          data={mockData}
          dataKeys={['vendas', 'lucro']}
          layout='vertical'
        />
      )

      expect(screen.getByTestId('bar-vendas')).toHaveAttribute(
        'data-radius',
        '[0,4,4,0]'
      )
      expect(screen.getByTestId('bar-lucro')).toHaveAttribute(
        'data-radius',
        '[0,4,4,0]'
      )
    })
  })

  describe("height: 'auto'", () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Item ${i}`, a: 1, b: 2 }))
    const heightOf = (props: Partial<React.ComponentProps<typeof BarChart>>) => {
      const { unmount } = render(<BarChart data={rows(1)} dataKeys={['a']} layout='vertical' height='auto' {...props} />)
      const height = Number(screen.getByTestId('responsive-container').getAttribute('data-height'))
      unmount()
      return height
    }

    it('grows with the bars of a vertical layout, from a minimum', () => {
      expect(heightOf({})).toBe(120)
      expect(heightOf({ data: [] })).toBe(120)
      expect(heightOf({ data: rows(10) })).toBe(464) // 10 rows of 24 + 16, axis and margins 40, legend 24
      expect(heightOf({ data: rows(10), showLegend: false })).toBe(440)
    })

    it('counts every series and follows maxBarSize', () => {
      expect(heightOf({ data: rows(10), dataKeys: ['a', 'b'] })).toBe(704)
      expect(heightOf({ data: rows(10), maxBarSize: 12 })).toBe(344)
    })

    it('is the default 300 in the horizontal layout, where the bar count changes the width', () => {
      expect(heightOf({ data: rows(40), layout: 'horizontal' })).toBe(300)
    })

    it('the lazy variant reserves the same height while it loads', () => {
      const { container } = render(<BarChartLazy data={rows(10)} dataKeys={['a']} layout='vertical' height='auto' className='mine' />)
      expect(container.querySelector('.mine')).toHaveStyle({ height: '464px' })
    })
  })

  describe('Data Handling', () => {
    it('handles empty data', () => {
      render(<BarChart data={[]} dataKeys={['vendas']} />)

      expect(screen.getByTestId('bar-chart')).toHaveAttribute(
        'data-length',
        '0'
      )
    })

    it('handles multiple data keys', () => {
      render(<BarChart data={mockData} dataKeys={['vendas', 'lucro']} />)

      expect(screen.getByTestId('bar-vendas')).toBeInTheDocument()
      expect(screen.getByTestId('bar-lucro')).toBeInTheDocument()
    })
  })

  describe('Customization', () => {
    it('applies custom colors', () => {
      render(
        <BarChart
          data={mockData}
          dataKeys={['vendas']}
          colors={['#00ff00']}
        />
      )

      expect(screen.getByTestId('bar-vendas')).toHaveAttribute(
        'data-fill',
        '#00ff00'
      )
    })

    it('value axis allows decimals by default', () => {
      render(<BarChart data={mockData} dataKeys={['vendas']} />)

      expect(screen.getByTestId('y-axis')).toHaveAttribute(
        'data-allow-decimals',
        'true'
      )
    })

    it('allowDecimals={false} reaches the value axis in both layouts', () => {
      const { unmount } = render(
        <BarChart data={mockData} dataKeys={['vendas']} allowDecimals={false} />
      )
      expect(screen.getByTestId('y-axis')).toHaveAttribute(
        'data-allow-decimals',
        'false'
      )
      unmount()

      render(
        <BarChart
          data={mockData}
          dataKeys={['vendas']}
          layout='vertical'
          allowDecimals={false}
        />
      )
      expect(screen.getByTestId('x-axis')).toHaveAttribute(
        'data-allow-decimals',
        'false'
      )
    })

    it('categoryAxisWidth sets the category (Y) axis width in vertical layout', () => {
      render(
        <BarChart
          data={mockData}
          dataKeys={['vendas']}
          layout='vertical'
          categoryAxisWidth={160}
        />
      )

      expect(screen.getByTestId('y-axis')).toHaveAttribute('data-width', '160')
    })

    it('maxBarSize reaches every bar', () => {
      render(<BarChart data={mockData} dataKeys={['vendas', 'lucro']} maxBarSize={32} />)

      expect(screen.getByTestId('bar-vendas')).toHaveAttribute('data-max-bar-size', '32')
      expect(screen.getByTestId('bar-lucro')).toHaveAttribute('data-max-bar-size', '32')
    })

    it.each(['horizontal', 'vertical'] as const)('tickFontSize sizes both axes and keeps their color (%s)', layout => {
      render(<BarChart data={mockData} dataKeys={['vendas']} layout={layout} tickFontSize={11} />)

      for (const axis of ['x-axis', 'y-axis']) {
        expect(screen.getByTestId(axis)).toHaveAttribute('data-tick-font-size', '11')
        expect(screen.getByTestId(axis)).toHaveAttribute('data-tick-fill', 'hsl(var(--muted-foreground))')
      }
    })
  })
})
