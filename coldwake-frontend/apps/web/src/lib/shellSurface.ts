/** The app's pages in the dashboard shell - the profile and what hangs off it - which wear the admin's look. */
export const SHELL_ROOTS = ['/profile', '/applications', '/webhooks'] as const

/** Whether a path is one of the shell's roots or under one: /profilex is not. */
export function inTheShell(pathname: string): boolean {
  return SHELL_ROOTS.some((root) => pathname === root || pathname.startsWith(`${root}/`))
}

/** Whether a path is about the matches, which anybody may read. */
export function isAboutMatches(pathname: string): boolean {
  return /^\/(leaderboard|maps|matches|players|statistics)(\/|$)/.test(pathname)
}

/** Whether a path is one of the site's public pages, which stand in a shell of their own. */
export function onTheSite(pathname: string): boolean {
  return pathname === '/' || isAboutMatches(pathname)
}

/** Whether a path wears the admin's look: both shells, and the legal pages, which are read outside them. */
export function wearsTheShellsLook(pathname: string): boolean {
  return inTheShell(pathname) || onTheSite(pathname) || pathname.startsWith('/docs/')
}
