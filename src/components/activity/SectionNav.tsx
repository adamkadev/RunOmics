'use client'

import { useEffect, useRef, useState } from 'react'
import { Glass } from '@/components/ui/GlassSurface'
import { cn } from '@/lib/utils'

export interface SectionLink<T extends string> {
  id: T
  label: string
}

export const sectionAnchor = (id: string) => `run-${id}`

/** Under the compact bar a jump always brings (68 pt, CompactTitleBar's BAR_HEIGHT), the pinned 60 pt row, and 8 pt of air. */
export const SECTION_SCROLL_MARGIN = 'scroll-mt-[calc(var(--safe-top)+136px)]'

/** While a tapped link's smooth scroll runs, the sections it passes do not take the highlight. */
const TAP_LOCK_MS = 700

/** The section whose top has passed under the row; the last once the page can scroll no further. */
export function currentSection<T extends string>(tops: { id: T; top: number }[], line: number, atEnd: boolean): T | null {
  if (tops.length === 0) return null
  if (atEnd) return tops[tops.length - 1]!.id
  let current = tops[0]!.id
  for (const { id, top } of tops) if (top <= line) current = id
  return current
}

export function SectionNav<T extends string>({ sections, label }: { sections: SectionLink<T>[]; label: string }) {
  const [active, setActive] = useState<T | null>(sections[0]?.id ?? null)
  const navRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const locked = useRef<number | null>(null)
  const ids = sections.map((section) => section.id).join('|')

  useEffect(() => {
    const list = ids.split('|') as T[]
    let frame = 0
    const read = () => {
      frame = 0
      const nav = navRef.current
      if (!nav || locked.current !== null) return
      const line = nav.getBoundingClientRect().bottom + 24
      const tops = list.flatMap((id) => {
        const el = document.getElementById(sectionAnchor(id))
        return el ? [{ id, top: el.getBoundingClientRect().top }] : []
      })
      const root = document.documentElement
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= root.scrollHeight - 2
      const next = currentSection(tops, line, atEnd)
      if (next) setActive(next)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    read()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [ids])

  // Keeps the highlighted link in the row's view when the row scrolls sideways.
  useEffect(() => {
    const list = listRef.current
    const link = list?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!list || !link) return
    const left = link.offsetLeft - list.clientWidth / 2 + link.offsetWidth / 2
    list.scrollTo?.({ left: Math.max(0, left), behavior: 'smooth' })
  }, [active])

  const go = (id: T) => {
    const target = document.getElementById(sectionAnchor(id))
    if (!target) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (locked.current !== null) window.clearTimeout(locked.current)
    locked.current = reduce ? null : window.setTimeout(() => { locked.current = null }, TAP_LOCK_MS)
    setActive(id)
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <Glass as="nav" ref={navRef} aria-label={label} className="flex h-11 w-full p-1" data-testid="section-nav">
      <div ref={listRef} className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto overflow-y-hidden">
        {sections.map((section) => {
          const selected = section.id === active
          return (
            <a
              key={section.id}
              href={`#${sectionAnchor(section.id)}`}
              aria-current={selected ? 'true' : undefined}
              onClick={(event) => {
                event.preventDefault()
                go(section.id)
              }}
              className={cn(
                // Grows to share out the bar when the sections fit, so no dead space sits at its end; scrolls when they don't.
                'lg-press hit-44 flex h-9 shrink-0 grow items-center justify-center whitespace-nowrap rounded-full px-3.5 text-[14px] transition-colors',
                selected ? 'bg-[var(--segmented-pill)] font-semibold text-foreground shadow-[var(--segmented-pill-shadow)]' : 'font-medium text-[var(--text-2)]',
              )}
            >
              {section.label}
            </a>
          )
        })}
      </div>
    </Glass>
  )
}
