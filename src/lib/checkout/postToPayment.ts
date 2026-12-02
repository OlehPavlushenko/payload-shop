// Sends the browser to WayForPay's payment page: builds a hidden form with the signed fields (arrays as repeated
// fields, e.g. productName[]) and submits it. Browser only; used by the checkout page and the thank-you page.
export function postToPayment(action: string, fields: Record<string, string | string[]>) {
  const f = document.createElement('form')
  f.method = 'POST'
  f.action = action
  f.acceptCharset = 'utf-8'
  for (const [name, value] of Object.entries(fields)) {
    for (const v of Array.isArray(value) ? value : [value]) {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = name
      input.value = String(v ?? '')
      f.appendChild(input)
    }
  }
  document.body.appendChild(f)
  f.submit()
}
