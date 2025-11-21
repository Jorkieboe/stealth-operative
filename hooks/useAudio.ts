import { useEffect, useRef, useCallback } from 'react';

interface UseAudioOptions {
    volume?: number;
    loop?: boolean;
    autoplay?: boolean;
}

export function useAudio(url: string, options: UseAudioOptions = {}) {
    const { volume = 1, loop = false, autoplay = false } = options;
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        // Create audio element
        const audio = new Audio(url);
        audio.volume = volume;
        audio.loop = loop;

        audioRef.current = audio;

        // Autoplay if requested (may be blocked by browser)
        if (autoplay) {
            audio.play().catch((error) => {
                console.warn('Autoplay was prevented:', error);
            });
        }

        // Cleanup
        return () => {
            audio.pause();
            audio.src = '';
            audioRef.current = null;
        };
    }, [url, volume, loop, autoplay]);

    const play = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.play().catch((error) => {
                console.warn('Play was prevented:', error);
            });
        }
    }, []);

    const pause = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.pause();
        }
    }, []);

    const stop = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }
    }, []);

    const setVolume = useCallback((newVolume: number) => {
        if (audioRef.current) {
            audioRef.current.volume = Math.max(0, Math.min(1, newVolume));
        }
    }, []);

    return {
        play,
        pause,
        stop,
        setVolume,
        audioRef,
    };
}
