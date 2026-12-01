import { test, expect } from './fixtures'

test('plan week view renders', async ({ page, t }) => {
  await page.goto('/plan')
  await expect(page.getByRole('heading', { name: t.pages.plan.title })).toBeVisible()

  await expect(page.getByTestId('plan-calendar')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('phase-line')).toBeVisible()
  await expect(page.getByTestId('week-agenda').getByRole('listitem')).toHaveCount(7)
})

test('plan opens on the week its URL names', async ({ page }) => {
  await page.goto('/plan?date=2026-10-21')
  await expect(page.getByTestId('day-2026-10-21')).toBeVisible()
})

test('plan month view opens a week on tap', async ({ page }) => {
  await page.goto('/plan?view=month')
  await expect(page.getByTestId('plan-calendar')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('month-week').first().click()
  await expect(page.getByTestId('plan-calendar')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('week-agenda')).toBeVisible()
})
