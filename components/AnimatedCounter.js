'use client';

import { useState, useEffect, useRef } from 'react';

export default function AnimatedCounter({
  value = 0,
  duration = 800,
  prefix = '',
  suffix = '',
  formatIndian = true,
  className = '',
}) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [displayValue, setDisplayValue] = useState(0);
  const currentRef = useRef(0);
  const rafRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplayValue(target);
      currentRef.current = target;
      return;
    }

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || duration <= 0) {
      setDisplayValue(target);
      currentRef.current = target;
      return;
    }

    const startValue = currentRef.current;
    const delta = target - startValue;

    if (delta === 0) {
      setDisplayValue(target);
      return;
    }

    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Smooth easeOutCubic curve
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(startValue + delta * eased);

      currentRef.current = nextVal;
      setDisplayValue(nextVal);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplayValue(target);
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration]);

  const formatted = formatIndian
    ? displayValue.toLocaleString('en-IN')
    : String(displayValue);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
