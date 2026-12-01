'use client'

import { useTheme } from 'next-themes'
import { t } from '@/i18n'
import { CURATED_ACCENTS, persistAccent } from '@/lib/accent'
import { useAccent } from '@/lib/useAccent'
import { useMounted } from '@/lib/useMounted'

/** The idle hairline gives Mono's white swatch an edge on a light card. */
const RING = {
  selected: '0 0 0 2px var(--card), 0 0 0 4px var(--foreground)',
  idle: 'inset 0 0 0 1px var(--line-2)',
}

/** No custom hue: it could land on the zone and status colours. Each 44 pt target touches the next, never overlaps it. */
export function AccentPicker() {
  const accent = useAccent()
  const mounted = useMounted()
  const { resolvedTheme } = useTheme()
  const mode = mounted && resolvedTheme === 'light' ? 'light' : 'dark'

  return (
    <div className="-mr-2 flex shrink-0 flex-nowrap items-center" role="group" aria-label={t.settings.accent.title}>
      {CURATED_ACCENTS.map((option) => {
        const active = mounted && accent === option.id
        const label = t.settings.accent.options[option.id].label
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => persistAccent(option.id)}
            aria-pressed={active}
            className="hit-44 flex size-11 shrink-0 items-center justify-center transition-transform active:scale-90"
          >
            <span aria-hidden style={{ backgroundColor: option[mode].acc, boxShadow: active ? RING.selected : RING.idle }} className="size-7 rounded-full" />
            <span className="sr-only" data-testid="accent-name">{label}</span>
          </button>
        )
      })}
    </div>
  )
}
