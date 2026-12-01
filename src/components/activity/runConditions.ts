import type { ActivityWeather } from '@/domain/activity/types'
import { compassPoint, dewPointC, skyCondition, type SkyCondition } from '@/domain/activity/weather'
import { t } from '@/i18n'
import { GARMIN_CONNECT_URL } from '@/lib/garminConnect'
import { MINUS } from '@/lib/formatters'

/** Feels-like this far from the air temperature changes how the run felt. */
export const FEELS_APART_C = 3
/** Runners feel the air as muggy from about this dew point on. */
export const MUGGY_DEW_POINT_C = 16

/**
 * ["Overcast · 24°C, feels 27°C", "70% humidity · wind 12 km/h SW"]: the extras only when they tell, and two chips
 * so neither wraps at 402 pt.
 */
export function conditionsChips(weather: ActivityWeather): string[] {
  const c = t.activity.conditions
  const sky = Number.isFinite(weather.code) ? skyCondition(weather.code) : null
  const temp = `${Math.round(weather.tempC)}${t.units.celsius}`
  const feels =
    Number.isFinite(weather.apparentTempC) && Math.abs(weather.apparentTempC - weather.tempC) >= FEELS_APART_C
      ? c.feels(`${Math.round(weather.apparentTempC)}${t.units.celsius}`)
      : null
  const air: string[] = []
  if (Number.isFinite(weather.humidityPct) && dewPointC(weather.tempC, weather.humidityPct) >= MUGGY_DEW_POINT_C) {
    air.push(c.humidity(Math.round(weather.humidityPct)))
  }
  if (Number.isFinite(weather.windKph)) {
    const dir = Number.isFinite(weather.windDirDeg) ? ` ${t.activity.weather.compass[compassPoint(weather.windDirDeg)]}` : ''
    air.push(c.wind(`${Math.round(weather.windKph)} ${t.units.kmh}${dir}`))
  }
  const first = [sky && t.activity.weather.conditions[sky], feels ? `${temp}, ${feels}` : temp].filter(Boolean).join(' · ')
  // A chip starts with a capital, as "Clear sky" does: "Wind 2 km/h", "70% humidity · wind 2 km/h".
  const second = air.join(' · ')
  return air.length ? [first, second.charAt(0).toLocaleUpperCase(t.locale) + second.slice(1)] : [first]
}

function degrees(value: number): string {
  const rounded = Math.round(value)
  return `${rounded < 0 ? MINUS : ''}${Math.abs(rounded)}°`
}

interface ConditionsChipView {
  sky: SkyCondition | null
  /** "1° (−3°)": the feels-like in brackets only when it tells. */
  temp: string
  humidity: string | null
  wind: string | null
  /** The chips' words in full, for VoiceOver. */
  label: string
}

/** The one glass chip on the map: sky icon, temperature, then the wind. */
export function conditionsChip(weather: ActivityWeather): ConditionsChipView {
  const sky = Number.isFinite(weather.code) ? skyCondition(weather.code) : null
  const feels = Number.isFinite(weather.apparentTempC) && Math.abs(weather.apparentTempC - weather.tempC) >= FEELS_APART_C
  const muggy = Number.isFinite(weather.humidityPct) && dewPointC(weather.tempC, weather.humidityPct) >= MUGGY_DEW_POINT_C
  const dir = Number.isFinite(weather.windDirDeg) ? ` ${t.activity.weather.compass[compassPoint(weather.windDirDeg)]}` : ''
  return {
    sky,
    temp: feels ? `${degrees(weather.tempC)} (${degrees(weather.apparentTempC)})` : degrees(weather.tempC),
    humidity: muggy ? `${Math.round(weather.humidityPct)}%` : null,
    wind: Number.isFinite(weather.windKph) ? `${Math.round(weather.windKph)} ${t.units.kmh}${dir}` : null,
    label: conditionsChips(weather).join(' · '),
  }
}

/** Garmin Connect's page for one activity: where its shoe is set or changed. */
export function garminActivityUrl(activityId: string): string {
  return `${GARMIN_CONNECT_URL}/activity/${encodeURIComponent(activityId)}`
}
