/** True for a field the user types into: input, textarea, select or a contenteditable element. Internal. */
export const isEditable = (element: EventTarget | null): boolean =>
  element instanceof HTMLElement &&
  (element.isContentEditable || element.matches('input, textarea, select'))
