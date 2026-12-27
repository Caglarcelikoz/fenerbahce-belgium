'use client';

import { useEffect, useRef } from 'react';
import { runScarves } from './scarf';

export function Scarves() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvas.current ? runScarves(canvas.current) : undefined), []);
  return <canvas ref={canvas} className="scarf" aria-hidden="true" />;
}
