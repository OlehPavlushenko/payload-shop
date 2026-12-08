// The look of the order buttons: «Оформити замовлення» in the cart drawer and the «Додано в кошик» dialog, and the
// checkout's «Підтвердити замовлення» / «Оплатити». The colour logic: green = choosing (cart, «У кошик»), red = placing
// the order, so the whole way to the purchase reads as one button. The colour is --cta (the sale red by default; a theme
// preset may give it its own, src/themes/presets). Plain class string; used with cn().
export const orderCta =
  'h-14 w-full rounded-[var(--btn-radius)] bg-[var(--cta)] text-sm font-bold tracking-[0.06em] text-white uppercase tabular-nums shadow-[0_10px_24px_color-mix(in_oklab,var(--cta)_28%,transparent)] transition-[opacity,background-color,box-shadow] hover:bg-[color-mix(in_oklab,var(--cta)_90%,black)]'
