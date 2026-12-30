import { useEffect, useState } from 'react';
// The device time, updated every second while active. It is null until the page has loaded in the browser, so the first render matches the server.
export function useNow(active: boolean): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
