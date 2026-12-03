// A form row (label + field + error) stacked with a small gap, for the form builder fields (blocks/Form). Uses utilities/cn.
import { cn } from '@/utilities/cn'

type Props = {
  className?: string
  children?: React.ReactNode
}

export const FormItem: React.FC<Props> = ({ className, children }) => {
  return <div className={cn('flex flex-col gap-2', className)}>{children}</div>
}
