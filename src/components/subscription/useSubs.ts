// useSubs(): the buyer's subscription choices in this browser (lib/subscriptions: which cart lines are a subscription
// and how often), kept in step with every change on the page (SUB_EVENT) and in other tabs (storage). Client hook.
'use client'

import { useSyncExternalStore } from 'react'

import { readSubs, SUB_EVENT, SUB_KEY, type SubPick } from '@/lib/subscriptions'

const NONE: SubPick[] = []
let cache: { raw: string | null; list: SubPick[] } = { raw: null, list: NONE }

function snapshot(): SubPick[] {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(SUB_KEY)
  } catch {}
  if (raw !== cache.raw) cache = { raw, list: raw ? readSubs() : NONE }
  return cache.list
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => e.key === SUB_KEY && onChange()
  window.addEventListener(SUB_EVENT, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(SUB_EVENT, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

export const useSubs = () => useSyncExternalStore(subscribe, snapshot, () => NONE)
