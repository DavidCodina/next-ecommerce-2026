import { round2 } from '@/utils'
import { CartItem } from '@/types'

/* ======================
      calcPrice()
====================== */
///////////////////////////////////////////////////////////////////////////
//
// This utility function is contrived.
//
//   - For each item's item.price, it multiplies it by its qty. Then sums all items.
//
//   - It only adds a shipping price of if the total is < 100.
//     Otherwise, it adds a static cost of 10.
//
//   - It adds a static tax of 15%.
//
//   - Then it sums itemsPrice + taxPrice + shippingPrice.
//
///////////////////////////////////////////////////////////////////////////

export const calcPrice = (
  items: CartItem[]
): {
  itemsPrice: string
  shippingPrice: string
  taxPrice: string
  totalPrice: string
} => {
  const itemsPrice = round2(items.reduce((acc, item) => acc + Number(item.price) * item.qty, 0)),
    shippingPrice = round2(itemsPrice > 100 ? 0 : 10),
    taxPrice = round2(0.15 * itemsPrice),
    totalPrice = round2(itemsPrice + taxPrice + shippingPrice)

  ///////////////////////////////////////////////////////////////////////////
  //
  // All values are already rounded to 2 decimal places.
  // However, they are still numbers. Using .toFixed(2) does a few things:
  //
  // 1. It converts the number to a string.
  // 2. It appends a trailing zero if necessary (e.g., 1.2 becomes '1.20').
  // 3. It will also perform its own rounding if the number is larger than two decimal places.
  //    However, our numbers here are never larger than two decimal places.
  //
  ///////////////////////////////////////////////////////////////////////////
  return {
    itemsPrice: itemsPrice.toFixed(2),
    shippingPrice: shippingPrice.toFixed(2),
    taxPrice: taxPrice.toFixed(2),
    totalPrice: totalPrice.toFixed(2)
  }
}
