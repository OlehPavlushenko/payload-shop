// The server's render time in ms, for values that must match between the HTML and hydration (the root layout
// passes it to ShopSettings: the cards' «Новинка» counts up to it). A function so a render reads it once.
export const renderTime = (): number => Date.now()
