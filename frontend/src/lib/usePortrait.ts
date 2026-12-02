import { useEffect, useState } from 'react';

/** 按屏幕方向取横屏 / 竖屏素材 */
export function usePortrait(): boolean {
  const [portrait, setPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );
  useEffect(() => {
    function sync() {
      setPortrait(window.innerHeight > window.innerWidth);
    }
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);
  return portrait;
}
