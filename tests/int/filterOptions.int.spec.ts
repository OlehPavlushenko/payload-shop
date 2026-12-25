// The catalogue's variant filter (?opt=type:value, lib/productFilters readFilters): the names may be in any alphabet —
// a type made in the admin or by an import is «колір-коробки:рожева» — and anything else is dropped. Vitest.
import { describe, expect, it } from 'vitest'

import { readFilters } from '@/lib/productFilters'

describe('readFilters opt', () => {
  it('takes Latin and Ukrainian names, drops the rest', () => {
    const opt = ['kolir:chornyi', 'колір-коробки:темно-оливкова', 'no-colon', "a:b' or 1=1", 'x:']
    expect(readFilters({ opt }).opt).toEqual(opt.slice(0, 2))
  })
})
