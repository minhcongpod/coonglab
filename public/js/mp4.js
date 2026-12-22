// Ghép các khung H.264 đã nén sẵn thành file MP4 (không tiếng). Không nén lại nên xong ngay và giữ đúng nhịp từng khung.
// clips: [{ w, h, desc: Uint8Array (avcC), color, chunks: [{ data: Uint8Array, key, dur (micro giây) }] }]
const SCALE = 90000;
const u8 = (...a) => Uint8Array.from(a);
const u16 = (v) => u8(v >> 8 & 255, v & 255);
const u32 = (...a) => { const o = new Uint8Array(a.length * 4), d = new DataView(o.buffer); a.forEach((v, i) => d.setUint32(i * 4, v)); return o; };
const str = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
function join(parts) {
  const o = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  parts.forEach((p) => { o.set(p, i); i += p.length; });
  return o;
}
const box = (type, ...parts) => { const b = join(parts); return join([u32(b.length + 8), str(type), b]); };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

function colr(c) {
  const P = { bt709: 1, bt470bg: 5, smpte170m: 6 }[c && c.primaries];
  const T = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }[c && c.transfer];
  const M = { bt709: 1, bt470bg: 5, smpte170m: 6 }[c && c.matrix];
  if (!P || !T || !M) return new Uint8Array(0);
  return box('colr', str('nclx'), u16(P), u16(T), u16(M), u8(c.fullRange ? 128 : 0));
}

export function muxMp4(clips) {
  const { w, h } = clips[0];
  const descs = [];
  const sizes = [], durs = [], keys = [], counts = [], descOf = [];
  let n = 0;
  clips.forEach((c) => {
    let k = descs.findIndex((d) => same(d.desc, c.desc));
    if (k < 0) k = descs.push(c) - 1;
    descOf.push(k + 1);
    counts.push(c.chunks.length);
    c.chunks.forEach((s) => { n++; sizes.push(s.data.length); durs.push(Math.max(1, Math.round(s.dur * SCALE / 1e6))); if (s.key) keys.push(n); });
  });
  const total = durs.reduce((a, d) => a + d, 0);
  const stts = [];
  durs.forEach((d) => { const l = stts[stts.length - 1]; if (l && l[1] === d) l[0]++; else stts.push([1, d]); });
  const entry = (c) => box('avc1', new Uint8Array(6), u16(1), new Uint8Array(16), u16(w), u16(h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24), u16(0xffff), box('avcC', c.desc), colr(c.color));
  const moov = (offs) => box('moov',
    box('mvhd', u32(0, 0, 0, SCALE, total, 0x10000), u16(0x100), new Uint8Array(10), MATRIX, new Uint8Array(24), u32(2)),
    box('trak',
      box('tkhd', u32(3, 0, 0, 1, 0, total, 0, 0, 0, 0), MATRIX, u32(w * 65536, h * 65536)),
      box('mdia',
        box('mdhd', u32(0, 0, 0, SCALE, total), u16(0x55c4), u16(0)),
        box('hdlr', u32(0, 0), str('vide'), u32(0, 0, 0), str('CoongLab\0')),
        box('minf',
          box('vmhd', u32(1, 0, 0)),
          box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
          box('stbl',
            box('stsd', u32(0, descs.length), ...descs.map(entry)),
            box('stts', u32(0, stts.length, ...stts.flat())),
            box('stss', u32(0, keys.length, ...keys)),
            box('stsc', u32(0, clips.length, ...clips.flatMap((c, i) => [i + 1, counts[i], descOf[i]]))),
            box('stsz', u32(0, 0, sizes.length, ...sizes)),
            box('stco', u32(0, offs.length, ...offs)))))));
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
  const head = ftyp.length + moov(clips.map(() => 0)).length + 8;
  const offs = [];
  let at = head;
  clips.forEach((c) => { offs.push(at); at += c.chunks.reduce((a, s) => a + s.data.length, 0); });
  return new Blob([ftyp, moov(offs), u32(at - head + 8), str('mdat'), ...clips.flatMap((c) => c.chunks.map((s) => s.data))], { type: 'video/mp4' });
}
