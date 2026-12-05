// The look of the order buttons: «Оформити замовлення» in the cart drawer and the «Додано в кошик» dialog, and the
// checkout's «Підтвердити замовлення» / «Оплатити». The colour logic: green = choosing (cart, «У кошик»), red = placing
// the order, so the whole way to the purchase reads as one button. Plain class string; used with cn().
export const orderCta =
  'h-14 w-full rounded-[var(--radius)] bg-sale text-sm font-bold tracking-[0.06em] text-white uppercase tabular-nums shadow-[0_10px_24px_rgb(188_71_73/0.28)] transition-[opacity,background-color,box-shadow] hover:bg-sale/90'
