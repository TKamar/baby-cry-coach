import { test as base, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import he from '../src/i18n/locales/he.json' with { type: 'json' }
import en from '../src/i18n/locales/en.json' with { type: 'json' }
import needsData from '../src/content/needs.json' with { type: 'json' }
import signsData from '../src/content/signs.json' with { type: 'json' }
import redFlagsData from '../src/content/redFlags.json' with { type: 'json' }

export type Lang = 'he' | 'en'
export const LANGS: Lang[] = ['he', 'en']

type Strings = typeof en
const LOCALES: Record<Lang, Strings> = { he, en }

/** The UI strings for a language, straight from the app's locale files. */
export const strings = (lang: Lang): Strings => LOCALES[lang]

/** Fills i18next-style {{placeholders}}. */
export const fill = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(vars[key]))

export const needAction = (id: string, lang: Lang) => needsData.needs.find((n) => n.id === id)!.firstAction[lang]
export const signLabel = (id: string, lang: Lang) => signsData.signs.find((s) => s.id === id)!.label[lang]
export const firstRedFlag = (lang: Lang) => redFlagsData.redFlags[0].label[lang]

const CSP_TAG = '[csp-violation]'

/**
 * `lang` option: sets the app language before the page loads.
 * Every test also fails if the page reports a Content Security Policy violation.
 */
export const test = base.extend<{ lang: Lang }>({
  lang: ['he', { option: true }],
  page: async ({ page, lang }, use) => {
    const violations: string[] = []
    page.on('console', (msg) => {
      if (msg.text().startsWith(CSP_TAG)) violations.push(msg.text())
    })
    await page.addInitScript(
      ({ l, tag }) => {
        localStorage.setItem('lang', l)
        document.addEventListener('securitypolicyviolation', (e) =>
          console.error(
            `${tag} ${e.effectiveDirective} blocked ${e.blockedURI || '(inline)'} ` +
              `at ${e.sourceFile}:${e.lineNumber}:${e.columnNumber} sample=${e.sample}`,
          ),
        )
      },
      { l: lang, tag: CSP_TAG },
    )
    await use(page)
    expect(violations, 'Content Security Policy violations').toEqual([])
  },
})

export { expect }

/** First run: accept the disclaimer and skip the profile, landing on Home. */
export async function skipOnboarding(page: Page, lang: Lang) {
  const s = strings(lang).onboarding
  await page.goto('/')
  await page.getByRole('button', { name: s.accept }).click()
  await page.getByRole('button', { name: s.skip }).click()
  await expect(page.getByRole('navigation')).toBeVisible()
}

/** Identify flow without red flags: optional signs, then "not sure". Ends on the result screen. */
export async function identifyNotSure(page: Page, lang: Lang, signIds: string[] = []) {
  const s = strings(lang)
  await page.getByRole('link', { name: s.nav.identify }).click()
  await page.getByRole('button', { name: s.identify.noneOfThese }).click()
  for (const id of signIds) await page.getByLabel(signLabel(id, lang)).check()
  await page.getByRole('button', { name: s.identify.next, exact: true }).click()
  await page.getByRole('button', { name: s.identify.notSure }).click()
  await expect(page.getByRole('heading', { name: s.identify.result })).toBeVisible()
}

/** Fails with the rule ids and elements of every serious or critical WCAG 2.1 A/AA violation. */
export async function expectNoSeriousA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const serious = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect(serious).toEqual([])
}
