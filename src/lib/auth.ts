import { supabase } from "@/integrations/supabase/client";
import Cookies from 'js-cookie';
import { getGuestId, clearGuestId, hasGuestId } from './guest';

const AUTH_COOKIE_NAME = 'kobashop_auth';

// Admin credentials from .env
const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL || '';
const ADMIN_USERNAME = import.meta.env.VITE_ADMIN_USERNAME || '';
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || '';

// Cookie options for better persistence
const COOKIE_OPTIONS: Cookies.CookieAttributes = {
  expires: 30, // 30 days
  path: '/',
  sameSite: 'lax',
  secure: window.location.protocol === 'https:'
};

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  is_admin: boolean;
}

// Simple hash function for password (not for production use with sensitive data)
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
}

// Merge guest orders to user account (by guest_id and email)
async function mergeGuestOrders(userId: string, userEmail?: string): Promise<void> {
  try {
    // Merge by guest_id if exists
    if (hasGuestId()) {
      const guestId = getGuestId();

      // Find guest user account
      const { data: guestUser } = await supabase
        .from('users')
        .select('id')
        .eq('phone', `guest_${guestId}`)
        .maybeSingle();

      if (guestUser) {
        // Update all guest orders to the new user
        await supabase
          .from('orders')
          .update({ user_id: userId, is_guest: false })
          .eq('guest_id', guestId);

        // Delete guest user account
        await supabase
          .from('users')
          .delete()
          .eq('id', guestUser.id);
      }

      // Clear guest ID after merging
      clearGuestId();
    }

    // Also merge by email if user has email
    if (userEmail) {
      await supabase
        .from('orders')
        .update({ user_id: userId, is_guest: false })
        .eq('guest_email', userEmail)
        .eq('is_guest', true);
    }
  } catch (error) {
    console.error('Error merging guest orders:', error);
  }
}

export async function register(
  name: string,
  email: string,
  phone: string,
  password: string
): Promise<{ user: User | null; error: string | null }> {
  try {
    // Check if phone already exists
    const { data: existingPhone } = await supabase
      .from('users')
      .select('id')
      .eq('phone', phone)
      .maybeSingle();

    if (existingPhone) {
      return { user: null, error: 'Nomor HP sudah terdaftar' };
    }

    // Check if email already exists
    const { data: existingEmail } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existingEmail) {
      return { user: null, error: 'Email sudah terdaftar' };
    }

    const passwordHash = simpleHash(password);

    const { data, error } = await supabase
      .from('users')
      .insert({
        name,
        email,
        phone,
        password_hash: passwordHash,
        is_admin: false
      })
      .select()
      .single();

    if (error) {
      console.error('Register error:', error);
      return { user: null, error: 'Gagal mendaftar. Silakan coba lagi.' };
    }

    const user: User = {
      id: data.id,
      name: data.name,
      email: data.email || '',
      phone: data.phone,
      is_admin: data.is_admin
    };

    // Simpan sesi ke cookie dan localStorage
    try {
      const serialized = JSON.stringify(user);
      Cookies.set(AUTH_COOKIE_NAME, serialized, COOKIE_OPTIONS);
      window.localStorage.setItem(AUTH_COOKIE_NAME, serialized);
    } catch (error) {
      console.error('Failed to persist auth session:', error);
    }

    // Merge guest orders
    await mergeGuestOrders(user.id, user.email);

    return { user, error: null };
  } catch (err) {
    console.error('Register error:', err);
    return { user: null, error: 'Terjadi kesalahan. Silakan coba lagi.' };
  }
}

export async function login(identifier: string, password: string): Promise<{ user: User | null; error: string | null }> {
  try {
    // Check for admin login (by email or username from .env)
    const isAdminLogin = (
      (identifier === ADMIN_EMAIL || identifier === ADMIN_USERNAME) &&
      password === ADMIN_PASSWORD
    );

    if (isAdminLogin) {
      // Admin login - langsung pakai data dari .env, tidak perlu database
      const user: User = {
        id: 'admin-wistore',
        name: 'Admin Wistore',
        email: ADMIN_EMAIL,
        phone: '',
        is_admin: true
      };

      try {
        const serialized = JSON.stringify(user);
        Cookies.set(AUTH_COOKIE_NAME, serialized, COOKIE_OPTIONS);
        window.localStorage.setItem(AUTH_COOKIE_NAME, serialized);
      } catch (error) {
        console.error('Failed to persist admin session:', error);
      }

      return { user, error: null };
    }

    // Regular user login - check if identifier is email or phone
    const passwordHash = simpleHash(password);
    const isEmail = identifier.includes('@');

    let data;
    let error;

    if (isEmail) {
      // Login by email
      const result = await supabase
        .from('users')
        .select('*')
        .eq('email', identifier)
        .eq('password_hash', passwordHash)
        .maybeSingle();
      data = result.data;
      error = result.error;
    } else {
      // Login by phone
      const result = await supabase
        .from('users')
        .select('*')
        .eq('phone', identifier)
        .eq('password_hash', passwordHash)
        .maybeSingle();
      data = result.data;
      error = result.error;
    }

    if (error || !data) {
      return { user: null, error: 'Email/Nomor HP atau password salah' };
    }

    const user: User = {
      id: data.id,
      name: data.name,
      email: data.email || '',
      phone: data.phone,
      is_admin: data.is_admin
    };

    try {
      const serialized = JSON.stringify(user);
      Cookies.set(AUTH_COOKIE_NAME, serialized, COOKIE_OPTIONS);
      window.localStorage.setItem(AUTH_COOKIE_NAME, serialized);
    } catch (error) {
      console.error('Failed to persist auth session:', error);
    }

    // Merge guest orders
    await mergeGuestOrders(user.id, user.email);

    return { user, error: null };
  } catch (err) {
    console.error('Login error:', err);
    return { user: null, error: 'Terjadi kesalahan. Silakan coba lagi.' };
  }
}

export function logout(): void {
  Cookies.remove(AUTH_COOKIE_NAME);
  try {
    window.localStorage.removeItem(AUTH_COOKIE_NAME);
  } catch {
    // Ignore storage errors
  }
}

export function getCurrentUser(): User | null {
  let raw: string | null | undefined;

  try {
    raw = Cookies.get(AUTH_COOKIE_NAME) ?? window.localStorage.getItem(AUTH_COOKIE_NAME);
  } catch {
    raw = Cookies.get(AUTH_COOKIE_NAME);
  }

  if (!raw) return null;

  try {
    return JSON.parse(raw) as User;
  } catch (error) {
    console.error('Failed to parse auth session:', error);
    return null;
  }
}

export function isAuthenticated(): boolean {
  return getCurrentUser() !== null;
}

export function isAdmin(): boolean {
  const user = getCurrentUser();
  return user?.is_admin === true;
}

export function getUserEmail(): string | null {
  const user = getCurrentUser();
  return user?.email || null;
}
