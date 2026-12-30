'use client';

import { useEffect, useRef } from 'react';
import { runScarves } from './scarf';

export function Scarves() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvas.current ? runScarves(canvas.current) : undefined), []);
  return <canvas ref={canvas} className="row-start-2 block h-0 min-h-full w-full" aria-hidden="true" />;
}
