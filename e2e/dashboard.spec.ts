import { test, expect } from './fixtures'

test('dashboard renders the coach read and the day', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByTestId('today-coach-read')).toBeVisible()
  for (const metric of ['fitness', 'fatigue']) await expect(page.getByTestId(`metric-${metric}`)).toHaveAttribute('href', `/analytics?tab=fitness&metric=${metric}`)

  const steps = page.getByTestId('session-see-steps')
  if (await steps.count()) await expect(steps).toHaveAttribute('href', /^\/plan\?date=\d{4}-\d{2}-\d{2}$/)
  await expect(page.getByTestId('last-run')).toHaveCount(0)

  await expect(page.getByTestId('this-week-link')).toHaveAttribute('href', '/plan?view=week')
  await expect(page.getByTestId('week-bar')).toHaveCount(7)
})
