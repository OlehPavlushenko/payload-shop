// Icon renderer for home blocks (trust bar, category tiles, features): maps the Loyalty theme's icon names
// (see ./iconOptions) to lucide-react icons.
import {
  Apple,
  Baby,
  Brain,
  Coffee,
  Droplets,
  Dumbbell,
  FlaskConical,
  Flower2,
  HandHeart,
  HeartPulse,
  House,
  Moon,
  Pill,
  Salad,
  Sparkles,
  SprayCan,
  Sprout,
  Sun,
  WashingMachine,
  Wheat,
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
  heartPulse: HeartPulse,
  sparkles: Sparkles,
  home: House,
  sprout: Sprout,
  wheat: Wheat,
  pill: Pill,
  droplet: Droplets,
  flower: Flower2,
  apple: Apple,
  salad: Salad,
  dumbbell: Dumbbell,
  brain: Brain,
  sun: Sun,
  moon: Moon,
  flask: FlaskConical,
  baby: Baby,
  coffee: Coffee,
  handHeart: HandHeart,
  washing: WashingMachine,
  spray: SprayCan,
}

export function BlockIcon({
  name,
  className,
  strokeWidth = 1.75,
  style,
}: {
  name?: string | null
  className?: string
  strokeWidth?: number
  style?: React.CSSProperties
}) {
  const Icon = (name && icons[name]) || Check
  return <Icon aria-hidden className={className} strokeWidth={strokeWidth} style={style} />
}
