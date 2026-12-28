/** The underlined tab (`ContentTabs`, `AdminTabs`, the sections of a form); the tab carries `data-state`. @internal */
export const UNDERLINE_TAB = `
    relative pb-3 rounded-none bg-transparent
    text-muted-foreground hover:text-foreground
    after:content-[''] after:absolute after:bottom-0 after:left-0 after:right-0
    after:h-0.5 after:bg-primary after:rounded-full
    after:scale-x-0 after:transition-transform after:duration-300 after:origin-center
    data-[state=active]:bg-transparent data-[state=active]:text-primary
    data-[state=active]:after:scale-x-100
    data-[state=active]:shadow-none
  `
