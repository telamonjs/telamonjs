import { Component, type ErrorInfo, type ReactNode } from 'react'
import { logger } from '../../utils/logger'

/** Calls the app's `renderHeader` in a render of its own, where `HeaderBoundary` catches it. @internal */
export function RecordHeader<T>({ render, item }: { render: (item: T) => ReactNode; item: T }) {
  return render(item)
}

interface HeaderBoundaryProps {
  /** The record of the header: another one is another try */
  item: unknown
  title: string
  children: ReactNode
}

/**
 * A header function of the app that throws costs only the rich header: the dialog keeps its title,
 * its content and the page behind it. It happens to a function that reads a field of the list row
 * in an edit opened by a link, where there is only what `getForEdit` answers.
 * @internal
 */
export class HeaderBoundary extends Component<HeaderBoundaryProps, { failed: boolean; item: unknown }> {
  override state = { failed: false, item: this.props.item }

  static getDerivedStateFromProps({ item }: HeaderBoundaryProps, state: { item: unknown }) {
    return item === state.item ? null : { failed: false, item }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error('[Dialog] the header threw: only its title is shown', { error, errorInfo })
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      // the right padding clears the close button and, with `navigation`, the two beside it
      <div className='border-b py-4 pl-4 pr-[calc(3.5rem+var(--dialog-nav,0px))] md:pl-6'>
        <h2 className='truncate text-lg font-semibold text-foreground'>{this.props.title}</h2>
      </div>
    )
  }
}
