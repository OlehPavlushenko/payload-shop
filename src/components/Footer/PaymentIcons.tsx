// Payment method marks for the footer (Visa, Mastercard, Google Pay, Apple Pay) as small inline SVGs in
// 38×24 cards, like the theme's payment icons (the texts have a fixed textLength: font widths differ by OS). Decorative: the list has an aria-label.
import React from 'react'

const card = 'h-6 w-9.5 rounded-[4px] border bg-white'

export function PaymentIcons() {
  return (
    <ul
      aria-label="Способи оплати: Visa, Mastercard, Google Pay, Apple Pay"
      className="flex gap-1.5"
    >
      <li>
        <svg aria-hidden className={card} viewBox="0 0 38 24">
          <text
            fill="#1a1f71"
            fontFamily="Arial, sans-serif"
            fontSize="9.5"
            fontStyle="italic"
            fontWeight="700"
            x="8.5"
            y="15.5"
          >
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
          <text
            fontFamily="Arial, sans-serif"
            fontSize="8.5"
            fontWeight="700"
            lengthAdjust="spacingAndGlyphs"
            textLength="25"
            x="6.5"
            y="15"
          >
            <tspan fill="#4285f4">G</tspan>
            <tspan fill="#5f6368"> Pay</tspan>
          </text>
        </svg>
      </li>
      <li>
        <svg aria-hidden className="pay-dark h-6 w-9.5 rounded-[4px] bg-black" viewBox="0 0 38 24">
          {/* The Apple mark drawn (no font has it on Windows) + «Pay» held to a fixed length, so it never runs out */}
          <g fill="#fff" transform="translate(3.4 0)">
            <path d="M8.4 9.6c.4-.5.7-1.1.6-1.8-.6 0-1.3.4-1.7.9-.4.4-.7 1.1-.6 1.7.7 0 1.3-.3 1.7-.8z" />
            <path d="M9 10.2c-.9 0-1.7.6-2.2.6-.5 0-1.2-.6-2-.6C3.7 10.2 2.6 11.1 2.6 13c0 2 1.4 4.6 2.5 4.6.6 0 .9-.4 1.7-.4.8 0 1 .4 1.7.4 1.1 0 2.1-2.2 2.4-3-1.4-.6-1.6-2.8-.2-3.6-.5-.6-1.1-.8-1.7-.8z" />
            <text
              fontFamily="Arial, sans-serif"
              fontSize="9"
              fontWeight="700"
              lengthAdjust="spacingAndGlyphs"
              textLength="17"
              x="12.6"
              y="16.4"
            >
              Pay
            </text>
          </g>
        </svg>
      </li>
    </ul>
  )
}
