export interface CartItem {
  productId: string;
  name: string;
  price: number;
  image_url?: string;
  quantity: number;
  min_order?: number;
  max_order?: number;
}

const CART_KEY = 'kobashop_cart';

export function getCart(): CartItem[] {
  const cart = localStorage.getItem(CART_KEY);
  if (!cart) return [];
  try {
    return JSON.parse(cart);
  } catch {
    return [];
  }
}

export function addToCart(item: Omit<CartItem, 'quantity'>): void {
  const cart = getCart();
  const existingIndex = cart.findIndex(i => i.productId === item.productId);

  if (existingIndex >= 0) {
    cart[existingIndex].quantity += 1;
    // Check max_order
    if (item.max_order && cart[existingIndex].quantity > item.max_order) {
      cart[existingIndex].quantity = item.max_order;
    }
  } else {
    // Initial quantity respects min_order
    const initialQty = item.min_order && item.min_order > 1 ? item.min_order : 1;
    cart.push({ ...item, quantity: initialQty });
  }

  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  window.dispatchEvent(new CustomEvent('cart-updated'));
}

export function removeFromCart(productId: string): void {
  const cart = getCart();
  const filtered = cart.filter(i => i.productId !== productId);
  localStorage.setItem(CART_KEY, JSON.stringify(filtered));
  window.dispatchEvent(new CustomEvent('cart-updated'));
}

export function updateQuantity(productId: string, quantity: number): void {
  if (quantity <= 0) {
    removeFromCart(productId);
    return;
  }

  const cart = getCart();
  const index = cart.findIndex(i => i.productId === productId);

  if (index >= 0) {
    cart[index].quantity = quantity;
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    window.dispatchEvent(new CustomEvent('cart-updated'));
  }
}

export function clearCart(): void {
  localStorage.removeItem(CART_KEY);
  window.dispatchEvent(new CustomEvent('cart-updated'));
}

export function getCartTotal(): number {
  return getCart().reduce((total, item) => total + (item.price * item.quantity), 0);
}

export function getCartCount(): number {
  return getCart().reduce((count, item) => count + item.quantity, 0);
}
