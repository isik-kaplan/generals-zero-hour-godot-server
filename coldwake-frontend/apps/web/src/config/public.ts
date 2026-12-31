import { boolean, caster, commaSeparatedList, publicConfig, string } from '@isikk/core/next/config'

export const NAME_REQUIREMENTS = [
  'username_with_optional_full',
  'full_only',
  'full_and_username',
  'full_with_optional_username',
  'username_only',
] as const

export type NameRequirement = (typeof NAME_REQUIREMENTS)[number]

// Throws on anything else, so a mistyped value fails the request that reads it, not a later form.
const nameRequirement = caster((value: string): NameRequirement => {
  if (!(NAME_REQUIREMENTS as readonly string[]).includes(value)) {
    throw new Error(
      `ACCOUNTS__NAME_REQUIREMENT is ${JSON.stringify(value)}; it is one of ${NAME_REQUIREMENTS.join(', ')}`
    )
  }
  return value as NameRequirement
})

export const ANALYTICS_TOOLS = ['none', 'plausible', 'umami', 'google'] as const

export type AnalyticsTool = (typeof ANALYTICS_TOOLS)[number]

const analyticsTool = caster((value: string): AnalyticsTool => {
  if (!(ANALYTICS_TOOLS as readonly string[]).includes(value)) {
    throw new Error(`ANALYTICS__TOOL is ${JSON.stringify(value)}; it is one of ${ANALYTICS_TOOLS.join(', ')}`)
  }
  return value as AnalyticsTool
})

// Without a scheme it would read as a path on this site, and nothing would say why no visit is counted.
const analyticsHost = caster((value: string): string => {
  if (value && !/^https?:\/\/[^/]/.test(value)) {
    throw new Error(`ANALYTICS__HOST is ${JSON.stringify(value)}; it is an address such as https://stats.example.com`)
  }
  return value
})

// Resolved per-request, not baked at build time - one image serves every environment.
export const { CONFIG, PublicConfigScript } = publicConfig(
  {
    DOMAIN: string(),
    // Who counts page views, for which site, and where a self-hosted Plausible or Umami is. No SITE counts nothing.
    ANALYTICS: {
      TOOL: analyticsTool({ missingDefault: 'none' }),
      SITE: string({ missingDefault: '' }),
      HOST: analyticsHost({ missingDefault: '' }),
    },
    ACCOUNTS: {
      NAME_REQUIREMENT: nameRequirement({ missingDefault: 'username_only' }),
    },
    // The backend's LEGAL_DOCUMENTS__ENABLED: off, as if none were chosen. Off too where none were.
    LEGAL_DOCUMENTS: { ENABLED: boolean({ missingDefault: false }) },
    // The backend's MFA__ENABLED: off, nobody is asked for a second factor or shown a way to set one up.
    MFA: { ENABLED: boolean({ missingDefault: true }) },
    // The backend's ATTACHMENTS__ENABLED: off, the admin's Attachments and Libraries and every way to them are gone.
    ATTACHMENTS: { ENABLED: boolean({ missingDefault: false }) },
    SOCIAL_LOGIN: {
      // The backend's SOCIAL_LOGIN__ENABLED: off, no provider is offered, as if PROVIDERS were empty.
      ENABLED: boolean({ missingDefault: false }),
      PROVIDERS: commaSeparatedList({ missingDefault: [] }),
      ICONS: commaSeparatedList({ missingDefault: [] }),
      // Of PROVIDERS, those whose button shows only on the admin's sign-in page. The backend never reads it.
      ADMIN_ONLY: commaSeparatedList({ missingDefault: [] }),
      // Nobody signs in here with a password; a superuser still does, in the admin.
      ONLY: boolean({ missingDefault: false }),
    },
  },
  { prefix: 'COLDWAKE', globalKey: '__COLDWAKE_CONFIG__' }
)
