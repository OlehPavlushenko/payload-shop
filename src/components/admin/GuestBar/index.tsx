// The line at the top of every admin page of the guest copy (lib/guest): what this is and that nothing is saved. Draws
// nothing on a normal shop. Server component in payload.config admin.components.header; styles .shop-guest-bar in
// src/app/(payload)/custom.scss.
import React from 'react'

import { guestMode } from '@/lib/guest'

export const GuestBar: React.FC = () =>
  guestMode() ? (
    <p className="shop-guest-bar">
      <strong>Гостьовий режим.</strong> Дані вигадані, зміни не зберігаються
    </p>
  ) : null
