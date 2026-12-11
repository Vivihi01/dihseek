/* Builds small animated GIFs used by the chat GIF picker. */
const fs = require('fs');
const path = require('path');

const W = 48;
const H = 48;

function packCodes(codes, width) {
  const bytes = [];
  let acc = 0;
  let bits = 0;
  for (const code of codes) {
    acc |= code << bits;
    bits += width;
    while (bits >= 8) {
      bytes.push(acc & 0xff);
      acc >>>= 8;
      bits -= 8;
    }
  }
  if (bits > 0) bytes.push(acc & 0xff);
  return bytes;
}

function lzwBytes(pixels) {
  // Clear the dictionary every 100 pixels so 9-bit codes stay valid, but keep
  // the bitstream continuous across chunks — GIF LZW does not re-align bytes.
  const codes = [];
  for (let i = 0; i < pixels.length; i += 100) {
    codes.push(256, ...pixels.slice(i, i + 100));
  }
  codes.push(257);
  return packCodes(codes, 9);
}

function subBlocks(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length; i += 255) {
    const slice = bytes.slice(i, i + 255);
    out.push(Buffer.from([slice.length]), Buffer.from(slice));
  }
  out.push(Buffer.from([0]));
  return Buffer.concat(out);
}

function hex(c) {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}

function buildGif(file, paletteHex, frames, delay = 8) {
  const parts = [];
  parts.push(Buffer.from('GIF89a'));
  parts.push(Buffer.from([W, 0, H, 0, 0xf7, 0, 0]));

  const table = Buffer.alloc(256 * 3);
  paletteHex.forEach((c, i) => {
    const [r, g, b] = hex(c);
    table[i * 3] = r;
    table[i * 3 + 1] = g;
    table[i * 3 + 2] = b;
  });
  parts.push(table);

  // Loop forever.
  parts.push(Buffer.from([0x21, 0xff, 0x0b]));
  parts.push(Buffer.from('NETSCAPE2.0', 'ascii'));
  parts.push(Buffer.from([0x03, 0x01, 0x00, 0x00, 0x00]));

  for (const pixels of frames) {
    parts.push(Buffer.from([0x21, 0xf9, 0x04, 0x04, delay, 0x00, 0x00, 0x00]));
    parts.push(Buffer.from([0x2c, 0, 0, 0, 0, W, 0, H, 0, 0x00]));
    parts.push(Buffer.from([8]));
    parts.push(subBlocks(lzwBytes(pixels)));
  }

  parts.push(Buffer.from([0x3b]));
  const outPath = path.join(__dirname, '..', 'src', 'assets', 'gifs', file);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.concat(parts));
  console.log('wrote', outPath, fs.statSync(outPath).size, 'bytes');
}

/* fire: rising flame gradient with flicker */
{
  const pal = ['#120404', '#4a0b06', '#9e1c07', '#e8490c', '#ff9d1f', '#ffe38a', '#fff7d6', '#2a0503'];
  const frames = [];
  for (let f = 0; f < 8; f++) {
    const pixels = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const flicker = Math.sin((x * 1.7 + y * 0.8 + f * 1.9) * 0.9) * 0.5 + 0.5;
        const height = 1 - y / H;
        const v = height * 7 + flicker * 1.5 + Math.sin(x * 0.4 + f) * 0.8;
        const idx = Math.max(0, Math.min(6, Math.floor(v - 0.6)));
        pixels.push(idx);
      }
    }
    frames.push(pixels);
  }
  buildGif('fire.gif', pal, frames, 7);
}

/* wave: cyan sine bands rolling sideways */
{
  const pal = ['#03121f', '#053b5e', '#0a6f9e', '#16a7c7', '#55e0e8', '#b9fbff', '#0a2a44', '#041c30'];
  const frames = [];
  for (let f = 0; f < 8; f++) {
    const pixels = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const wave = Math.sin((x + f * 4) * 0.22 + y * 0.32) * 2.2 + Math.sin((x * 0.5 - f * 3) * 0.12) * 1.2;
        const band = Math.max(0, Math.min(5, Math.floor(wave + 2.8)));
        pixels.push(band);
      }
    }
    frames.push(pixels);
  }
  buildGif('wave.gif', pal, frames, 9);
}

/* stars: twinkling purple sky */
{
  const pal = ['#0a0618', '#1d1040', '#3b1b72', '#6b2fb0', '#b06fe8', '#f4d4ff', '#26124f', '#120a28'];
  const frames = [];
  for (let f = 0; f < 8; f++) {
    const pixels = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const star = Math.sin((x * 12.9898 + y * 78.233 + f * 37.719) * 0.7) * 43758.5453;
        const noise = star - Math.floor(star);
        let idx = 1 + Math.floor((Math.sin(x * 0.2 + y * 0.15) * 0.5 + 0.5) * 2);
        if (noise > 0.955) idx = 4 + Math.floor(noise * 3) % 2;
        else if (noise > 0.9) idx = 3;
        pixels.push(Math.min(5, idx));
      }
    }
    frames.push(pixels);
  }
  buildGif('stars.gif', pal, frames, 11);
}

/* mint: diagonal mint stripes scrolling */
{
  const pal = ['#05130f', '#0b3d2e', '#127a55', '#22b07c', '#66e3ad', '#d7ffee', '#0a2b20', '#03100c'];
  const frames = [];
  for (let f = 0; f < 8; f++) {
    const pixels = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = (x + y + f * 6) % 24;
        const band = d < 4 ? 5 : d < 9 ? 4 : d < 14 ? 3 : d < 19 ? 2 : 1;
        pixels.push(band);
      }
    }
    frames.push(pixels);
  }
  buildGif('mint.gif', pal, frames, 8);
}
