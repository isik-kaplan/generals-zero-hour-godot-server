import { describe, expect, it, vi } from 'vitest'

// PublicConfigScript, unused here, awaits next/server's connection().
vi.mock('next/server', () => ({ connection: vi.fn() }))

describe('CONFIG (public)', () => {
  it('reads DOMAIN from its own env var', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.resetModules()

    const { CONFIG, PublicConfigScript } = await import('@/config/public')

    expect(CONFIG.DOMAIN).toBe('example.test')
    expect(typeof PublicConfigScript).toBe('function')

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('names no social provider when none is set', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.resetModules()

    const { CONFIG } = await import('@/config/public')

    expect(CONFIG.SOCIAL_LOGIN.PROVIDERS).toEqual([])

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it.each([
    ['true', true],
    ['false', false],
    [undefined, false],
  ])('reads SOCIAL_LOGIN__ONLY=%s, defaulting to the answer given at generation', async (value, only) => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.stubEnv('COLDWAKE__SOCIAL_LOGIN__ONLY', value)
    vi.resetModules()

    const { CONFIG } = await import('@/config/public')

    expect(CONFIG.SOCIAL_LOGIN.ONLY).toBe(only)

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('counts nothing until told what for, with the tool picked at generation', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.resetModules()

    const { CONFIG } = await import('@/config/public')

    expect(CONFIG.ANALYTICS).toEqual({ TOOL: 'none', SITE: '', HOST: '' })

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it.each([
    ['none', ''],
    ['plausible', 'http://stats.example.test'],
    ['umami', 'https://stats.example.test/umami'],
    ['google', ''],
  ])('reads the analytics tool %s, its site and its host', async (tool, host) => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.stubEnv('COLDWAKE__ANALYTICS__TOOL', tool)
    vi.stubEnv('COLDWAKE__ANALYTICS__SITE', 'site-1')
    vi.stubEnv('COLDWAKE__ANALYTICS__HOST', host)
    vi.resetModules()

    const { CONFIG } = await import('@/config/public')

    expect(CONFIG.ANALYTICS).toEqual({ TOOL: tool, SITE: 'site-1', HOST: host })

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it.each([
    ['TOOL', 'matomo', 'ANALYTICS__TOOL is "matomo"; it is one of none, plausible, umami, google'],
    [
      'HOST',
      'stats.example.test',
      'ANALYTICS__HOST is "stats.example.test"; it is an address such as https://stats.example.com',
    ],
    ['HOST', 'https://', 'ANALYTICS__HOST is "https://"; it is an address such as https://stats.example.com'],
    [
      'HOST',
      'see https://stats.example.test',
      'ANALYTICS__HOST is "see https://stats.example.test"; it is an address such as https://stats.example.com',
    ],
  ])('refuses an analytics %s that is not one: %s', async (name, value, message) => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.stubEnv(`COLDWAKE__ANALYTICS__${name}`, value)
    vi.resetModules()

    const { CONFIG } = await import('@/config/public')

    expect(() => CONFIG.ANALYTICS).toThrow(message)

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it.each([
    ['full_only', 'full_only'],
    [undefined, 'username_only'],
  ])(
    'reads ACCOUNTS__NAME_REQUIREMENT=%s, defaulting to the answer given at generation',
    async (value, requirement) => {
      vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
      vi.stubEnv('COLDWAKE__ACCOUNTS__NAME_REQUIREMENT', value)
      vi.resetModules()

      const { CONFIG } = await import('@/config/public')

      expect(CONFIG.ACCOUNTS.NAME_REQUIREMENT).toBe(requirement)

      vi.unstubAllEnvs()
      vi.resetModules()
    }
  )

  it('refuses a name requirement that is not one, naming the five', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.stubEnv('COLDWAKE__ACCOUNTS__NAME_REQUIREMENT', 'nickname')
    vi.resetModules()

    const { CONFIG } = await import('@/config/public')

    expect(() => CONFIG.ACCOUNTS.NAME_REQUIREMENT).toThrow(
      'ACCOUNTS__NAME_REQUIREMENT is "nickname"; it is one of username_with_optional_full, full_only, ' +
        'full_and_username, full_with_optional_username, username_only'
    )

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('starts legal documents off, as the project was made, and reads them switched from their own variable', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.LEGAL_DOCUMENTS.ENABLED).toBe(false)

    vi.stubEnv('COLDWAKE__LEGAL_DOCUMENTS__ENABLED', 'true')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.LEGAL_DOCUMENTS.ENABLED).toBe(true)

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('starts attachments off, as the project was made, and reads them switched from their own variable', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.ATTACHMENTS.ENABLED).toBe(false)

    vi.stubEnv('COLDWAKE__ATTACHMENTS__ENABLED', 'true')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.ATTACHMENTS.ENABLED).toBe(true)

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('starts social login off, as the project was made, and reads it switched from its own variable', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.SOCIAL_LOGIN.ENABLED).toBe(false)

    vi.stubEnv('COLDWAKE__SOCIAL_LOGIN__ENABLED', 'true')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.SOCIAL_LOGIN.ENABLED).toBe(true)

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('starts MFA on and reads it switched off from its own variable', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.MFA.ENABLED).toBe(true)

    vi.stubEnv('COLDWAKE__MFA__ENABLED', 'false')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.MFA.ENABLED).toBe(false)

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('reads the social login providers, icons and admin-only ones as lists, empty when unset', async () => {
    vi.stubEnv('COLDWAKE__DOMAIN', 'example.test')
    vi.stubEnv('COLDWAKE__SOCIAL_LOGIN__PROVIDERS', 'github,openid_connect:corp')
    vi.resetModules()

    const { CONFIG } = await import('@/config/public')

    expect(CONFIG.SOCIAL_LOGIN.PROVIDERS).toEqual(['github', 'openid_connect:corp'])
    expect(CONFIG.SOCIAL_LOGIN.ICONS).toEqual([])
    expect(CONFIG.SOCIAL_LOGIN.ADMIN_ONLY).toEqual([])

    vi.stubEnv('COLDWAKE__SOCIAL_LOGIN__ADMIN_ONLY', 'openid_connect:corp')
    vi.resetModules()
    expect((await import('@/config/public')).CONFIG.SOCIAL_LOGIN.ADMIN_ONLY).toEqual(['openid_connect:corp'])

    vi.unstubAllEnvs()
    vi.resetModules()
  })
})
