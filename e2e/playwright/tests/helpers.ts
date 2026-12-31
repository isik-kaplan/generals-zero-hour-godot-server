import type { Browser, Locator, Page } from '@playwright/test'
import { expect } from '@playwright/test'

import { extractLinkFromEmail } from './mailpit'

/** The same variable the app's containers get, so social specs run exactly when there is a button. */
export const OIDC_CONFIGURED = (process.env.COLDWAKE__SOCIAL_LOGIN__PROVIDERS ?? '')
  .split(',')
  .some((provider) => provider.trim() === 'openid_connect:authentik')

// The login field's label: it names a phone number where one signs in.
export const LOGIN_LABEL = 'Username or email'

/** The signup form, through to the page saying the confirmation mail went out. */
export async function submitSignup(page: Page, username: string, email: string, password: string) {
  await page.goto('/auth/signup')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL('/auth/signup-email-sent')
}

/** The form a social signup may stop at, through to wherever allauth sends it once the form is done. */
export async function finishSocialSignup(page: Page, username: string, password: string) {
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Finish signing up' }).click()
}

/** Where a social signup that still owes its address's mail ends up. */
export const AWAITING_MAIL = '/auth/login'

/** Through the real UI rather than seeded, so a broken signup fails every spec that needs a user. */
export async function signUpAndVerify(page: Page, username: string, email: string, password: string) {
  await submitSignup(page, username, email, password)

  const verifyLink = await extractLinkFromEmail(email, '/auth/verify-email/')
  await page.goto(verifyLink)
  await page.getByRole('button', { name: 'Confirm email address' }).click()
  await expect(page).toHaveURL('/auth/login')
}

export async function login(page: Page, login: string, password: string) {
  await page.goto('/auth/login')
  await page.getByLabel(LOGIN_LABEL).fill(login)
  // exact: a substring match also catches the "Show password" toggle.
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
}

export async function proveWithPassword(page: Page, password: string) {
  await expect(page).toHaveURL(/\/auth\/prove\?/)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Confirm', exact: true }).click()
  await expect(page).not.toHaveURL(/\/auth\/prove/)
}

export async function signInAtAuthentik(page: Page, username: string) {
  await expect(page).toHaveURL(/authentik\./)
  await page.getByLabel(/email or username/i).fill(username)
  await page.getByRole('button', { name: /log in/i }).click()
  await page.getByLabel('Password', { exact: true }).fill('correct-horse-battery-staple')
  await page.getByRole('button', { name: /log in|continue/i }).click()
}

export const SUPERUSER = process.env.COLDWAKE__SETUP__SUPERUSER__USERNAME ?? ''
export const SUPERUSER_PASSWORD = process.env.COLDWAKE__SETUP__SUPERUSER__PASSWORD ?? ''

/** admin.<domain>, which the app serves too. */
export const ADMIN = 'http://admin.coldwake.personal.isik-kaplan.com'

/** A browser of its own, signed in to the admin as the superuser `setup` made. */
export async function signInToAdmin(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage()
  await page.goto(`${ADMIN}/`)
  await expect(page).toHaveURL(`${ADMIN}/auth/login?next=%2F`)
  await page.getByLabel(LOGIN_LABEL).fill(SUPERUSER)
  await page.getByLabel('Password', { exact: true }).fill(SUPERUSER_PASSWORD)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page).toHaveURL(`${ADMIN}/people`)
  return page
}

/** Presses `button`, which asks first, and says yes. */
export async function confirming(page: Page, button: Locator, yes: string) {
  await button.click()
  await page.getByRole('dialog').getByRole('button', { name: yes, exact: true }).click()
}

/** Proves only if the gate asks: a proof from moments ago may still be unspent. Back from proving, the act
 *  finishes by itself: nothing is pressed again here. */
export async function act(page: Page, password: string, perform: () => Promise<void>, done: Locator) {
  await perform()
  await expect
    .poll(async () => page.url().includes('/auth/prove') || (await done.isVisible()))
    .toBe(true)
  if (page.url().includes('/auth/prove')) await proveWithPassword(page, password)
  await expect(done).toBeVisible()
}

export async function asTheSuperuser(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage()
  await login(page, SUPERUSER, SUPERUSER_PASSWORD)
  await expect(page.getByText(`Signed in as ${SUPERUSER}.`)).toBeVisible()
  return page
}
