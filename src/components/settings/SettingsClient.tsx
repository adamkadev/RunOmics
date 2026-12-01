'use client'

import { useEffect, useState, type ReactNode } from 'react'
import type { User } from 'firebase/auth'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { isClientFirebaseConfigured } from '@/lib/firebaseConfig'
import { loadAuth } from '@/lib/loadAuth'
import { useOwnerAuth } from '@/lib/useOwnerAuth'
import { authorizedFetch } from '@/lib/ownerFetch'
import { SIGN_IN_PATH, endSiteSession, replacePage } from '@/lib/siteSession'
import { formatKm, formatRelativeAgo } from '@/lib/formatters'
import { useMounted } from '@/lib/useMounted'
import { t } from '@/i18n'
import { BackButton } from '@/components/ui/BackButton'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Toast, useToast } from '@/components/ui/Toast'
import { AccentPicker } from './AccentPicker'
import { ThemeSegmented } from './ThemeSegmented'
import { GlowRow } from './GlowRow'
import { DataSourceInfo, type SyncDevice } from './DataSourceInfo'
import { RecentErrors } from './RecentErrors'
import { ScheduledJobs } from './ScheduledJobs'
import { GarminSeriesStatus, type GarminSeriesProps } from './GarminSeriesStatus'
import { ConnectedMark } from './GarminMark'
import { NotificationsForm } from './NotificationsForm'
import { BuildInfo } from './BuildInfo'
import { GoalsRacesSection } from './GoalsRacesSection'
import type { GoalYear, UpcomingRace } from '@/domain/goals/types'
import { GROUP_CARD, GROUP_ROW } from './settingsGroup'
import { bodyMetrics } from '@/components/profile/ProfileAthleteStats'
import { GARMIN_CONNECT_URL } from '@/lib/garminConnect'

interface Body {
  heightCm?: number
  weightKg?: number
}

interface Zones {
  lthrBpm?: number
  maxHrBpm?: number
}

interface Props {
  goalsRaces?: { syncedRaces: UpcomingRace[]; writtenGoals: GoalYear[]; today: string }
  lastSyncedAt: string | null
  activityCount: number
  device?: SyncDevice
  zones?: Zones
  privateSite?: boolean
  garminSeries?: GarminSeriesProps
  /** Rounded as Shoes and All time show them, so the gap is the one a reader can check. */
  shoeGap?: { shoeKm: number; withoutKm: number }
}

export function SettingsClient({ goalsRaces, lastSyncedAt, activityCount, device, zones, privateSite = false, garminSeries, shoeGap }: Props) {
  const { user, isOwner, loading } = useOwnerAuth()
  // Signed out from the first render (no Firebase), a page cached hours ago would not hydrate on a relative time.
  const mounted = useMounted()
  const router = useRouter()
  const [signingIn, setSigningIn] = useState(false)
  const { toast, leaving, showToast } = useToast()

  async function handleSignIn() {
    if (!isClientFirebaseConfigured) {
      showToast(t.settings.auth.notConfigured, false)
      return
    }
    if (privateSite) {
      // Safari blocks a popup that waits on Google's iframe; a fresh /sign-in load readies it before the tap.
      replacePage(`${SIGN_IN_PATH}?next=${encodeURIComponent('/settings')}`)
      return
    }
    setSigningIn(true)
    try {
      const { auth, GoogleAuthProvider, browserPopupRedirectResolver, signInWithPopup } = await loadAuth()
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      auth.languageCode = t.locale
      await signInWithPopup(auth, provider, browserPopupRedirectResolver)
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        console.error('Google sign-in failed:', err)
        showToast(t.settings.auth.error, false)
      }
    } finally {
      setSigningIn(false)
    }
  }

  async function handleSignOut() {
    // The private site's session first: it ends at /sign-in and clears this device's cached pages.
    const site = await endSiteSession()
    const { auth, signOut } = await loadAuth()
    await signOut(auth)
    if (site.private) replacePage(SIGN_IN_PATH)
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground border-t-accent" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex flex-col gap-3">
        <SettingsHeader />
        {/* The Apple ID row of iOS Settings: an optional step, so not an accent button. */}
        <button
          type="button"
          onClick={handleSignIn}
          disabled={signingIn}
          className={cn(GROUP_CARD, 'grid min-h-[60px] w-full grid-cols-[minmax(0,1fr)_auto_10px] items-center gap-3 px-4 py-2.5 text-left disabled:opacity-60')}
          data-testid="account-card"
        >
          <span className="min-w-0">
            <b className="block text-[15px] font-semibold text-foreground">{signingIn ? t.settings.auth.signingIn : t.settings.auth.signInRow}</b>
            <span className="block text-[13px] text-muted-foreground">{t.settings.auth.signInHint}</span>
          </span>
          <span className="text-sm text-muted-foreground">{t.settings.auth.provider}</span>
          <ChevronRight size={16} className={CHEVRON} aria-hidden="true" />
        </button>
        <AppearanceSection />
        <WatchSection
          zones={zones}
          device={
            <a href={GARMIN_CONNECT_URL} target="_blank" rel="noreferrer" className={cn(GROUP_ROW, 'min-h-[60px]')} data-testid="garmin-row">
              <span className="min-w-0">
                <span className="block truncate text-foreground">{device?.name ?? t.settings.dataSource.garmin}</span>
                <span className="block text-[12px] leading-4 text-muted-foreground text-pretty">
                  {lastSyncedAt && <ConnectedMark lastSyncedAt={lastSyncedAt} />}
                  {lastSyncedAt && mounted
                    ? t.settings.dataSource.readOnlySynced(formatRelativeAgo(lastSyncedAt), t.common.runs(activityCount))
                    : t.settings.dataSource.readOnly}
                </span>
              </span>
              <ChevronRight size={16} className={CHEVRON} aria-hidden="true" />
            </a>
          }
        />

        <Section title={t.settings.sections.account}>
          <div className={GROUP_CARD}>
            <div className={GROUP_ROW} data-testid="export-row">
              <span className="min-w-0 truncate text-muted-foreground">{t.settings.dataExport.title}</span>
              <span className="shrink-0 text-sm text-muted-foreground">{t.settings.rowAction.needsAccount}</span>
            </div>
            <div className={GROUP_ROW} data-testid="notifications-row">
              <span className="min-w-0 truncate text-muted-foreground">{t.settings.sections.notifications}</span>
              <span className="shrink-0 text-sm text-muted-foreground">{t.settings.rowAction.needsAccount}</span>
            </div>
          </div>
        </Section>

        <BuildInfo onCopied={() => showToast(t.settings.buildCopied, true)} />
        <Toast toast={toast} leaving={leaving} />
      </div>
    )
  }

  if (!isOwner) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-4 px-4">
        <BackButton label={t.pages.settings.back} fallbackHref="/profile" className="lg:hidden" />
        <p className="text-center text-sm text-muted-foreground">{t.settings.auth.accessDenied}</p>
        <Button variant="secondary" onClick={handleSignOut} className="h-11 rounded-xl px-4 text-sm font-medium">
          {t.settings.auth.switchAccount}
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <SettingsHeader />
      <AppearanceSection />
      <WatchSection owner={user} zones={zones} />

      {goalsRaces && (
        <Section title={t.settings.sections.goalsRaces} testId="goals-races">
          <GoalsRacesSection {...goalsRaces} onSaved={showToast} />
        </Section>
      )}

      <Section title={t.settings.sections.data}>
        <DataSourceInfo lastSyncedAt={lastSyncedAt} activityCount={activityCount} device={device} user={user} onDataLive={router.refresh} />
        {shoeGap && shoeGap.withoutKm > 0 && (
          <p className={FOOTNOTE} data-testid="shoe-gap">{t.shoes.tracked(formatKm(shoeGap.shoeKm), formatKm(shoeGap.withoutKm))}</p>
        )}
      </Section>

      <Section title={t.settings.sections.notifications}>
        <NotificationsForm />
      </Section>

      <Section title={t.settings.sections.diagnostics}>
        <RecentErrors user={user} />
        <ScheduledJobs user={user} />
        {garminSeries && <GarminSeriesStatus {...garminSeries} />}
      </Section>

      <button
        type="button"
        onClick={handleSignOut}
        className="mt-1.5 flex min-h-11 w-full items-center justify-center text-sm font-medium text-[var(--neg)] transition-opacity active:opacity-60"
      >
        {t.settings.auth.signOut}
      </button>

      <BuildInfo onCopied={() => showToast(t.settings.buildCopied, true)} />
      <Toast toast={toast} leaving={leaving} />
    </div>
  )
}

function SettingsHeader() {
  return (
    <PageHeader back={<BackButton label={t.pages.settings.back} fallbackHref="/profile" />} backOnPhoneOnly title={t.pages.settings.title} />
  )
}

const CHEVRON = 'shrink-0 text-muted-foreground'
const FOOTNOTE = 'mx-2 -mt-1 text-[12px] leading-4 text-muted-foreground text-pretty'

function Section({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="flex scroll-mt-16 flex-col gap-3" id={testId} data-testid={testId}>
      <h2 data-bar-fade className="mx-1.5 mt-1.5 text-eyebrow uppercase text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}

function AppearanceSection() {
  const a = t.settings
  return (
    <Section title={a.sections.appearance}>
      <div className={GROUP_CARD} data-testid="settings-appearance">
        <div className={GROUP_ROW}>
          <p className="text-foreground">{a.appearance.themeLabel}</p>
          <ThemeSegmented />
        </div>
        <GlowRow className={GROUP_ROW} />
        <div className={cn(GROUP_ROW, 'min-h-[60px]')}>
          <div className="min-w-0">
            <p className="text-foreground">{a.accent.title}</p>
            <p className="text-[12px] leading-4 text-muted-foreground">{a.accent.caption}</p>
          </div>
          <AccentPicker />
        </div>
      </div>
    </Section>
  )
}

export function zonesSummary(zones: Zones | undefined): string | null {
  const p = t.settings.profile
  const parts = [
    zones?.maxHrBpm !== undefined ? p.maxHr(zones.maxHrBpm) : null,
    zones?.lthrBpm !== undefined ? p.lthr(zones.lthrBpm) : null,
  ].filter((part): part is string => part !== null)
  return parts.length > 0 ? parts.join(' · ') : null
}

/** Health data stays the owner's: it comes from an owner-only route, never from the cached page. */
function useOwnerBody(owner: User | null): Body | null {
  const [body, setBody] = useState<Body | null>(null)
  useEffect(() => {
    if (!owner) return
    let alive = true
    authorizedFetch(owner, '/api/athlete/body')
      .then((res) => (res.ok ? (res.json() as Promise<{ heightCm: number | null; weightKg: number | null }>) : null))
      .then((data) => { if (alive && data) setBody({ heightCm: data.heightCm ?? undefined, weightKg: data.weightKg ?? undefined }) })
      .catch(() => {})
    return () => { alive = false }
  }, [owner])
  return body
}

function WatchSection({ owner = null, zones, device }: { owner?: User | null; zones?: Zones; device?: ReactNode }) {
  const body = useOwnerBody(owner)
  const rows = body ? bodyMetrics(body) : []
  const summary = zonesSummary(zones)
  if (!device && rows.length === 0 && !summary) return null
  return (
    <Section title={t.settings.sections.watch} testId="settings-profile">
      <div className={GROUP_CARD}>
        {device}
        {/* One <dl> per row: the group draws a separator between its direct children. */}
        {rows.map((row) => (
          <dl key={row.label} className={GROUP_ROW}>
            <dt className="text-foreground">{row.label}</dt>
            <dd className="text-sm tabular-nums text-muted-foreground" data-testid="profile-value">
              {row.value}
              {row.unit && <span className="ml-1">{row.unit}</span>}
            </dd>
          </dl>
        ))}
        {summary && (
          <Link href="/athlete" className={GROUP_ROW} data-testid="profile-zones">
            <span className="text-foreground">{t.settings.profile.heartRate}</span>
            <span className="flex min-w-0 items-center gap-3">
              <span className="truncate text-sm tabular-nums text-muted-foreground">{summary}</span>
              <ChevronRight size={16} className={CHEVRON} aria-hidden="true" />
            </span>
          </Link>
        )}
      </div>
      <p className={FOOTNOTE} data-testid="profile-read-only">{t.settings.profile.readOnly}</p>
    </Section>
  )
}
