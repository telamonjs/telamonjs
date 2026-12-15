'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Volume2 } from 'lucide-react'
import { useFormat } from '../../i18n/use-format'
import { useTelamonjsT } from '../../i18n/use-t'
import { Button } from '../../ui/button'
import { cn } from '../../utils/cn'
import { useClock } from './clock'

export interface SignageCall {
  /** Tells calls apart: a re-call of the same `code` gets a new `id`. */
  id: string
  /** What is called (a ticket, a name): shown huge. */
  code: string
  label?: string
  /** Where to go (a desk, a room). */
  place?: string
}

export interface SignagePanelProps {
  /** The latest call, shown big. Without it, the waiting text. */
  current?: SignageCall
  /** Earlier calls, in the app's order. */
  history?: readonly SignageCall[]
  /** How many history entries to show. Default: 5. */
  historySize?: number
  /** False shows the offline banner. Reconnecting is the app's job. Default: true. */
  connected?: boolean
  /** Audio URL played when `current.id` changes. */
  chime?: string
  /** Shows an HH:mm clock in the corner. */
  clock?: boolean
  /** Heading area: the unit's name or logo. */
  title?: ReactNode
  className?: string
}

function SignageClock() {
  const format = useFormat()
  const minute = useClock(() => Math.floor(Date.now() / 60_000))
  const at = minute * 60_000
  return (
    <time
      dateTime={new Date(at).toISOString()}
      suppressHydrationWarning
      className='text-[clamp(1.5rem,3vw,4rem)] font-semibold tabular-nums'
    >
      {format.time(at)}
    </time>
  )
}

/**
 * A full-screen call display for a TV: the current call huge, earlier calls beside it, an offline
 * banner, an optional clock and a chime on each new call. Browsers block audio until a user
 * gesture, so with `chime` a "Tap to enable sound" button shows until a play succeeds (and again
 * whenever one is blocked).
 */
export function SignagePanel({
  current,
  history = [],
  historySize = 5,
  connected = true,
  chime,
  clock,
  title,
  className,
}: SignagePanelProps) {
  const t = useTelamonjsT()
  const [soundOn, setSoundOn] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (audioRef.current && chime) audioRef.current.src = chime
  }, [chime])

  const getAudio = (src: string) => (audioRef.current ??= new Audio(src))

  // A gesture primes the element: a muted play counts as the user's permission for later ones.
  const enableSound = () => {
    if (!chime) return
    const audio = getAudio(chime)
    audio.muted = true
    audio.play().then(
      () => {
        audio.pause()
        audio.currentTime = 0
        audio.muted = false
        setSoundOn(true)
      },
      () => {
        audio.muted = false
        setSoundOn(false)
      }
    )
  }

  const currentId = current?.id
  const lastId = useRef(currentId)
  useEffect(() => {
    if (currentId === lastId.current) return
    lastId.current = currentId
    if (!chime || currentId === undefined) return
    const audio = getAudio(chime)
    audio.currentTime = 0
    audio.play().then(
      () => setSoundOn(true),
      () => setSoundOn(false)
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chime only for the id that changed
  }, [currentId])

  const shown = history.slice(0, Math.max(0, historySize))

  return (
    <div className={cn('relative flex min-h-dvh w-full flex-col bg-background text-foreground', className)}>
      {(title || clock) && (
        <div className='flex items-center justify-between gap-[2vw] px-[3vw] pt-[3vh]'>
          <div className='text-[clamp(1.5rem,3vw,4rem)] font-semibold'>{title}</div>
          {clock && <SignageClock />}
        </div>
      )}

      {!connected && (
        <div
          role='status'
          className='mx-[3vw] mt-[2vh] rounded-xl bg-destructive px-[2vw] py-[1.5vh] text-center text-[clamp(1.25rem,2.5vw,3rem)] font-semibold text-destructive-foreground'
        >
          {t('business.signage.offline')}
        </div>
      )}

      <div className={cn('grid flex-1 gap-[3vw] p-[3vw]', shown.length > 0 && 'lg:grid-cols-[2fr_1fr]')}>
        <section
          aria-label={t('business.signage.current')}
          aria-live='polite'
          aria-atomic='true'
          className='flex flex-col items-center justify-center gap-[2vh] rounded-2xl border bg-card p-[3vw] text-center text-card-foreground'
        >
          {current ? (
            // Keyed by id: a re-call of the same code replaces the nodes, so it is announced again.
            <div key={current.id} className='flex flex-col items-center gap-[2vh]'>
              <div className='text-[clamp(4rem,14vw,16rem)] font-bold leading-none tabular-nums'>{current.code}</div>
              {current.label && <div className='text-[clamp(1.5rem,4vw,5rem)]'>{current.label}</div>}
              {current.place && (
                <div className='text-[clamp(1.75rem,5vw,6rem)] font-semibold text-primary'>{current.place}</div>
              )}
            </div>
          ) : (
            <p className='text-[clamp(1.5rem,4vw,4rem)] text-muted-foreground'>{t('business.signage.waiting')}</p>
          )}
        </section>

        {shown.length > 0 && (
          <section className='flex flex-col gap-[2vh]'>
            <h2 className='text-[clamp(1.25rem,2vw,2.5rem)] font-semibold uppercase text-muted-foreground'>
              {t('business.signage.history')}
            </h2>
            <ol className='flex flex-col gap-[1.5vh]'>
              {shown.map(call => (
                <li
                  key={call.id}
                  className='flex items-baseline justify-between gap-[1vw] rounded-xl border bg-card px-[2vw] py-[1.5vh] text-[clamp(1.25rem,3vw,3.5rem)] text-card-foreground'
                >
                  <span className='font-bold tabular-nums'>{call.code}</span>
                  <span className='truncate text-muted-foreground'>
                    {[call.label, call.place].filter(Boolean).join(' · ')}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      {chime && !soundOn && (
        <Button
          type='button'
          size='lg'
          data-testid='signage-enable-sound'
          onClick={enableSound}
          className='absolute bottom-[3vh] right-[3vw] h-auto gap-[1vw] px-[2.5vw] py-[2vh] text-[clamp(1.25rem,2.5vw,3rem)] shadow-lg [&_svg]:size-[1.2em]'
        >
          <Volume2 aria-hidden='true' />
          {t('business.signage.enableSound')}
        </Button>
      )}
    </div>
  )
}
