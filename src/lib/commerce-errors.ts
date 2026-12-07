export function friendlyCommerceError(message: string | undefined): string {
  const m = message ?? '';
  if (m.includes('insufficient_stock')) return `Not enough stock: ${m.split('insufficient_stock:')[1]?.trim() ?? 'an item'}. Please reduce the quantity.`;
  if (m.includes('location_not_served')) return 'We do not deliver to that location yet. Choose a listed area or select collection.';
  if (m.includes('delivery_details_required')) return 'Please enter your delivery area, address and phone number.';
  if (m.includes('empty_cart')) return 'Your cart is empty.';
  if (m.includes('product_unavailable')) return 'One of the products is no longer available.';
  if (m.includes('hold_expired')) return 'Your reserved consultation slot expired. Please book it again.';
  if (m.includes('order_not_payable')) return 'This order can no longer be paid.';
  if (m.includes('order_not_cancellable')) return 'Only unpaid orders can be cancelled.';
  return 'Something went wrong. Please try again.';
}
