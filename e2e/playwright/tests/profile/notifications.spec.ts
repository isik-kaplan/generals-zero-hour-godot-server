import { expect, test } from '@playwright/test'

import { login, signUpAndVerify } from '../helpers'

const PASSWORD = 'correct-horse-battery-staple'

test('a changed password reaches the inbox, says who changed it, and stays read once read', async ({ page }) => {
  const username = `inbox-${Date.now().toString(36)}`
  await signUpAndVerify(page, username, `${username}@example.test`, PASSWORD)
  await login(page, username, PASSWORD)
  await expect(page.getByText(`Signed in as ${username}.`)).toBeVisible()

  await page.goto('/profile/password')
  await page.getByLabel('Current password').fill(PASSWORD)
  await page.getByLabel('New password', { exact: true }).fill('new-correct-horse-battery')
  await page.getByLabel('New password again').fill('new-correct-horse-battery')
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByText('Password changed.')).toBeVisible()

  // The trigger wrote the notice with the change; nothing in the app asked for it. With beat it reaches
  // the inbox on the next fan-out tick, and the page reads the inbox once.
  const notice = page.getByRole('listitem').filter({ hasText: 'Your password was changed.' })
  await expect(async () => {
    await page.goto('/profile/notifications')
    await expect(notice).toContainText('By you', { timeout: 1_000 })
  }).toPass({ timeout: 30_000 })
  await notice.getByRole('button', { name: 'Mark read' }).click()
  await expect(notice.getByRole('button', { name: 'Mark read' })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('button', { name: 'Mark read' })).toHaveCount(0)

  // Read, so it is not among the unread; and the address keeps the filter.
  await expect(notice).toBeVisible()
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: /^Unread/ }).click()
  await expect(page).toHaveURL(/unread=true/)
  await expect(notice).toHaveCount(0)
  await expect(page.getByText('Nothing here.')).toBeVisible()

  // From any page, the bell opens the latest few, and leads on to all of them.
  await page.goto('/profile/details')
  await page.getByRole('button', { name: /^Notifications/ }).click()
  const latest = page.getByRole('dialog', { name: 'Notifications' })
  await expect(latest.getByText('Your password was changed.')).toBeVisible()
  await latest.getByRole('link', { name: 'See all' }).click()
  await expect(page).toHaveURL(/\/profile\/notifications$/)
  await expect(notice).toBeVisible()
})
