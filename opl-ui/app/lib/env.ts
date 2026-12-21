/**
 * The app's build settings (VITE_*). Jest has no import.meta.env, so tests get an empty set
 * and the defaults below take over.
 */
export const env: Partial<ImportMetaEnv> = import.meta.env ?? {}

export const DEMO_MODE = env.VITE_DEMO_MODE === 'true'
