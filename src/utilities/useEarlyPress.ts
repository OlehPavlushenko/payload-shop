// Runs `run` once if the button marked data-early="<name>" was pressed before this component was ready (the press is
// remembered by the <head> script, utilities/earlyPress). Client hook.
'use client'

import { useEffect, useRef } from 'react'

import { takeEarlyPress } from './earlyPress'

export function useEarlyPress(name: string, run: () => void) {
  const latest = useRef(run)
  useEffect(() => {
    latest.current = run
  })
  useEffect(() => {
    if (takeEarlyPress(name)) latest.current()
  }, [name])
}
