import { expect, test } from './fixtures'

// The same headers Cloudflare Pages serves from public/_headers; `vite preview` serves them too,
// so every e2e test runs under the production Content Security Policy.
test('the app is served with strict security headers', async ({ page }) => {
  const response = await page.goto('/')
  const headers = response!.headers()

  const csp = headers['content-security-policy'] ?? ''
  for (const directive of [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ]) {
    expect(csp, directive).toContain(directive)
  }
  expect(csp).not.toContain('unsafe-inline')
  expect(csp).not.toContain('unsafe-eval')

  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
  expect(headers['permissions-policy']).toContain('camera=()')
  expect(headers['permissions-policy']).toContain('microphone=()')
  expect(headers['cross-origin-opener-policy']).toBe('same-origin')
})
