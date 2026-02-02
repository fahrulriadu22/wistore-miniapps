// src/lib/api-service.ts
const API_BASE_URL = 'http://localhost:3001';

export interface SocialBoostService {
  id: number;
  product_uuid?: string;
  service_name: string;
  description: string;
  platform: 'instagram' | 'tiktok';
  service_type: 'followers' | 'likes' | 'views' | 'comments' | 'shares';
  base_price: number;
  min_order: number;
  max_order: number;
  refill_days: number;
  speed: string;
  quality: string;
  country: string;
  is_best_seller: boolean;
  is_active: boolean;
  custom_pricing_enabled: boolean;
  multiplier_options: MultiplierOption[];
  created_at: string;
}

export interface MultiplierOption {
  quantity: number;
  price: number;
  is_popular?: boolean;
}

class ApiService {
  async getServices(): Promise<SocialBoostService[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/services`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      
      // Transform data dari backend ke format yang diharapkan
      return data.map((item: any, index: number) => ({
        id: index + 1,
        product_uuid: item.id,
        service_name: item.name,
        description: item.description || '',
        platform: item.service_type?.includes('tiktok') ? 'tiktok' : 'instagram',
        service_type: (item.service_type?.replace('tiktok-', '').replace('instagram-', '') || 'followers') as any,
        base_price: item.price || 0,
        min_order: item.min_order || 100,
        max_order: item.max_order || 1000,
        refill_days: item.refill_days || 0,
        speed: item.speed || 'normal',
        quality: item.quality || 'standard',
        country: item.country || 'Indonesia',
        is_best_seller: item.is_best_seller || false,
        is_active: item.is_active !== false,
        custom_pricing_enabled: item.custom_pricing_enabled !== false,
        multiplier_options: item.multiplier_options || [],
        created_at: item.created_at
      }));
    } catch (error) {
      console.error('Error fetching services:', error);
      return [];
    }
  }

  async addService(serviceData: any): Promise<{ success: boolean; productId?: string; error?: string }> {
    try {
      console.log('Sending to backend:', serviceData);
      
      const response = await fetch(`${API_BASE_URL}/api/services`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          service_name: serviceData.service_name,
          description: serviceData.description,
          base_price: serviceData.base_price,
          min_order: serviceData.min_order,
          max_order: serviceData.max_order,
          service_type: `${serviceData.platform}-${serviceData.service_type}`,
          refill_days: serviceData.refill_days,
          speed: serviceData.speed,
          quality: serviceData.quality,
          country: serviceData.country,
          is_best_seller: serviceData.is_best_seller,
          is_active: serviceData.is_active,
          custom_pricing_enabled: serviceData.custom_pricing_enabled,
          multiplier_options: serviceData.multiplier_options
        })
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Failed to add service');
      }

      return { success: true, productId: result.productId };
    } catch (error: any) {
      console.error('Error adding service:', error);
      return { success: false, error: error.message };
    }
  }

  async deleteService(productId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/services/${productId}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Failed to delete service');
      }

      return { success: true };
    } catch (error: any) {
      console.error('Error deleting service:', error);
      return { success: false, error: error.message };
    }
  }
}

export const apiService = new ApiService();