'use client'

import { useState, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react'
import { DELTA_TONE_COLOR, type DeltaTone } from '@/lib/deltaTone'
import { useUrlParam } from '@/lib/useUrlParam'
import { useSetFullscreenChromeHidden } from '@/components/layout/FullscreenChromeContext'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import type { StoryCard } from './storyCards'

const BACK_ZONE = 1 / 3

const TONES: DeltaTone[] = ['good', 'worse', 'flat']

const noSubscribe = () => () => {}

function Summary({ summary }: { summary: Record<DeltaTone, number> }) {
  const words: Record<DeltaTone, (n: number) => string> = { good: t.checkpoint.better, worse: t.checkpoint.worse, flat: t.checkpoint.level }
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[17px] font-semibold" data-testid="story-summary">
      {TONES.filter((tone) => summary[tone] > 0).map((tone) => (
        <li key={tone} className="flex items-center gap-2 tabular-nums" style={{ color: DELTA_TONE_COLOR[tone] }}>
          <span aria-hidden className="size-2 rounded-full" style={{ background: DELTA_TONE_COLOR[tone] }} />
          {words[tone](summary[tone])}
        </li>
      ))}
    </ul>
  )
}

function Card({ card }: { card: StoryCard }) {
  return (
    <>
      <p className="text-[13px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" data-testid="story-eyebrow">{card.eyebrow}</p>
      <h1 className="text-[40px] font-bold leading-[1.08] tracking-[-0.02em] text-foreground text-pretty" data-testid="story-headline">{card.headline}</h1>
      {card.figure && (
        <p className="flex items-baseline gap-3 tabular-nums" data-testid="story-figure">
          <s className="text-[22px] text-muted-foreground">{card.figure.before}</s>
          <b className="text-[40px] font-bold leading-none text-foreground">{card.figure.after}</b>
        </p>
      )}
      {card.bars && (
        <div aria-hidden className="flex flex-col gap-3" data-testid="story-bars">
          <span className="h-5 rounded-md bg-[var(--line-2)]" style={{ width: `${card.bars.before * 100}%` }} />
          <span className="h-5 rounded-md bg-[var(--data-done)]" style={{ width: `${card.bars.after * 100}%` }} />
        </div>
      )}
      {card.segments && (
        <div aria-hidden className="flex gap-[3px]" data-testid="story-segments">
          {Array.from({ length: card.segments.count }, (_, i) => (
            <span key={i} className={cn('h-2 flex-1 rounded-full', i < card.segments!.done ? 'bg-accent' : 'bg-[var(--line-2)]')} />
          ))}
        </div>
      )}
      {card.summary && <Summary summary={card.summary} />}
      {card.rows.length > 0 && (
        <ul>
          {card.rows.map((row) => (
            <li key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-t border-foreground/10 py-3 text-[15px]" data-testid="story-row">
              <span className="text-foreground">{row.label}</span>
              <span className="tabular-nums">
                {row.before && <span className="text-muted-foreground">{`${row.before} → `}</span>}
                <b className="font-bold text-foreground">{row.after}</b>
                {row.unit && <span className="text-muted-foreground">{` ${row.unit}`}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {card.note && <p className="text-[15px] text-[var(--text-2)] text-pretty">{card.note}</p>}
    </>
  )
}

/** The cycle as cards tapped through, like a plan replay; the rows stay one tap away behind the last. */
export function CheckpointStory({ cards, top, close, details }: { cards: StoryCard[]; top: string; close: ReactNode; details: ReactNode }) {
  const [view, setView] = useUrlParam('view')
  const [index, setIndex] = useState(0)
  const canShare = useSyncExternalStore(noSubscribe, () => typeof navigator.share === 'function', () => false)
  useSetFullscreenChromeHidden(view !== 'details')

  if (view === 'details') return <>{details}</>

  const card = cards[Math.min(index, cards.length - 1)]!
  const last = index >= cards.length - 1
  const next = () => setIndex((i) => Math.min(i + 1, cards.length - 1))
  const previous = () => setIndex((i) => Math.max(i - 1, 0))
  // As in a social app's stories: the left third steps back, the rest forward.
  const tap = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (event.clientX - box.left < box.width * BACK_ZONE) previous()
    else if (!last) next()
  }
  const share = () => navigator.share({ title: t.checkpoint.title, text: card.headline }).catch(() => {})

  return (
    <div className="flex min-h-[calc(100svh-120px)] flex-col gap-3.5" data-testid="checkpoint-story" data-card={card.key}>
      <div className="flex gap-1" role="img" aria-label={t.checkpoint.story.cardOf(index + 1, cards.length)}>
        {cards.map((c, i) => (
          <span key={c.key} className={cn('h-1 flex-1 rounded-full', i <= index ? 'bg-accent' : 'bg-[var(--line-2)]')} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-[var(--text-2)]">{top}</p>
        {close}
      </div>
      <div className="flex flex-1 flex-col justify-center gap-[22px] px-1.5 pb-16" onClick={tap} data-testid="story-card">
        <Card card={card} />
      </div>
      <div className="flex items-center justify-between gap-3 px-1.5 pb-2 text-[13px] text-muted-foreground">
        {last ? (
          <button type="button" onClick={() => setView('details')} className={buttonClass({ className: 'h-11 px-5 text-[15px]' })} data-testid="story-details">
            {t.checkpoint.story.details}
          </button>
        ) : (
          <button type="button" onClick={next} className="hit-44 min-h-11 text-left" data-testid="story-next">
            {t.checkpoint.story.tapFor(t.checkpoint.story.tapNames[cards[index + 1]!.key] ?? cards[index + 1]!.eyebrow.toLocaleLowerCase(t.locale))}
          </button>
        )}
        {canShare && (
          <button type="button" onClick={share} className="flex min-h-11 items-center rounded-full bg-foreground/[0.08] px-4 text-[15px] text-foreground">
            {t.checkpoint.story.share}
          </button>
        )}
      </div>
    </div>
  )
}
