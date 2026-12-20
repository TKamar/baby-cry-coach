import { LANGS, expect, expectNoSeriousA11yViolations, skipOnboarding, strings, test } from './fixtures'

/**
 * WCAG 2.1 A/AA scan (axe-core) of every screen and step, in both languages.
 * States that need data (weekly card with a profile, follow-up card, emergency screen)
 * are scanned in the specs that reach them: onboarding, follow-up and identify.
 */
for (const lang of LANGS) {
  test.describe(`accessibility (${lang})`, () => {
    test.use({ lang })

    test('onboarding screens', async ({ page }) => {
      const s = strings(lang).onboarding
      await page.goto('/')
      await expect(page.getByRole('heading', { name: s.welcomeTitle })).toBeVisible()
      await expectNoSeriousA11yViolations(page)

      await page.getByRole('button', { name: s.accept }).click()
      await expect(page.getByRole('heading', { name: s.profileTitle })).toBeVisible()
      await expectNoSeriousA11yViolations(page)
    })

    test('home, learn, log and settings', async ({ page }) => {
      const s = strings(lang)
      await skipOnboarding(page, lang)
      await expectNoSeriousA11yViolations(page)

      for (const [nav, title] of [
        [s.nav.learn, s.learn.title],
        [s.nav.log, s.log.title],
        [s.nav.settings, s.settings.title],
      ]) {
        await page.getByRole('link', { name: nav }).click()
        await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
        await expectNoSeriousA11yViolations(page)
      }
    })

    test('log with an entry', async ({ page }) => {
      const s = strings(lang)
      await skipOnboarding(page, lang)
      await page.getByRole('link', { name: s.nav.log }).click()
      await page.getByRole('button', { name: s.log.fed }).click()
      await expect(page.getByRole('listitem').filter({ hasText: s.log.fed })).toBeVisible()
      await expectNoSeriousA11yViolations(page)
    })

    test('every identify step and the result', async ({ page }) => {
      const s = strings(lang).identify
      await skipOnboarding(page, lang)
      await page.getByRole('link', { name: strings(lang).nav.identify }).click()

      await expect(page.getByRole('heading', { name: s.redFlagsTitle })).toBeVisible()
      await expectNoSeriousA11yViolations(page)

      await page.getByRole('button', { name: s.noneOfThese }).click()
      await expect(page.getByRole('heading', { name: s.signsTitle })).toBeVisible()
      await expectNoSeriousA11yViolations(page)

      await page.getByRole('button', { name: s.next, exact: true }).click()
      await expect(page.getByRole('heading', { name: s.soundTitle })).toBeVisible()
      await expectNoSeriousA11yViolations(page)

      await page.getByRole('button', { name: s.notSure }).click()
      await expect(page.getByRole('heading', { name: s.result })).toBeVisible()
      await expectNoSeriousA11yViolations(page)
    })
  })
}
