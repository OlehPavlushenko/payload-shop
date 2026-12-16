// The admin bar itself (@payloadcms/admin-bar): edit / preview links for the current page. Loaded only for signed-in
// staff by ./index.tsx (its own chunk), so buyers neither download it nor ask /api/users/me for it. The package writes
// «Logout» with no option to change it: its text is hidden and «Вийти» drawn in its place (::after, aria-label).
'use client'

import type { PayloadAdminBarProps } from '@payloadcms/admin-bar'

import { useSelectedLayoutSegments } from 'next/navigation'
import { PayloadAdminBar } from '@payloadcms/admin-bar'
import React from 'react'

const collectionLabels = {
  pages: {
    plural: 'Сторінки',
    singular: 'Сторінка',
  },
  posts: {
    plural: 'Публікації',
    singular: 'Публікація',
  },
  projects: {
    plural: 'Проєкти',
    singular: 'Проєкт',
  },
}

const Title: React.FC = () => <span>Панель керування</span>

export const AdminBarInner: React.FC<{
  adminBarProps?: PayloadAdminBarProps
}> = (props) => {
  const { adminBarProps } = props || {}
  const segments = useSelectedLayoutSegments()
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore - todo fix, not sure why this is erroring
  const collection = collectionLabels?.[segments?.[1]] ? segments?.[1] : 'pages'

  return (
    <div data-admin-bar className="bg-black py-2 text-white">
      <div className="container">
        <PayloadAdminBar
          {...adminBarProps}
          className="py-2 text-white"
          classNames={{
            controls: 'font-medium text-white',
            logo: 'text-white',
            logout: "text-white *:hidden after:content-['Вийти']",
            user: 'text-white',
          }}
          logoutProps={{ 'aria-label': 'Вийти' }}
          cmsURL={process.env.NEXT_PUBLIC_SERVER_URL}
          collectionLabels={{
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - todo fix, not sure why this is erroring
            plural: collectionLabels[collection]?.plural || 'Сторінки',
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - todo fix, not sure why this is erroring
            singular: collectionLabels[collection]?.singular || 'Сторінка',
          }}
          logo={<Title />}
          style={{
            backgroundColor: 'transparent',
            padding: 0,
            position: 'relative',
            zIndex: 'unset',
          }}
        />
      </div>
    </div>
  )
}
