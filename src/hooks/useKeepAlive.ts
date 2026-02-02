import { useEffect, useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface KeepAliveLog {
    time: string;
    status: 'SUKSES' | 'GAGAL' | 'ERROR';
    duration: string;
    message?: string;
}

const STORAGE_KEY = 'keepalive_logs';
const MAX_LOGS = 50;
const DEFAULT_INTERVAL = 60000; // 60 detik

export function useKeepAlive(intervalMs: number = DEFAULT_INTERVAL) {
    const [isActive, setIsActive] = useState(intervalMs > 0);
    const [lastPing, setLastPing] = useState<KeepAliveLog | null>(null);

    // Get logs from localStorage
    const getLogs = useCallback((): KeepAliveLog[] => {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    }, []);

    // Save log to localStorage
    const saveLog = useCallback((log: KeepAliveLog) => {
        try {
            const logs = getLogs();
            logs.unshift(log); // Add to beginning
            // Keep only last MAX_LOGS entries
            const trimmed = logs.slice(0, MAX_LOGS);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
        } catch (error) {
            console.error('Failed to save keep alive log:', error);
        }
    }, [getLogs]);

    // Ping keep alive endpoint
    const ping = useCallback(async () => {
        const startTime = Date.now();
        const log: KeepAliveLog = {
            time: new Date().toISOString(),
            status: 'SUKSES',
            duration: '0ms'
        };

        try {
            const { data, error } = await supabase.functions.invoke('keepalive');
            const duration = Date.now() - startTime;
            log.duration = `${duration}ms`;

            if (error) {
                log.status = 'GAGAL';
                log.message = error.message;
            } else if (data?.status === 'error') {
                log.status = 'GAGAL';
                log.message = data.message;
            } else {
                log.status = 'SUKSES';
            }
        } catch (error) {
            const duration = Date.now() - startTime;
            log.duration = `${duration}ms`;
            log.status = 'ERROR';
            log.message = error instanceof Error ? error.message : 'Network error';
        }

        saveLog(log);
        setLastPing(log);

        // Log to console in dev
        if (import.meta.env.DEV) {
            console.log(`[KeepAlive] ${log.status} - ${log.duration}${log.message ? ` - ${log.message}` : ''}`);
        }

        return log;
    }, [saveLog]);

    // Clear logs
    const clearLogs = useCallback(() => {
        localStorage.removeItem(STORAGE_KEY);
    }, []);

    // Setup interval
    useEffect(() => {
        if (!isActive || intervalMs <= 0) return;

        // Initial ping after 5 seconds
        const initialTimeout = setTimeout(ping, 5000);

        // Setup recurring ping
        const interval = setInterval(ping, intervalMs);

        return () => {
            clearTimeout(initialTimeout);
            clearInterval(interval);
        };
    }, [isActive, intervalMs, ping]);

    // Update active state when interval changes
    useEffect(() => {
        setIsActive(intervalMs > 0);
    }, [intervalMs]);

    return {
        isActive,
        lastPing,
        logs: getLogs(),
        ping,
        clearLogs,
        setActive: setIsActive
    };
}

// Hook untuk mendapatkan interval dari localStorage
export function useKeepAliveSettings() {
    const SETTINGS_KEY = 'keepalive_settings';

    const getInterval = (): number => {
        try {
            const stored = localStorage.getItem(SETTINGS_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                return parsed.interval || DEFAULT_INTERVAL;
            }
        } catch { }
        return DEFAULT_INTERVAL;
    };

    const setInterval = (ms: number) => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ interval: ms }));
    };

    return { getInterval, setInterval, DEFAULT_INTERVAL };
}
