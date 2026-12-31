import type { Api } from '@coldwake-server/api'
import type { AuthApi } from '@coldwake-server/auth-api'

export {}

declare global {
  interface Window {
    coldwake: { api: Api; auth: AuthApi; debug: (flag: boolean) => void }
  }
}
