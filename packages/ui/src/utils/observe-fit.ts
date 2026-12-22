/**
 * Runs `measure` when a row may stop (or start) fitting its box: the box is
 * resized, or its content changes. The second covers content that grows without
 * the row's own component rendering (an action portaled into it, a child with
 * its own state): the box keeps its width then, so no resize is reported.
 * Returns the cleanup.
 * @internal
 */
export function observeFit(row: HTMLElement, measure: () => void): () => void {
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
  resize?.observe(row)
  const content = new MutationObserver(measure)
  content.observe(row, { childList: true, subtree: true, characterData: true })
  return () => {
    resize?.disconnect()
    content.disconnect()
  }
}
