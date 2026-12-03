// A path plus its query string («/shop?sale=1»; no «?» when there are no params).
import type { ReadonlyURLSearchParams } from 'next/navigation'

export const createUrl = (pathname: string, params: ReadonlyURLSearchParams | URLSearchParams) => {
  const paramsString = params.toString()
  const queryString = `${paramsString.length ? '?' : ''}${paramsString}`

  return `${pathname}${queryString}`
}
