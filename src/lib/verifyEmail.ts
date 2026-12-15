// The «Підтвердіть пошту» letter (Users auth.verify and the «Надіслати лист ще раз» route): buyers go to the
// storefront's /verify-email, staff (access/roles) to the admin's verify page. Plain TypeScript; uses utilities/getURL and lib/html (the name is escaped).
import { isStaff } from '@/access/roles'
import { esc } from '@/lib/html'
import { getServerSideURL } from '@/utilities/getURL'

export const VERIFY_SUBJECT = 'Підтвердіть пошту'

export function verifyEmailHTML(
  token: string,
  user?: { name?: string | null; roles?: string[] | null },
) {
  const admin = isStaff(user)
  const url = admin
    ? `${getServerSideURL()}/admin/users/verify/${token}`
    : `${getServerSideURL()}/verify-email?token=${encodeURIComponent(token)}`
  const hi = user?.name ? `Вітаємо, ${esc(user.name)}!` : 'Вітаємо!'
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c2a1d">
<p>${hi}</p><p>Дякуємо за реєстрацію. Підтвердіть, будь ласка, пошту — після цього можна увійти, а замовлення на цю адресу зʼявляться в кабінеті:</p>
<p><a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#4a8a42;color:#fff;text-decoration:none;font-weight:600">Підтвердити пошту</a></p>
<p style="color:#5c685a;font-size:13px">Якщо ви не реєструвалися, просто проігноруйте лист.</p></div>`
}
