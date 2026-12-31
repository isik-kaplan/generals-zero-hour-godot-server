import { expect, test } from '@playwright/test'

import { act, login, signUpAndVerify } from '../helpers'

const PASSWORD = 'correct-horse-battery-staple'

test('a setting that guards the account asks who it is first, and is kept beyond a reload', async ({ page }) => {
  const username = `settings-${Date.now().toString(36)}`
  await signUpAndVerify(page, username, `${username}@example.test`, PASSWORD)
  await login(page, username, PASSWORD)
  await expect(page.getByText(`Signed in as ${username}.`)).toBeVisible()

  await page.goto('/profile/settings')
  const twoFactor = page.getByLabel('Require two-factor sign-in')
  await act(
    page,
    PASSWORD,
    async () => {
      if (!(await twoFactor.isChecked())) await twoFactor.click()
    },
    // The page may leave for the setup before anybody could read that it was saved.
    page.getByText('Saved.').or(page.getByText('Two-factor authentication is required for your account.'))
  )
  // Required now, and they have no factor yet: everything but setting one up sends them there.
  // The page is on its way there itself, which a reload at that moment would break off.
  await expect(page).toHaveURL(/\/profile\/two-factor/)
  await page.goto('/profile/settings')
  await expect(page).toHaveURL(/\/profile\/two-factor/)
})
