// Shared by the spin wheel's parts (./SpinWheel, ./WheelPanel, ./Launcher): the /next/spin answer type and the
// media checks (reduced motion, the desktop layout from 1024 px). No imports.

/** `email`: the address the code is tied to (a logged-in buyer's account e-mail). */
export type WheelResult = {
  index: number
  code: string
  label: string
  empty: boolean
  already: boolean
  email?: string
  /** a repeat spin by someone not signed in as that e-mail: the code went to the mailbox */ mailed?: boolean
}

/** The visitor asked for less motion (no slides, no spin, no confetti). */
export const still = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** The side panel layout (from 1024 px); below it the bottom sheet. */
export const desktop = () => window.matchMedia('(min-width: 1024px)').matches
