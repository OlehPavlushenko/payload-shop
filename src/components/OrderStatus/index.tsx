// Order status badge: shows the ecommerce plugin's order status with a Ukrainian label.
import { OrderStatus as StatusOptions } from '@/payload-types'
import { cn } from '@/utilities/cn'

type Props = {
  status: StatusOptions
  className?: string
}

const labels: Record<NonNullable<StatusOptions>, string> = {
  processing: 'В обробці',
  completed: 'Виконано',
  cancelled: 'Скасовано',
  refunded: 'Повернено',
}

export const OrderStatus: React.FC<Props> = ({ status, className }) => {
  return (
    <div
      className={cn(
        'text-xs tracking-wide uppercase py-0 px-2 rounded w-fit',
        className,
        {
          'bg-primary/10': status === 'processing',
          'bg-success': status === 'completed',
        },
      )}
    >
      {status ? labels[status] : ''}
    </div>
  )
}
