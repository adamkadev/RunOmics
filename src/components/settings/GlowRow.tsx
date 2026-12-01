'use client'

import { Toggle } from '@/components/ui/Toggle'
import { setGlow, useGlow, useReducedTransparency } from '@/lib/glow'
import { t } from '@/i18n'

/**
 * Under iOS Reduce Transparency or Increase Contrast the glow is off whatever
 * the switch says; the switch keeps the saved value and the hint says why.
 */
export function GlowRow({ className }: { className?: string }) {
  const a = t.settings.appearance
  const on = useGlow()
  const reduced = useReducedTransparency()

  return (
    <div className={className} data-testid="glow-row">
      <div className="min-w-0">
        <p className="text-foreground">{a.glowLabel}</p>
        {reduced && (
          <p className="mt-0.5 text-[12px] leading-4 text-muted-foreground" data-testid="glow-hint">
            {a.reducedTransparencyNote}
          </p>
        )}
      </div>
      <Toggle checked={on} onChange={setGlow} label={a.glowLabel} />
    </div>
  )
}
