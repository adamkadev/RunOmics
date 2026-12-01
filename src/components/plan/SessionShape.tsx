import type { PlanWorkoutView } from './planWorkoutView'
import { intensityBlocks } from './workoutSteps'
import { workoutSummary } from './workoutSummary'

/** Each step as wide as it lasts: work full height, warm-up, jogs and cool-down under half. */
export function SessionShape({ workout, color, height }: { workout: PlanWorkoutView; color: string; height: number }) {
  const blocks = intensityBlocks(workout.structure, workoutSummary(workout).durationSeconds ?? 0, color)
  const low = Math.round(height * 0.45)
  return (
    <div aria-hidden data-testid="intensity-profile" className="flex items-end gap-[2px]" style={{ height }}>
      {blocks.map((block, i) => (
        <span
          key={i}
          data-tone={block.tone}
          className="min-w-[3px] rounded-[3px]"
          style={{ flexGrow: block.seconds, flexBasis: 0, height: block.tone === 'work' ? height : low, background: block.fill }}
        />
      ))}
    </div>
  )
}
