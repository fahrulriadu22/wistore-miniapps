import Cookies from 'js-cookie';

const GUEST_ID_KEY = 'kobashop_guest_id';

// Generate a unique guest ID
function generateGuestId(): string {
  return 'guest_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

// Get or create guest ID
export function getGuestId(): string {
  let guestId = Cookies.get(GUEST_ID_KEY);
  
  if (!guestId) {
    guestId = generateGuestId();
    Cookies.set(GUEST_ID_KEY, guestId, { expires: 365 }); // 1 year expiry
  }
  
  return guestId;
}

// Check if current session has a guest ID
export function hasGuestId(): boolean {
  return !!Cookies.get(GUEST_ID_KEY);
}

// Clear guest ID (after merging with user account)
export function clearGuestId(): void {
  Cookies.remove(GUEST_ID_KEY);
}
