import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface ThemeSettings {
    snowfall_enabled: boolean;
    snowfall_intensity: 'low' | 'medium' | 'high';
    grid_background_enabled: boolean;
    theme_name: string;
}

interface ThemeContextType {
    settings: ThemeSettings;
    loading: boolean;
    updateSettings: (newSettings: Partial<ThemeSettings>) => Promise<void>;
    refreshSettings: () => Promise<void>;
}

const defaultSettings: ThemeSettings = {
    snowfall_enabled: true,
    snowfall_intensity: 'medium',
    grid_background_enabled: true,
    theme_name: 'december',
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// Storage key for local fallback
const THEME_STORAGE_KEY = 'wistore_theme_settings';

export function ThemeSettingsProvider({ children }: { children: ReactNode }) {
    const [settings, setSettings] = useState<ThemeSettings>(defaultSettings);
    const [loading, setLoading] = useState(true);

    const fetchSettings = async () => {
        try {
            // Try to get from Supabase first
            const { data, error } = await (supabase.from('site_settings' as any) as any)
                .select('*')
                .eq('key', 'theme_settings')
                .maybeSingle() as { data: { value: ThemeSettings } | null; error: any };

            if (error) {
                console.log('Theme settings table not found, using local storage');
                // Fallback to localStorage
                const stored = localStorage.getItem(THEME_STORAGE_KEY);
                if (stored) {
                    setSettings(JSON.parse(stored));
                }
            } else if (data?.value) {
                setSettings(data.value);
                localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(data.value));
            } else {
                // No data in DB, check localStorage
                const stored = localStorage.getItem(THEME_STORAGE_KEY);
                if (stored) {
                    setSettings(JSON.parse(stored));
                }
            }
        } catch (error) {
            console.log('Error fetching theme settings:', error);
            // Use localStorage fallback
            const stored = localStorage.getItem(THEME_STORAGE_KEY);
            if (stored) {
                setSettings(JSON.parse(stored));
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    const updateSettings = async (newSettings: Partial<ThemeSettings>) => {
        const updatedSettings = { ...settings, ...newSettings };
        setSettings(updatedSettings);

        // Always save to localStorage first (instant)
        localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(updatedSettings));

        // Try to save to Supabase (if table exists)
        try {
            await (supabase.from('site_settings' as any) as any).upsert(
                { key: 'theme_settings', value: updatedSettings },
                { onConflict: 'key' }
            );
        } catch (error) {
            console.log('Could not save to DB, using localStorage only');
        }
    };

    const refreshSettings = async () => {
        setLoading(true);
        await fetchSettings();
    };

    return (
        <ThemeContext.Provider value={{ settings, loading, updateSettings, refreshSettings }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useThemeSettings() {
    const context = useContext(ThemeContext);
    if (!context) {
        // Return default if not in provider (for components that don't need full context)
        return {
            settings: defaultSettings,
            loading: false,
            updateSettings: async () => { },
            refreshSettings: async () => { },
        };
    }
    return context;
}

export default ThemeSettingsProvider;
