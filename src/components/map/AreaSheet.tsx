"use client";

import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { RouteMeta } from "@/application/usecases/GetAllRoutes";
import { GlassLayers, glassClass } from "@/components/ui/GlassSurface";
import { TypeDot } from "@/components/ui/TypeDot";
import { formatDate, formatDistance, formatDuration, formatKm, formatPace, formatPercent } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { TerritoryBand, type TerritoryCardContent } from "./TerritoryBand";
import { nearestSnap, otherAreas, type AreaRow, type SheetSnap } from "./mapUtils";

/** Past this, a pointer on the sheet is a drag rather than a tap. */
const DRAG_START_PX = 6;
/** The top row's 12 pt, its 44 pt buttons and 12 pt of air: the open sheet stops under them. */
const TOP_CLEAR_PX = 68;
/** The dropped sheet's handle and eyebrow, above the tab bar. */
const DROPPED_PX = 60;
/** Enough for a screen of runs; the rest is a count. */
export const MAX_RUNS_SHOWN = 50;

const ROW = "grid min-h-[52px] w-full items-center gap-3 border-t border-border text-left text-[15px] text-foreground";

function useHeight<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, height];
}

interface Props {
  content: TerritoryCardContent | null;
  rows: AreaRow[];
  names: string[];
  selectedIdx: number;
  onSelect: (idx: number) => void;
  /** Newest first, already limited to the map's view. */
  runs: readonly RouteMeta[];
  snap: SheetSnap;
  onSnap: (snap: SheetSnap) => void;
  /** Reports the sheet's visible height, so what floats above it follows. */
  onVisibleHeight?: (px: number) => void;
  /** Leading the open sheet: the Districts layer's next quartier. */
  lead?: ReactNode;
}

export function AreaSheet({ content, rows, names, selectedIdx, onSelect, runs, snap, onSnap, onVisibleHeight, lead }: Props) {
  const s = t.pages.map.sheet;
  const [rootRef, rootH] = useHeight<HTMLDivElement>();
  const [firstRef, firstH] = useHeight<HTMLDivElement>();
  const [tabRef, tabH] = useHeight<HTMLDivElement>();
  const [safeRef, safeH] = useHeight<HTMLDivElement>();
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; id: number; moved: boolean } | null>(null);
  const [dy, setDy] = useState(0);

  const fullH = Math.max(0, rootH - TOP_CLEAR_PX);
  const heights: Record<SheetSnap, number> = {
    down: Math.min(fullH, tabH + DROPPED_PX),
    first: Math.min(fullH, firstH + Math.max(safeH, 16)),
    full: fullH,
  };
  const visible = Math.max(heights.down, Math.min(fullH, heights[snap] - dy));
  const { own, folded, foldedShare } = otherAreas(rows, selectedIdx);

  const lastReported = useRef(-1);
  useLayoutEffect(() => {
    const settled = heights[snap];
    if (settled === lastReported.current) return;
    lastReported.current = settled;
    onVisibleHeight?.(settled);
  });

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (snap === "full" && (scrollRef.current?.scrollTop ?? 0) > 0 && !(e.target as HTMLElement).closest("[data-sheet-grip]")) return;
    drag.current = { y: e.clientY, id: e.pointerId, moved: false };
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const delta = e.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(delta) < DRAG_START_PX) return;
      // Open, the list scrolls up rather than the sheet growing past the top.
      if (snap === "full" && delta < 0) {
        drag.current = null;
        return;
      }
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDy(delta);
  }
  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    onSnap(nearestSnap(heights[snap] - (e.clientY - d.y), heights, snap));
    setDy(0);
  }

  const gripLabel = snap === "down" ? s.raise : snap === "first" ? s.expand : s.collapse;
  const shown = runs.slice(0, MAX_RUNS_SHOWN);

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 z-20">
      <div ref={tabRef} aria-hidden="true" className="invisible absolute h-[calc(var(--tab-bar-float)+var(--tab-bar-h)+var(--safe-bottom))]" />
      <div ref={safeRef} aria-hidden="true" className="invisible absolute h-[var(--safe-bottom)]" />
      <section
        aria-label={t.pages.map.area}
        data-testid="area-sheet"
        data-snap={snap}
        className={glassClass(
          "sheet",
          cn(
            "pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col rounded-b-none rounded-t-[28px] text-foreground",
            dy === 0 && "transition-transform duration-300 ease-out motion-reduce:transition-none",
            snap === "full" ? "touch-pan-y" : "touch-none",
          ),
        )}
        style={{ height: fullH || undefined, transform: `translateY(${fullH - visible}px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <GlassLayers />
        <div ref={scrollRef} className={cn("relative min-h-0 flex-1 px-5", snap === "full" ? "overflow-y-auto overscroll-contain" : "overflow-hidden")}>
          <div ref={firstRef} className="flex flex-col gap-2.5 pt-2.5">
            <button
              type="button"
              data-sheet-grip
              aria-label={gripLabel}
              aria-expanded={snap === "full"}
              onClick={() => onSnap(snap === "first" ? "full" : "first")}
              className="hit-44 -my-2 flex h-6 items-center justify-center self-center px-6"
            >
              <span aria-hidden="true" className="h-[5px] w-10 rounded-[2.5px] bg-[rgb(127_127_127/0.45)]" />
            </button>
            {content && <TerritoryBand {...content} dropped={snap === "down"} />}
            {(own.length > 0 || folded.length > 0) && (
              <ul className={snap === "down" ? "invisible" : undefined}>
                {own.map((row) => (
                  <li key={row.idx}>
                    <button type="button" onClick={() => onSelect(row.idx)} className={ROW} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                      <span className="truncate">{names[row.idx]}</span>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        {formatPercent(row.sharePercent)}
                        <ChevronRight size={16} aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                ))}
                {folded.length > 0 && (
                  <li>
                    <button type="button" onClick={() => onSnap("full")} className={ROW} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                      <span className="truncate">{t.pages.map.moreAreas(folded.length)}</span>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        {formatPercent(Math.round(foldedShare * 100))}
                        <ChevronRight size={16} aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>

          <div className={cn("flex flex-col gap-5 pb-[max(var(--safe-bottom),16px)] pt-5", snap !== "full" && "invisible")} data-testid="area-sheet-more">
            {lead}
            {folded.length > 0 && (
              <section className="flex flex-col">
                <h3 className="pb-2 text-headline text-foreground">{t.pages.map.areas}</h3>
                <ul>
                  {[...own, ...folded].map((row) => (
                    <li key={row.idx}>
                      <button type="button" onClick={() => onSelect(row.idx)} className={ROW} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                        <span className="flex min-w-0 flex-col py-1.5">
                          <span className="truncate">{names[row.idx]}</span>
                          <span className="text-xs text-muted-foreground">
                            {t.common.runs(row.runs)} · {formatKm(row.km)} {t.units.km}
                          </span>
                        </span>
                        <span className="text-muted-foreground">{formatPercent(row.sharePercent)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {runs.length > 0 && (
              <section className="flex flex-col" data-testid="runs-in-view">
                <h3 className="flex items-baseline justify-between gap-3 pb-2">
                  <span className="text-headline text-foreground">{s.runsInView}</span>
                  <span className="text-[13px] text-muted-foreground">{t.common.runs(runs.length)}</span>
                </h3>
                <ul>
                  {shown.map((run) => (
                    <li key={run.id}>
                      <Link href={`/activities/${run.id}`} prefetch={false} className={ROW} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                        <span className="flex min-w-0 flex-col py-1.5">
                          <span className="truncate font-semibold">{formatDate(run.date)}</span>
                          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <TypeDot type={run.type} size={6} />
                            <span className="truncate">
                              {[run.durationSeconds > 0 ? formatDuration(Math.round(run.durationSeconds)) : null, run.paceSecPerKm !== null ? formatPace(run.paceSecPerKm) : null]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                        </span>
                        <span className="font-bold">
                          {formatDistance(run.distanceKm)} <span className="text-xs font-medium text-muted-foreground">{t.units.km}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {runs.length > shown.length && <p className="pt-2 text-xs text-muted-foreground">{s.moreRuns(runs.length - shown.length)}</p>}
              </section>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
