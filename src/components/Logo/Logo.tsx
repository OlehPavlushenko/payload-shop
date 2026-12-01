// Payload logo image used in the admin.
import React from 'react'

export const Logo = () => {
  return (
    /* eslint-disable @next/next/no-img-element */
    <img
      alt="Логотип Payload"
      className="max-w-37.5 invert dark:invert-0"
      src="https://raw.githubusercontent.com/payloadcms/payload/3.x/packages/payload/src/admin/assets/images/payload-logo-light.svg"
    />
  )
}
