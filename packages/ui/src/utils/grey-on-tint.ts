/**
 * Grey text (`text-muted-foreground`) is under 4.5:1 on a tinted background: in a row that is always
 * tinted, or only while it is hovered or selected, it takes a darker one from the foreground.
 * `:where()` keeps the rule as weak as a plain utility: the hover color of a grey button or link in
 * the row still wins.
 *
 * @internal
 */
export const GREY_ON_TINT = '[&_:where(.text-muted-foreground)]:text-foreground/70'
export const GREY_ON_TINT_HOVER =
  '[&:where(:hover,[data-state=selected])_:where(.text-muted-foreground)]:text-foreground/70'
