import { test, expect } from '@playwright/test'

test('landing page links to accessible login and registration forms', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Temporary changes/ }).first()).toBeVisible()

  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Sign in to PutBack' })).toBeVisible()
  await expect(page.getByLabel('Work email')).toBeVisible()
  await expect(page.getByLabel('Password')).toBeVisible()

  await page.goto('/register')
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await expect(page.getByLabel('Full name')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create engineer account' })).toBeVisible()
})

test('protected dashboard redirects unauthenticated users to login', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Sign in to PutBack' })).toBeVisible()
})

test('landing and authentication screens avoid horizontal overflow at target widths', async ({ page }) => {
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of ['/', '/login', '/register']) {
      await page.goto(route)
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(hasOverflow, `${route} overflows at ${width}px`).toBe(false)
    }
  }
})
