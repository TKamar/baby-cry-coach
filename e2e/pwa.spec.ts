import { expect, test } from './fixtures'

test('the app is installable: manifest and an active service worker', async ({ page, request }) => {
  await page.goto('/')

  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const manifest = await (await request.get(new URL(href!, page.url()).toString())).json()
  expect(manifest).toMatchObject({ name: 'Listening Coach', display: 'standalone', start_url: './' })
  expect(manifest.icons.length).toBeGreaterThan(0)

  const active = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    return registration.active !== null
  })
  expect(active).toBe(true)
})
