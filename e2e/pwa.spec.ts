import { expect, strings, test } from './fixtures'

test('the app is installable: a manifest with name, display mode and icons', async ({ page, request }) => {
  await page.goto('/')

  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const manifest = await (await request.get(new URL(href!, page.url()).toString())).json()
  expect(manifest).toMatchObject({ name: 'Listening Coach', display: 'standalone', start_url: './' })
  expect(manifest.icons.length).toBeGreaterThan(0)
})

test('after the first visit the app opens with no network', async ({ page, context, lang }) => {
  const welcome = page.getByRole('heading', { name: strings(lang).onboarding.welcomeTitle })
  await page.goto('/')
  await expect(welcome).toBeVisible()

  // `ready` resolves once the service worker has installed (precached the app) and activated.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.reload()
  await expect(welcome).toBeVisible()
})
