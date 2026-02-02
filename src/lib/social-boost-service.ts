// src/lib/social-boost-service.ts
const API_BASE_URL = 'http://localhost:3001';

export interface Service {
  id: number;
  name: string;
  type: string;
  category: string;
  price: number;
  min: number;
  max: number;
  refill: number;
  average_time: string;
  description: string;
  is_best_seller?: boolean;
  package_options?: PackageOption[];
}

export interface PackageOption {
  label: string;
  quantity: number;
  pricePerUnit: number;
  custom?: boolean;
  is_popular?: boolean;
}

class SocialBoostService {
  async getServices(): Promise<Service[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/services`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      
      // Transform data dari backend ke format yang diharapkan oleh SocialBoost.tsx
      return data.map((item: any, index: number) => {
        // Determine platform from service_type
        const serviceType = item.service_type || '';
        const isTikTok = serviceType.includes('tiktok');
        const isInstagram = serviceType.includes('instagram');
        
        // Extract service type without platform prefix
        const serviceTypeWithoutPlatform = serviceType
          .replace('tiktok-', '')
          .replace('instagram-', '');
        
        // Map to category name
        const categoryMap: Record<string, string> = {
          'followers': `${isTikTok ? 'TikTok' : 'Instagram'} Followers`,
          'likes': `${isTikTok ? 'TikTok' : 'Instagram'} Likes`,
          'views': `${isTikTok ? 'TikTok' : 'Instagram'} Views`,
          'comments': `${isTikTok ? 'TikTok' : 'Instagram'} Comments`,
          'shares': `${isTikTok ? 'TikTok' : 'Instagram'} Shares`
        };
        
        const category = categoryMap[serviceTypeWithoutPlatform] || 
                        `${isTikTok ? 'TikTok' : 'Instagram'} ${serviceTypeWithoutPlatform}`;
        
        // Create package options from multiplier_options
        const package_options = item.multiplier_options?.map((opt: any, idx: number) => ({
          label: `${opt.quantity} ${serviceTypeWithoutPlatform}`,
          quantity: opt.quantity,
          pricePerUnit: opt.price,
          is_popular: idx === 0 // First option as popular
        })) || [];
        
        // Add custom option
        if (package_options.length > 0) {
          package_options.push({
            label: `Custom (Min ${item.min_order || 100})`,
            quantity: 0,
            pricePerUnit: item.price,
            custom: true
          });
        }
        
        return {
          id: index + 1,
          name: item.name,
          type: 'default',
          category: category,
          price: item.price, // Price is already per 1000
          min: item.min_order || 100,
          max: item.max_order || 1000,
          refill: item.refill_days || 0,
          average_time: '1-24 jam', // Default
          description: item.description || '',
          is_best_seller: item.is_best_seller || false,
          package_options: package_options.length > 0 ? package_options : undefined
        };
      });
      
    } catch (error) {
      console.error('Error fetching services:', error);
      return this.getSampleServices();
    }
  }

  // Fallback sample data
  private getSampleServices(): Service[] {
    return [
      // Instagram Services from your sample
      { 
        id: 1, 
        name: "FOLLOWERS INSTAGRAM INDONESIA REAL", 
        type: "default", 
        category: "Instagram Followers", 
        price: 40091,
        min: 200, 
        max: 2000, 
        refill: 7, 
        average_time: "30-60 menit", 
        description: "Followers Indonesia, low drop, high quality",
        is_best_seller: true,
        package_options: [
          { label: "200 Followers", quantity: 200, pricePerUnit: 40091, is_popular: true },
          { label: "500 Followers", quantity: 500, pricePerUnit: 38000, is_popular: false },
          { label: "1000 Followers", quantity: 1000, pricePerUnit: 35000, is_popular: false },
          { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 40091, custom: true }
        ]
      },
      { 
        id: 2, 
        name: "LIKE INSTAGRAM INDONESIA REAL", 
        type: "default", 
        category: "Instagram Likes", 
        price: 14625,
        min: 200, 
        max: 500, 
        refill: 0, 
        average_time: "15-30 menit", 
        description: "Likes dari akun real indonesia, instant delivery",
        is_best_seller: true,
        package_options: [
          { label: "100 Likes", quantity: 100, pricePerUnit: 14625, is_popular: true },
          { label: "200 Likes", quantity: 200, pricePerUnit: 14000, is_popular: false },
          { label: "500 Likes", quantity: 500, pricePerUnit: 13500, is_popular: false },
          { label: "Custom (Min 10)", quantity: 0, pricePerUnit: 14625, custom: true }
        ]
      },
      // TikTok Services
      { 
        id: 5, 
        name: "FOLLOWERS TIKTOK INDONESIA REAL", 
        type: "default", 
        category: "TikTok Followers", 
        price: 46000,
        min: 200, 
        max: 5000, 
        refill: 30, 
        average_time: "500/day", 
        description: "Followers Indonesia, low drop, high quality",
        is_best_seller: true,
        package_options: [
          { label: "500 Followers", quantity: 500, pricePerUnit: 46000, is_popular: true },
          { label: "1000 Followers", quantity: 1000, pricePerUnit: 44000, is_popular: false },
          { label: "5000 Followers", quantity: 5000, pricePerUnit: 42000, is_popular: false },
          { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 46000, custom: true }
        ]
      },
      { 
        id: 6, 
        name: "LIKE TIKTOK REAL ACCOUNT", 
        type: "default", 
        category: "TikTok Likes", 
        price: 2384,
        min: 200, 
        max: 10000, 
        refill: 999,
        average_time: "1K/30 minutes", 
        description: "Likes TikTok mix, high quality, instant delivery",
        is_best_seller: true,
        package_options: [
          { label: "1000 Likes", quantity: 1000, pricePerUnit: 2384, is_popular: true },
          { label: "5000 Likes", quantity: 5000, pricePerUnit: 2300, is_popular: false },
          { label: "10000 Likes", quantity: 10000, pricePerUnit: 2200, is_popular: false },
          { label: "Custom (Min 100)", quantity: 0, pricePerUnit: 2384, custom: true }
        ]
      }
    ];
  }
}

export const socialBoostService = new SocialBoostService();