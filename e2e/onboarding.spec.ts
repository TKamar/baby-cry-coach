import { LANGS, expect, expectNoSeriousA11yViolations, fill, strings, test } from './fixtures'

for (const lang of LANGS) {
  test.describe(`onboarding (${lang})`, () => {
    test.use({ lang })

    test('first run shows the disclaimer, then the profile step, then home', async ({ page }) => {
      const s = strings(lang)
      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'he' ? 'rtl' : 'ltr')
      await expect(page.getByRole('heading', { name: s.onboarding.disclaimerTitle })).toBeVisible()
      await expect(page.getByRole('navigation')).toHaveCount(0)

      await page.getByRole('button', { name: s.onboarding.accept }).click()
      await expect(page.getByRole('heading', { name: s.onboarding.profileTitle })).toBeVisible()

      await page.getByRole('button', { name: s.onboarding.skip }).click()
      await expect(page.getByRole('navigation')).toBeVisible()
      await expect(page).toHaveURL(/#\/$/)
      await expect(page.getByText(s.week.noProfile)).toBeVisible()
    })

    test('saving a birth date shows the weekly card for that age', async ({ page }) => {
      const s = strings(lang)
      const fortyDaysAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toLocaleDateString('en-CA')
      await page.goto('/')
      await page.getByRole('button', { name: s.onboarding.accept }).click()
      // exact: in Hebrew "תאריך לידה" is also the start of the due-date label.
      await page.getByLabel(s.settings.birthDate, { exact: true }).fill(fortyDaysAgo)
      await page.getByRole('button', { name: s.onboarding.finish }).click()

      await expect(page.getByRole('heading', { name: fill(s.week.weekN, { week: 6 }) })).toBeVisible()
      await expect(page.getByText(s.week.growthSpurtNow)).toBeVisible()
      await expectNoSeriousA11yViolations(page)
    })
  })
}
