// Icon renderer for home blocks (trust bar, category tiles, features): maps the Loyalty theme's icon names
// (see ./iconOptions) to lucide-react icons.
import {
  Check,
  Gift,
  Heart,
  Leaf,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Truck,
  type LucideIcon,
} from 'lucide-react'
import React from 'react'

const icons: Record<string, LucideIcon> = {
  truck: Truck,
  gift: Gift,
  shield: ShieldCheck,
  chat: MessageSquare,
  heart: Heart,
  leaf: Leaf,
  star: Star,
  check: Check,
  return: RotateCcw,
  bag: ShoppingBag,
  tag: Tag,
}

export function BlockIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = (name && icons[name]) || Check
  return <Icon aria-hidden className={className} strokeWidth={1.75} />
}
