import { NAME, ROWS, SOON, type Scarf } from './stitches';

const SPRITE_LIMIT = 15800; // widest canvas that browsers draw reliably, minus some room
const STEP = 4; // width in px of the slices that make the wave

type Band = { sprite: HTMLCanvasElement; period: number; length: number; direction: number; offset: number };

/** Draws two knitted scarves that move in opposite directions. Returns a function that stops them. */
export function runScarves(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ratio = () => Math.min(devicePixelRatio || 1, 2);
  let width = 0, height = 0, scarfHeight = 0, bands: Band[] = [], last = 0, time = 0, frame = 0;

  function knit(scarf: Scarf, stitch: number): Band {
    const bytes = Uint8Array.from(atob(scarf.bits), (c) => c.charCodeAt(0));
    const unit = Math.min(stitch * ratio(), SPRITE_LIMIT / scarf.width);
    const period = Math.round(scarf.width * unit);
    const sprite = document.createElement('canvas');
    sprite.width = period + 16;
    sprite.height = Math.round(ROWS * unit);
    const s = sprite.getContext('2d')!;
    s.fillStyle = '#040B1E';
    s.fillRect(0, 0, sprite.width, sprite.height);
    s.lineCap = 'round';
    s.lineWidth = unit * .46;
    // One path per colour: far faster than one per stitch.
    const paths: Record<string, Path2D> = { '#FFD400': new Path2D(), '#F5CB00': new Path2D(), '#12296A': new Path2D(), '#0E225A': new Path2D() };
    for (let row = 0; row < ROWS; row++) {
      const border = row === 2 || row === 3 || row === ROWS - 3 || row === ROWS - 4;
      for (let col = 0; col < scarf.width; col++) {
        const at = row * scarf.width + col;
        const yellow = border || bytes[at >> 3] & (128 >> (at & 7));
        const light = (col * 7919 + row * 104729) % 7 > 3;
        const path = paths[yellow ? (light ? '#FFD400' : '#F5CB00') : (light ? '#12296A' : '#0E225A')];
        const x = col * unit, y = row * unit;
        path.moveTo(x + unit * .16, y + unit * .1);
        path.lineTo(x + unit * .5, y + unit * .86);
        path.lineTo(x + unit * .84, y + unit * .1);
      }
    }
    for (const colour in paths) { s.strokeStyle = colour; s.stroke(paths[colour]); }
    s.drawImage(sprite, 0, 0, 16, sprite.height, period, 0, 16, sprite.height); // hides the seam
    return { sprite, period, length: scarf.width * stitch, direction: scarf.direction, offset: 0 };
  }

  function layout() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height || (box.width === width && box.height === height)) return;
    const sameWidth = box.width === width;
    width = box.width; height = box.height;
    canvas.width = Math.round(width * ratio());
    canvas.height = Math.round(height * ratio());
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const phone = width < 700 || height > width; // and an upright tablet
    const stitch = phone
      ? Math.min(height * .42 / ROWS, width * .92 / 178)
      : Math.min(height * .7 / ROWS, width * .94 / NAME.head);
    const old = bands;
    scarfHeight = ROWS * stitch;
    bands = [knit(NAME, stitch)];
    bands[0].offset = bands[0].length - (phone ? width * .05 : (width - NAME.head * stitch) / 2);
    if (phone || height > scarfHeight * 2.15) {
      const soon = knit(SOON, stitch);
      soon.offset = (soon.length + (SOON.head * stitch - width) / 2) % soon.length;
      bands.push(soon);
    }
    // A phone hides its address bar while scrolling: keep the scarves where they were.
    if (sameWidth) bands.forEach((band, i) => { if (old[i]) band.offset = old[i].offset / old[i].length * band.length; });
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const two = bands.length > 1;
    const gap = Math.min(scarfHeight * 1.18, (height - scarfHeight) * .92);
    const wave = two ? Math.min(scarfHeight * .13, height * .04) : height * .07;
    const tilt = height * (two ? .05 : .1);
    bands.forEach((band, i) => {
      const top = (height - scarfHeight) / 2 + (two ? (i - .5) * gap : 0);
      const scale = band.period / band.length;
      for (let x = 0; x < width; x += STEP) {
        const phase = x / width * 5.2 - time / 1500 - i * .5;
        const y = top + Math.sin(phase) * wave - (x / width - .5) * tilt;
        ctx.drawImage(band.sprite, (x + band.offset) % band.length * scale, 0, STEP * scale, band.sprite.height, x, y, STEP + .4, scarfHeight);
        const slope = Math.cos(phase);
        ctx.fillStyle = slope > 0 ? `rgba(0,0,20,${slope * .3})` : `rgba(255,255,255,${-slope * .1})`;
        ctx.fillRect(x, y, STEP, scarfHeight);
      }
    });
  }

  function tick(now: number) {
    const passed = Math.min(40, now - (last || now));
    last = now;
    time += passed;
    const move = passed / 1000 * Math.max(75, width * .09);
    for (const band of bands) band.offset = (band.offset + move * band.direction + band.length) % band.length;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function start() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!calm.matches) frame = requestAnimationFrame(tick);
  }

  const resize = new ResizeObserver(layout);
  resize.observe(canvas);
  layout();
  start();
  calm.addEventListener('change', start);

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    calm.removeEventListener('change', start);
  };
}
