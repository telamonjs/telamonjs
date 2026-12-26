/**
 * A 44x44 touch area on a phone (below md) around a control that is drawn smaller: a
 * pseudo-element, so nothing moves nor grows. A positioned control takes it as is, any other needs
 * `relative` beside it. Where two controls are closer than that, give each an area as wide as the
 * gap: two areas must not overlap.
 *
 * @internal
 */
export const TOUCH_AREA =
  "max-md:after:absolute max-md:after:left-1/2 max-md:after:top-1/2 max-md:after:h-11 max-md:after:w-full max-md:after:min-w-11 max-md:after:-translate-x-1/2 max-md:after:-translate-y-1/2 max-md:after:content-['']"
