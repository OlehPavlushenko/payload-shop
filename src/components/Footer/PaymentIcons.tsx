// Payment method marks for the footer (Visa, Mastercard, Google Pay, Apple Pay) as small inline SVGs in
// 38×24 cards, like the theme's payment icons. Decorative: the list has an aria-label.
import React from 'react'

const card = 'h-6 w-[38px] rounded-[4px] border bg-white'

export function PaymentIcons() {
  return (
    <ul aria-label="Способи оплати: Visa, Mastercard, Google Pay, Apple Pay" className="flex gap-1.5">
      <li>
        <svg aria-hidden className={card} viewBox="0 0 38 24">
          <text fill="#1a1f71" fontFamily="Arial, sans-serif" fontSize="9.5" fontStyle="italic" fontWeight="700" x="8.5" y="15.5">
            VISA
          </text>
        </svg>
      </li>
      <li>
        <svg aria-hidden className={card} viewBox="0 0 38 24">
          <circle cx="15" cy="12" fill="#eb001b" r="6.5" />
          <circle cx="23" cy="12" fill="#f79e1b" r="6.5" />
          <path d="M19 6.9a6.5 6.5 0 0 1 0 10.2 6.5 6.5 0 0 1 0-10.2z" fill="#ff5f00" />
        </svg>
      </li>
      <li>
        <svg aria-hidden className={card} viewBox="0 0 38 24">
          <text fontFamily="Arial, sans-serif" fontSize="8.5" fontWeight="700" x="6" y="15">
            <tspan fill="#4285f4">G</tspan>
            <tspan fill="#5f6368"> Pay</tspan>
          </text>
        </svg>
      </li>
      <li>
        <svg aria-hidden className="h-6 w-[38px] rounded-[4px] bg-black" viewBox="0 0 38 24">
          <text fill="#fff" fontFamily="Arial, sans-serif" fontSize="7.5" fontWeight="700" x="5" y="15">
            Apple Pay
          </text>
        </svg>
      </li>
    </ul>
  )
}
