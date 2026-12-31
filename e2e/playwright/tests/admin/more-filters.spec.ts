import { expect, test } from '@playwright/test'

import { ADMIN, signInToAdmin } from '../helpers'

test('the list of people folds its later filters away, and says which of them are on', async ({ browser }) => {
  const page = await signInToAdmin(browser)
  await page.goto(`${ADMIN}/people?is_staff=true`)
  const secondFactor = page.getByRole('button', { name: /^Two-factor:/ })
  await expect(secondFactor).toBeHidden()

  await page.getByRole('button', { name: 'More filters' }).click()
  await page.getByLabel('Joined from').fill('2020-01-02')
  await expect(page).toHaveURL(/joined_from=2020-01-02/)
  await secondFactor.click()
  await page.getByRole('option', { name: 'Off', exact: true }).click()
  await expect(page).toHaveURL(/second_factor=false/)
  await page.getByRole('button', { name: 'Fewer filters' }).click()

  // Those that narrow the list stay in sight; the others are folded away again.
  await expect(page.getByLabel('Joined from')).toHaveValue('2020-01-02')
  await expect(page.getByLabel('Joined until')).toBeHidden()
  await page.getByRole('button', { name: 'Remove Two-factor' }).click()
  await expect(page).toHaveURL(`${ADMIN}/people?is_staff=true&joined_from=2020-01-02`)
  await expect(secondFactor).toBeHidden()
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(page).toHaveURL(/\/people\??$/)
  await page.context().close()
})
