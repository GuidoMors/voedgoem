import { useEffect, useRef } from "react";

type ScreenWakeLock = {
  request: (type: "screen") => Promise<WakeLockSentinel>;
};

type WakeLockNavigator = Navigator & {
  wakeLock?: ScreenWakeLock;
};

export function useWakeLock(active: boolean) {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const requestingRef = useRef(false);
  const mountedRef = useRef(false);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    mountedRef.current = true;

    if (!active) {
      void sentinelRef.current?.release();
      sentinelRef.current = null;
      return;
    }

    const requestWakeLock = async () => {
      if (!mountedRef.current || !activeRef.current || document.visibilityState !== "visible" || requestingRef.current) return;

      const wakeLock = (navigator as WakeLockNavigator).wakeLock;
      if (!wakeLock || sentinelRef.current) return;

      requestingRef.current = true;
      try {
        const sentinel = await wakeLock.request("screen");
        if (!mountedRef.current || !activeRef.current || document.visibilityState !== "visible") {
          await sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener("release", () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
            if (mountedRef.current && activeRef.current && document.visibilityState === "visible") {
              void requestWakeLock();
            }
          }
        });
      } catch {
        sentinelRef.current = null;
      } finally {
        requestingRef.current = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void requestWakeLock();
    };

    void requestWakeLock();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", requestWakeLock);

    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", requestWakeLock);
      void sentinelRef.current?.release();
      sentinelRef.current = null;
    };
  }, [active]);
}
