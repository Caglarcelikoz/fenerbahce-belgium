// Two knitted scarves that move in opposite directions.
// The letters are stored as stitches: ROWS rows of `width` stitches, one bit each.
// So the scarf looks the same on every device and does not wait for a font.
(() => {
  const ROWS = 40;
  const SPRITE_LIMIT = 15800; // widest canvas that browsers draw reliably, minus some room
  const STEP = 4; // width in px of the slices that make the wave

  const NAME = { // BELÇİKA FENERBAHÇELİLER DERNEĞİ * 2007 *
    width: 525, head: 357.7, direction: 1,
    bits: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAAPgAAAAAAAAAAAAAAAAAAAfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPgAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAAAAAzD4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAAAAAAAAAAAAAAAPgAAAAAAAAAAAAAAAAAH4fAAAAAgAAAAAAAAAAAAAAAABAAAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAA/BwAAAAMAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAABwAAAAAAAAAAAAAAAABgAAAAfgP/PAB4PHjwPAA/5/54ef+fwPwA8Dx4PA/88A48A/4/AA/Af+fgPDj/weBwAAAAOAAAAAeAfAfD/4AAAAcAAAAD/h/54A/x98+D8AP/v/Pnz/z/h/wPwefH+P/vgPvgP/v/AH/D/3/j8+/+P8fAAAABwAAAAP8H8H+f/AAAADwAAAAf+P/PAP/PvnwfgB/9/58+f+f+P/B+Dz5/5/98B98B/9/8A/8f+/+fn3/z/z4AAAAfAAAAD/x/x/z/4AAAAeAAAAD/5/54D/5988D8AP/v/P3z/z/5/8PwefP/v/vgPvgP/v/gH/z/3/z8+/+f+fAAAAD4AAAAf+f/f/f/AAAAHwAAAAf/PgPAffPvvgfwB8B8B++fAf/P/h+Dz599+B8B98B8B/+A/+fA//f334H374AAAAfAAAAD777777z4AAAA/AAAAD754B4D59994H+APgPAP3zwDz558f4efPPvgPgPvgPgPnwHnzwHz7+++A+ffAAAAH8AAAA+ffffPefAAAAH4AAAAffPAPAfPPv/A/wB8B4B++eAefPPj/Dz7458B8B98B8B8+A8+eA+ff33wHz74AAH///8AAHz7z754D4AAP///8AAD754B4D4B9/4H+APgPAP/zwDz558f4effAPgPgPvgPgPnwHnzwHz7/++A+AfAAAf///AAAAfeffPA+AAAf//+AAAf+P8PAfAPv+A/wB/h/h/+f4f/P/D/D/74B/x8B98B/h/8A8+f4//f/3/HwD4AAB///gAAAHzz754HwAAB///gAAD/x/h4D4B9/wH/AP8P8P/z/D/5/w/8f/fAP+PgPvgP8P/gHnz/H/z/+/4+/fAAAD//4AAAB+effPA+AAAH//4AAAf+P8PAfAPv+B94B/h/h/+f4f+P/Hvj/74B/x8B98B/h/4A8+f4/+f/3/H374AAAP/+AAAAPjz754PgAAAP/8AAAD75/h4D4B9/4PPAP8P8P/z/D/h/888f/fAP8PgPvgP8P/AHnz/H/j/+/4+/fAAAA//AAAAD8effPB8AAAA//AAAAfPPAPAfAPv/B54B8B4B7+eAe8PPnnjz74B8B8B98B8B/4A8+eA+8ff3wH374AAAD/4AAAA/Dz754PgAAAD/wAAAD554B4D559/8P/gPgPAPfzwD3x58/8effHvgPgPvgPgPvAHnzwH3z7++A+ffAAAAf/AAAAPweffPD4AAAA//AAAAfPPAPAfPvvvj/8B8B4B7+eAe+PPv/zz5598B8B98B8B98A8+eA++ff3wHz74AAAH/4AAAD8D7754fAAAAH/4AAAD/5/5/775998f/gPgP/PPz/zzx/9/+efPvv/P/Pv/v/PvgH/z/33z5+/+//fAAAA//gAAAf+ffffD4AAAA//AAAAf/P/P/f/Pvnz/8B8B/55+f+efP/v/zz5/9/9/99/9/998A/+f++efP3/z/z4AAAHz8AAAD/7/7/4fAAAAPz8AAAD/x/5/5/598+eHgPgP/PPz/zz5/54eefP/P/v/vv/v/vnwH/j/3z75+/+f+fAAAB8HgAAAf/P+P+HwAAAB8PgAAAf8P/P/H+Pvj7w+B8B/54+f+efP+PDzz4/x/9/99/9/98+A/4f++ffP3/x/j4AAAPAeAAAD/4/g/w+AAAAOAcAAAD8B/5/4PB48eeHgHAP/PHz/zx5+B4eePB4H/H/nH/n/HDgH4D/zx548f+DwOAAABgBwAAAf/D4B4HgAAADgBwAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYACAAAAAAAAAAAAAAAQAGAAAAAAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  };
  const SOON = { // YAKINDA * BINNENKORT * BIENTÔT * COMING SOON *
    width: 664, head: 85.2, direction: -1,
    bits: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAD+AAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAe8AAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAB48PA8PPPjz+APgAAAAHAAAAA/AeeHnx5/58eeHh8H8D/4AAAAOAAAAB+A4/88OP/g8H/wAAAAOAAAAAeAPB4PHnh4PAAPAHgDwfHgAAAA4AAAAHz5+D598+PP+A+AAAAAeAAAAH/j58+fHn/nx58+f4f8f/wAAAA8AAAAP/H3/359/+P8f/gAAAB4AAAAH+D/Hw++fPj/AD/B/g/x8eAAAADwAAAAfPH4Pvnz48/8H4AAAAB4AAAAf/Pnz58ef+fHn3x/x/5//AAAADwAAAA/+ff/fn3/5/5/+AAAAHgAAAA/8f+fn758+f+Af+P/H/n54AAAAPAAAAB98fg++fPzz/4fwAAAAPgAAAB/8+fvn55/5+effP/n/3/8AAAAfAAAAD/59/9+ff/v/n/4AAAAfAAAAD/7/5+/vn75/8B/5/8/+fngAAAB8AAAAD3x/D7x8/PP/h/AAAAA/AAAAH/75++fnnwH5594++f/B8AAAAB8AAAAP/n34H98Pw++D8AAAAD8AAAAfvvv3/++fvn3wH333z75+eAAAAH4AAAAPeP8P/Hz88++H8AAAAD8AAAAfPvn75+efAfnn/jx548HwAAAAP4AAAA+fffAf3weD58PgAAAAPwAAAB8++ff/75+++fAeffPvn394AAAAfgAAAA/4/w/4fP7z54/wAAD////AAB8++fvn958B/ef8PHnjwfAAAH///8AAD5598B/fB4Pnw+AAAP///8AAHxz59//vn7758B998++ff3gAAf///4AAB/j/D/h8/vPnj/AAAD///wAAHz75/+f3nwH95/w8eefB8AAAP///gAAPvn3wH98Hg+fD4AAAP///AAAfAPn3/++f/vgAH4Hz759/eAAAf//+AAAH8P8P+Hz/8+eP+AAAH//+AAAf/Pn/5/+f4f/n/Dx5/8HwAAAP//8AAA/+ff8f/weD58PgAAAf//4AAB8A+ff/75/++AAfwfPvn3/4AAA///wAAAfw/4/4fP/z5494AAAP//wAAB/4+f/n/5/h/+f8PHn/wfAAAAf//AAAD/x9/x//B4Pnw+AAAA///AAAHwD599vvn/778A/h8++ff/gAAB//+AAAA/H3j/h8//Pnj3gAAAP/8AAAH/z5/+f/n+H/5/w8ef+B8AAAA//4AAAP/n3/H/8Hg+fD4AAAA//wAAAfAPn30++f/vvwB/Hz759/+AAAB//gAAAD4eeP+Hz/8+efeAAAAf/gAAAf/vn/5/+f4f/n/Dx5/wHwAAAA//AAAA++ff8f/weD58PgAAAB/+AAAB8A+ffD75/++/AD+fPvn3/4AAAD/8AAAAPh54/8fPfz5558AAAA/8AAAB8++e/nv58B7+f+PHnvgfAAAAD/4AAAD5998B9/B4Pnw+AAAAD/wAAAHwD598Pvnv758AD98++ff/gAAAH/gAAAA+H/z/x89/Pnn/wAAAH/4AAAHz757+e/nwHv5/48ee+B8AAAAP/gAAAPn33wH38Hg+fD4AAAAf/gAAAfPPn3w++e/vnwHn3z7599+AAAA//AAAAD4//Pvnzz8++f/AAAAf/gAAAfPvnn55+fAefn3zx554HwAAAA//AAAA+fffAffweD58PgAAAB/+AAAB8++ffD757++fAeffPvn334AAAD/8AAAAPj/8++fPPz/5/8AAAB/+AAAB/++efnn5/55+ffPvnnwfAAAAH/8AAAD/99/99/B4Pvg+AAAAH/4AAAD77798Pvnn598B9998++ffgAAAP/wAAAA+P/z7588/P/v/wAAAPz8AAAH/755+efn/nn598/+efB8AAAAfnwAAAP/n3/3z8Hg/+D4AAAA/PwAAAP/P/nw++efn/wH/3/z/59+AAAB+fgAAAD48PPn3zz8/8+PgAAA+HwAAAf/Pnn55+f+efnz5/x58HwAAAB4PgAAA/+ff/fPweB/4PgAAAD4fAAAA/8f+fD755+f+AP+P/H/nz4AAAHw+AAAAPjw++ffPHz/j4+AAADgHAAAB/4+ePnj5/54+fPj+HjwfAAAAPAeAAAD/x9/98/B4D/A+AAAAOAcAAAB/g/x8Pvnj4/wA/wf4P8fPgAAAcA4AAAAAPDzw888fPwPBwAAAcAOAAAD8B54+ePn/nj54eHgePA4AAAA4AYAAAH4Dj/zh4HgDwB4AAABwA4AAAB4A8DgccePg8AA8AeAPA4eAAADgBwAAAAAAAAAAAAAAAAAAAABAAYAAAAAAAAAAAAAAAAAAAAAAAAAAACAAwAAAAAAAAAAAAAAAAAAAAGAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAIADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  };

  const canvas = document.getElementById('scarf');
  const ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ratio = () => Math.min(devicePixelRatio || 1, 2);
  let width = 0, height = 0, scarfHeight = 0, bands = [], last = 0, time = 0, frame = 0;

  function knit(scarf, stitch) {
    const bytes = Uint8Array.from(atob(scarf.bits), (c) => c.charCodeAt(0));
    const unit = Math.min(stitch * ratio(), SPRITE_LIMIT / scarf.width);
    const period = Math.round(scarf.width * unit);
    const sprite = document.createElement('canvas');
    sprite.width = period + 16;
    sprite.height = Math.round(ROWS * unit);
    const s = sprite.getContext('2d');
    s.fillStyle = '#040B1E';
    s.fillRect(0, 0, sprite.width, sprite.height);
    s.lineCap = 'round';
    s.lineWidth = unit * .46;
    // One path per colour: far faster than one per stitch.
    const paths = { '#FFD400': new Path2D(), '#F5CB00': new Path2D(), '#12296A': new Path2D(), '#0E225A': new Path2D() };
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

  function tick(now) {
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

  new ResizeObserver(layout).observe(canvas);
  layout();
  start();
  calm.addEventListener('change', start);
})();
