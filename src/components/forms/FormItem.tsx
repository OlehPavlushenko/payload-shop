// A form row (label + field + error) stacked with a small gap (6 px; with the 18 px error line the fields sit ~26 px apart), for the form builder fields (blocks/Form). Uses utilities/cn.
import { cn } from '@/utilities/cn'

type Props = {
  className?: string
  children?: React.ReactNode
}

export const FormItem: React.FC<Props> = ({ className, children }) => {
  return <div className={cn('flex flex-col gap-1.5', className)}>{children}</div>
}
