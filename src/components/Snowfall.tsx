import { useEffect, useState, useMemo, memo } from 'react';

interface SnowflakeProps {
    id: number;
    size: number;
    left: number;
    delay: number;
    duration: number;
    opacity: number;
}

// Simple, lightweight snowflake - just a circle for maximum performance
const Snowflake = memo(({ size, left, delay, duration, opacity }: SnowflakeProps) => {
    return (
        <div
            className="snowflake"
            style={{
                left: `${left}%`,
                width: size,
                height: size,
                opacity: opacity,
                animationDuration: `${duration}s`,
                animationDelay: `${delay}s`,
            }}
        />
    );
});

Snowflake.displayName = 'Snowflake';

interface SnowfallProps {
    enabled?: boolean;
    intensity?: 'low' | 'medium' | 'high';
}

export function Snowfall({ enabled = true, intensity = 'medium' }: SnowfallProps) {
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);

        // Add optimized CSS for GPU-accelerated smooth animation
        const styleId = 'snowfall-styles';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
        .snowfall-container {
          position: fixed;
          inset: 0;
          pointer-events: none;
          overflow: hidden;
          z-index: 100;
          contain: strict;
          will-change: auto;
        }
        
        .snowflake {
          position: absolute;
          top: -20px;
          background: radial-gradient(circle at 30% 30%, #ffffff, #e8f4f8);
          border-radius: 50%;
          box-shadow: 0 0 3px rgba(255,255,255,0.8), 0 0 6px rgba(255,255,255,0.4);
          pointer-events: none;
          will-change: transform;
          transform: translateZ(0);
          backface-visibility: hidden;
          animation: snowfall linear infinite;
        }
        
        @keyframes snowfall {
          0% {
            transform: translateY(0) translateX(0) rotate(0deg) translateZ(0);
          }
          25% {
            transform: translateY(25vh) translateX(8px) rotate(90deg) translateZ(0);
          }
          50% {
            transform: translateY(50vh) translateX(-5px) rotate(180deg) translateZ(0);
          }
          75% {
            transform: translateY(75vh) translateX(6px) rotate(270deg) translateZ(0);
          }
          100% {
            transform: translateY(calc(100vh + 20px)) translateX(0) rotate(360deg) translateZ(0);
          }
        }
      `;
            document.head.appendChild(style);
        }
    }, []);

    const snowflakeCount = useMemo(() => {
        switch (intensity) {
            case 'low':
                return 25;
            case 'high':
                return 60;
            default:
                return 40;
        }
    }, [intensity]);

    const snowflakes = useMemo(() => {
        if (!isClient) return [];

        return Array.from({ length: snowflakeCount }, (_, i) => ({
            id: i,
            size: Math.random() * 6 + 4, // 4-10px (smaller = faster)
            left: Math.random() * 100,
            delay: Math.random() * 15,
            duration: Math.random() * 8 + 12, // 12-20 seconds
            opacity: Math.random() * 0.4 + 0.5, // 0.5-0.9
        }));
    }, [isClient, snowflakeCount]);

    if (!enabled || !isClient) return null;

    return (
        <div className="snowfall-container" aria-hidden="true">
            {snowflakes.map((flake) => (
                <Snowflake key={flake.id} {...flake} />
            ))}
        </div>
    );
}

export default Snowfall;
