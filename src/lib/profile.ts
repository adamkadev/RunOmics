import { activeLocale } from '@/i18n'
import { SPARSE_WEEKLY_RUN_TARGET, WEEKLY_RUN_TARGET } from '@/domain/training/weeklyRunTarget'

/** The French deployment is the second athlete's (docs/profiles.md): a session-first Today and no Analytics tab. */
export const SECOND_ATHLETE = activeLocale === 'fr'

/** The runs that keep a week in the streak, for this deployment's athlete. */
export const weeklyRunTarget = SECOND_ATHLETE ? SPARSE_WEEKLY_RUN_TARGET : WEEKLY_RUN_TARGET
