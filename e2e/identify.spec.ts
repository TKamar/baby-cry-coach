import {
  LANGS,
  expect,
  expectNoSeriousA11yViolations,
  fill,
  firstRedFlag,
  identifyNotSure,
  skipOnboarding,
  strings,
  test,
} from './fixtures'

for (const lang of LANGS) {
  test.describe(`identify (${lang})`, () => {
    test.use({ lang })

    test('none of these → yawning → not sure shows a result with the follow-up note', async ({ page }) => {
      const s = strings(lang)
      await skipOnboarding(page, lang)
      await identifyNotSure(page, lang, ['yawning'])

      await expect(page.getByText(s.identify.primary, { exact: true })).toBeVisible()
      await expect(page.getByText(fill(s.followUp.scheduled, { minutes: 10 }))).toBeVisible()
    })

    test('a red flag shows the emergency screen with a call link', async ({ page }) => {
      const s = strings(lang)
      await skipOnboarding(page, lang)
      await page.getByRole('link', { name: s.nav.identify }).click()
      await page.getByLabel(firstRedFlag(lang)).check()
      await page.getByRole('button', { name: s.identify.next, exact: true }).click()

      await expect(page.getByRole('heading', { name: s.emergency.title })).toBeVisible()
      await expect(page.getByRole('link', { name: fill(s.emergency.call, { number: '101' }) })).toHaveAttribute(
        'href',
        'tel:101',
      )
      await expectNoSeriousA11yViolations(page)
    })
  })
}
