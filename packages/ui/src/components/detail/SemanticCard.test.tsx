import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Home } from 'lucide-react'
import { SemanticCard } from './SemanticCard'

describe('SemanticCard heading level', () => {
  it('renders h3 by default', () => {
    render(<SemanticCard title='T' icon={Home} color='blue'>x</SemanticCard>)
    expect(screen.getByRole('heading', { level: 3, name: 'T' })).toBeInTheDocument()
  })
  it('renders h2 when headingLevel=2', () => {
    render(<SemanticCard title='T' icon={Home} color='blue' headingLevel={2}>x</SemanticCard>)
    expect(screen.getByRole('heading', { level: 2, name: 'T' })).toBeInTheDocument()
  })

  it('action sits on the title line, outside the heading', () => {
    render(<SemanticCard title='T' icon={Home} color='blue' action={<button type='button'>Edit</button>}>x</SemanticCard>)
    const heading = screen.getByRole('heading', { level: 3, name: 'T' }) // the name has no "Edit"
    const button = screen.getByRole('button', { name: 'Edit' })
    expect(heading).not.toContainElement(button)
    expect(heading.parentElement).toContainElement(button)
    expect(heading.parentElement).toHaveClass('flex', 'justify-between')
    // very narrow: the action goes to its own line instead of over the title
    expect(heading.parentElement).toHaveClass('flex-wrap')
    expect(heading).toHaveClass('min-w-0', 'flex-1', 'basis-32')
  })

  it('bodyClassName styles the div around the children', () => {
    render(<SemanticCard title='T' icon={Home} color='blue' bodyClassName='min-h-0 flex-1 overflow-auto'>x</SemanticCard>)
    expect(screen.getByText('x')).toHaveClass('min-h-0', 'flex-1', 'overflow-auto', 'space-y-2.5')
  })
})
