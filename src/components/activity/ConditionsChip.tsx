import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Droplets, Snowflake, Sun, Wind, type LucideIcon } from 'lucide-react'
import type { ActivityWeather } from '@/domain/activity/types'
import type { SkyCondition } from '@/domain/activity/weather'
import { Glass } from '@/components/ui/GlassSurface'
import { conditionsChip } from './runConditions'

const SKY_ICON: Record<SkyCondition, LucideIcon> = {
  clear: Sun,
  mainlyClear: CloudSun,
  partlyCloudy: CloudSun,
  overcast: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  freezingDrizzle: CloudDrizzle,
  rain: CloudRain,
  freezingRain: CloudRain,
  snow: Snowflake,
  showers: CloudRain,
  snowShowers: CloudSnow,
  thunderstorm: CloudLightning,
}

const ICON = { size: 14, strokeWidth: 2, 'aria-hidden': true } as const

export function ConditionsChip({ weather }: { weather: ActivityWeather }) {
  const view = conditionsChip(weather)
  const SkyIcon = view.sky ? SKY_ICON[view.sky] : null
  return (
    <Glass
      as="p"
      material="clear"
      role="img"
      aria-label={view.label}
      data-testid="run-conditions"
      className="flex items-center gap-1.5 whitespace-nowrap rounded-2xl px-3 py-1.5 text-[12px] text-foreground"
    >
      {SkyIcon && <SkyIcon {...ICON} />}
      <span>{view.temp}</span>
      {view.humidity && (
        <>
          <Droplets {...ICON} className="ml-1" />
          <span>{view.humidity}</span>
        </>
      )}
      {view.wind && (
        <>
          <Wind {...ICON} className="ml-1" />
          <span>{view.wind}</span>
        </>
      )}
    </Glass>
  )
}
