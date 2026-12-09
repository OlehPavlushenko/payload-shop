// The product page's address parameters (?variant=…, ?option=…) for its client parts (useProductSelection, Gallery)
// without making the cached page dynamic: useSearchParams() in a cached (ISR) page needs a Suspense boundary, else
// the build bails out. The parameters are a small external store (useSyncExternalStore): the browser reads
// location.search at once (a client navigation renders the right variant from the first frame), the cached HTML is
// rendered with none, and right after hydration React re-renders with the real ones. Until then the page is hidden
// with its place kept when the address names a variant (./variantFlag in the (app) layout's head sets
// html[data-pv], this component clears it — after the parts that hold it, the gallery, have moved to the chosen
// photo: holdProductReveal), so the buyer never sees the default variant flip to the chosen one.
// selectProductParams(href) = an option click: history.replaceState (no server round trip; Next keeps its
// useSearchParams in step) and the store updates in the same frame. A tiny reader in <Suspense> follows Next's own
// navigations. Outside a <ProductParams> the hooks see no parameters. Uses next/navigation and React.
'use client'

import { useSearchParams } from 'next/navigation'
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

const EMPTY = new URLSearchParams()
const ParamsContext = createContext<URLSearchParams>(EMPTY)

/** ?variant / ?option of the product page (empty in the cached HTML and outside <ProductParams>). */
export function useProductParams(): URLSearchParams {
  return useContext(ParamsContext)
}

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}
const clientSearch = () => window.location.search.replace(/^\?/, '')
const serverSearch = () => ''

// The block is shown once the parameters on screen match the address and no part still holds it.
let holds = 0
let synced = false
const reveal = () => {
  if (synced && holds === 0) document.documentElement.removeAttribute('data-pv')
}

/** A part that must settle before the block is shown (the gallery's slide): returns its release. */
export function holdProductReveal(): () => void {
  holds++
  let done = false
  return () => {
    if (done) return
    done = true
    holds--
    reveal()
  }
}

/** Do these parameters (from useProductParams) already match the address? */
export const paramsMatchAddress = (params: URLSearchParams) =>
  params.toString() === new URLSearchParams(window.location.search).toString()

/** An option click: change the address without a server request and show the new choice at once. */
export function selectProductParams(href: string) {
  window.history.replaceState(window.history.state, '', href)
  notify()
}

function Reader() {
  const key = useSearchParams().toString()
  useEffect(notify, [key])
  return null
}

export function ProductParams({ children }: { children: ReactNode }) {
  const search = useSyncExternalStore(subscribe, clientSearch, serverSearch)
  const params = useMemo(() => (search ? new URLSearchParams(search) : EMPTY), [search])

  // The real parameters are on screen: show the product block (hidden by ./variantFlag) unless a part still holds it.
  useEffect(() => {
    synced = search === clientSearch()
    reveal()
    return () => {
      synced = false
    }
  }, [search])

  return (
    <ParamsContext.Provider value={params}>
      <Suspense fallback={null}>
        <Reader />
      </Suspense>
      {children}
    </ParamsContext.Provider>
  )
}
