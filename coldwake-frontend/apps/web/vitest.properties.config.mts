import { sharedPlugins, sharedResolve } from './vitest.config.mts'
import { defineConfig } from 'vitest/config'

/**
 * The second suite: every test here states a claim over generated input, and the whole set would reach
 * the application on its own if `src/__tests__/` did not exist.
 *
 * The server/browser split is a directory glob rather than the hand-kept list `vitest.server-tests.ts`
 * is: this layout is the suite's own, so where a property lives declares its environment.
 */
export default defineConfig({
  plugins: sharedPlugins,
  resolve: sharedResolve,
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'properties:server', environment: 'node', include: ['properties/server/**/*.property.ts?(x)'] },
      },
      {
        extends: true,
        test: {
          name: 'properties:browser',
          environment: 'jsdom',
          include: ['properties/browser/**/*.property.ts?(x)'],
        },
      },
    ],
    globals: false,
    unstubGlobals: true,
    // Each test is 50 examples rather than one, and a sweep renders every route in each of them.
    testTimeout: 120_000,
    hookTimeout: 45_000,
    setupFiles: ['./properties/setup.ts'],
    env: {
      COLDWAKE__DOMAIN: 'test-project.test',
    },
    // Externalized, @isikk/core's own "next/server" import would bypass vi.mock().
    server: { deps: { inline: ['@isikk/core'] } },
    coverage: {
      provider: 'v8',
      // Named, not defaulted: a run reports only the files it loaded, so a suite that never imports a
      // module would read as 100% of what it did.
      include: ['src/**/*.{ts,tsx}'],
      // Every branch too: a property picks the case it tests and draws only its inputs, so no run misses one.
      thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 },
      // The example suite's own exclusions, and its test code, which isn't this suite's to cover.
      exclude: [
        'src/**/*.d.ts',
        'src/__tests__/**',
        'src/instrumentation*.ts',
        'src/sentry.*.config.ts',
        // Read by the Next compiler at build, never executed; tests stand in for next/font entirely.
        'src/app/fonts.ts',
        // The match pages, their charts and the browser player: the example suite covers every line of them. What they
        // do rests on a canvas, a frame and a cache the tests stand in for, so drawn inputs would test the stand-ins.
        // The route sweep still renders each page for every visitor and every kind of answer.
        'src/app/(site)/{leaderboard,maps,matches,players,statistics}/**',
        'src/components/app-matches/**',
        'src/lib/{chartColor,gameFiles,gamePictures,matchCourse,matchFilters,matches,moments,playerChoices,readableColor,replayJump,useFullScreen,useReplayPlayer,useResting}.ts',
      ],
      reportsDirectory: 'coverage-properties',
      reporter: ['text', 'json-summary'],
    },
  },
})
