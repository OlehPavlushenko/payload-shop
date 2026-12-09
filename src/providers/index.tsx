// Storefront providers: theme, auth (+ «Обране» kept in the account, Wishlist/WishlistSync), cart/checkout (ecommerce
// plugin, UAH from src/lib/currency), toasts.
import { WishlistSync } from '@/components/Wishlist/WishlistSync'
import { AuthProvider } from '@/providers/Auth'
import { currenciesConfig } from '@/lib/currency'
import { EcommerceProvider } from '@payloadcms/plugin-ecommerce/client/react'
import React from 'react'

import { HeaderThemeProvider } from './HeaderTheme'
import { ThemeProvider } from './Theme'
import { SonnerProvider } from '@/providers/Sonner'

export const Providers: React.FC<{
  children: React.ReactNode
}> = ({ children }) => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <WishlistSync />
        <HeaderThemeProvider>
          <SonnerProvider />
          <EcommerceProvider
            enableVariants={true}
            currenciesConfig={currenciesConfig}
            api={{
              cartsFetchQuery: {
                depth: 2,
                populate: {
                  products: {
                    slug: true,
                    title: true,
                    gallery: true,
                    inventory: true,
                    compareAtPriceInUAH: true,
                    volume: true,
                    // «Підписка» in the cart line (components/subscription/CartSubLine: allowed? which plans)
                    subscription: true,
                    landing: { supply: true },
                  },
                  variants: {
                    title: true,
                    inventory: true,
                    compareAtPriceInUAH: true,
                  },
                },
              },
            }}
          >
            {children}
          </EcommerceProvider>
        </HeaderThemeProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
