// Wishlist public API: the heart button, the browser storage helpers and the hook. Used by product cards,
// the product page and the /wishlist page.
export { WishlistButton, type WishlistButtonProps } from './WishlistButton'
export {
  getWishlist,
  inWishlist,
  removeFromWishlist,
  toggleWishlist,
  useWishlist,
  type WishlistItem,
} from './store'
