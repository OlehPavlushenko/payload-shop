// The top line of a product's «Google і соцмережі» tab (a UI field, collections/Products): what happens when the
// fields stay empty, in the manager's words — instead of the SEO plugin's overview with red «Відсутнє». Server-safe,
// no data. Uses the shared admin text classes (ui/controls.scss).
import React from 'react'

import '../ui/controls.scss'

export function SeoHint() {
  return (
    <p className="op-note" style={{ marginBottom: 'var(--base)' }}>
      Усе тут необовʼязкове. Порожній заголовок — Google візьме назву товару, порожній опис — «Для
      чого (вступ)» з «Блоків сторінки»; без картинки посилання в Telegram чи Facebook покаже перше
      фото. «Згенерувати» пропонує варіант — його можна виправити. Як це виглядатиме в Google —
      внизу.
    </p>
  )
}
