// A plain one-colour PNG (the apps' launch screen when the Studio.grane intro is on: #0E1330, the intro's background).
//   node studio-kit/tools/solid-png.mjs '#0E1330' out.png [size]
import fs from 'node:fs';
import zlib from 'node:zlib';
const [hex = '#0E1330', out = 'solid.png', size = '64'] = process.argv.slice(2);
const n = Math.max(1, parseInt(size, 10) || 64), h = hex.replace('#', '');
const rgb = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const crcT = Array.from({ length: 256 }, (_, k) => { let c = k; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 2;
const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(n).fill(rgb).flat())]);
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(Array(n).fill(row)))), chunk('IEND', Buffer.alloc(0))]);
fs.writeFileSync(out, png);
