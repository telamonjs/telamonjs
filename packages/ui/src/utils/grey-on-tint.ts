/**
 * Grey text (`text-muted-foreground`) is under 4.5:1 on a tinted background: in a row that is always
 * tinted, or only while it is hovered or selected, it takes a darker one from the foreground.
 *
 * @internal
 */
export const GREY_ON_TINT = '[&_.text-muted-foreground]:text-foreground/70'
export const GREY_ON_TINT_HOVER = '[&:is(:hover,[data-state=selected])_.text-muted-foreground]:text-foreground/70'
