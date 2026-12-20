import {
  LANGS,
  expect,
  expectNoSeriousA11yViolations,
  identifyNotSure,
  needAction,
  skipOnboarding,
  strings,
  test,
} from './fixtures'

for (const lang of LANGS) {
  test.describe(`follow-up (${lang})`, () => {
    test.use({ lang })

    test('asks "did it help?" ten minutes after a result and records the answer', async ({ page }) => {
      const s = strings(lang)
      await page.clock.install()
      await skipOnboarding(page, lang)
      await identifyNotSure(page, lang, ['yawning'])

      // Not yet: the card waits for the follow-up time.
      await page.getByRole('link', { name: s.nav.home }).click()
      await expect(page.getByText(s.home.crying)).toBeVisible()
      await expect(page.getByRole('heading', { name: s.followUp.title })).toHaveCount(0)

      // Home refreshes its clock every 30 s. Jump past the follow-up time, then run one
      // full refresh period so the timer fires even if it was set up just after the jump.
      await page.clock.fastForward('11:00')
      await page.clock.runFor('00:31')
      await expect(page.getByRole('heading', { name: s.followUp.title })).toBeVisible()
      await expectNoSeriousA11yViolations(page)

      await page.getByRole('button', { name: needAction('tired', lang) }).click()
      await expect(page.getByText(s.followUp.thanks)).toBeVisible()

      await page.reload()
      await expect(page.getByText(s.home.crying)).toBeVisible()
      await expect(page.getByRole('heading', { name: s.followUp.title })).toHaveCount(0)
    })
  })
}
