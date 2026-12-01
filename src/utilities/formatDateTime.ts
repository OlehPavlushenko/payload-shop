// Date formatter for the storefront: date-fns with the Ukrainian locale ("1 грудня 2026").
import { format } from 'date-fns'
import { uk } from 'date-fns/locale'

type Props = {
  date: string
  format?: string
}

export const formatDateTime = ({ date, format: formatFromProps }: Props): string => {
  if (!date) return ''

  const dateFormat = formatFromProps ?? 'dd.MM.yyyy'

  return format(new Date(date), dateFormat, { locale: uk })
}
