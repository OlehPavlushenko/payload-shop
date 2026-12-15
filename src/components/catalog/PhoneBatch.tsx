// Smaller batches on phones: the catalogue loads products in batches of «Товарів за раз» (24 by default), but a
// phone shows only the first half of the newest batch; the first «Показати ще» opens the other half at once (no
// request), the next one loads a new batch (components/layout/search/LoadMore). The open state belongs to the page
// number, so a newly loaded batch starts half-shown again. Client component (React context); CSS hides by width
// (max-md), so the server HTML is the same for every device.
'use client'

import React, { createContext, useContext, useState } from 'react'

type Batch = { open: boolean; later: number; reveal: () => void }

const BatchContext = createContext<Batch>({ open: true, later: 0, reveal: () => {} })

export function PhoneBatchProvider({
  page,
  later,
  children,
}: {
  page: number
  /** How many products of the newest batch wait for «Показати ще» on phones. */
  later: number
  children: React.ReactNode
}) {
  const [openPage, setOpenPage] = useState(0)
  const open = later === 0 || openPage === page
  return (
    <BatchContext.Provider value={{ open, later, reveal: () => setOpenPage(page) }}>
      {children}
    </BatchContext.Provider>
  )
}

export const usePhoneBatch = () => useContext(BatchContext)

/** A grid cell that phones hide until «Показати ще» when `later` is set. */
export function BatchItem({ later, children }: { later?: boolean; children: React.ReactNode }) {
  const { open } = usePhoneBatch()
  return <li className={later && !open ? 'max-md:hidden' : undefined}>{children}</li>
}
