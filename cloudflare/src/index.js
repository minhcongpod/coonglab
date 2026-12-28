// Tủ giữ ảnh 24 giờ của Coong Lab, chạy trên Cloudflare Workers + KV (gói Free).
//   PUT /{12 số}/{file}   app gửi file lên      GET /{12 số}/{file}   người có link lấy file về
//   file: m (danh sách, JSON) · s (ảnh ghép) · c (clip) · số thứ tự (ảnh lẻ). KV tự xoá sau 24 giờ.
// Không có đường nào để liệt kê, sửa danh sách hay xoá file.
const DAY = 86400, MB = 1024 * 1024;
const APP = /^https:\/\/coonglab(--[\w-]+)?\.(web\.app|firebaseapp\.com)$|^http:\/\/localhost(:\d+)?$/;
const PATH = /^\/(\d{12})\/(m|s|c|\d{1,2})$/;

// Loại file và cỡ lớn nhất cho từng tên (KV nhận tối đa 25 MB một file)
const rule = (f) => (f === 'm' ? [/^application\/json\b/, 20 * 1024] : f === 'c' ? [/^video\/(mp4|webm)\b/, 25 * MB] : [/^image\/jpeg$/, 12 * MB]);

export default {
  async fetch(req, env) {
    const from = req.headers.get('Origin') || '', ours = APP.test(from);
    const head = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', Vary: 'Origin' };
    if (ours) head['Access-Control-Allow-Origin'] = from;
    const say = (status, body = null, more) => new Response(body, { status, headers: { ...head, ...more } });

    if (req.method === 'OPTIONS') return say(ours ? 204 : 403, null, { 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' });
    const at = PATH.exec(new URL(req.url).pathname);
    if (!at) return say(404);
    const key = `${at[1]}/${at[2]}`;

    if (req.method === 'GET') {
      const { value, metadata } = await env.ANH.getWithMetadata(key, { type: 'stream' });
      return value ? say(200, value, { 'Content-Type': metadata?.type || 'application/octet-stream' }) : say(404);
    }
    if (req.method !== 'PUT') return say(405);
    if (!ours) return say(403);
    const type = (req.headers.get('Content-Type') || '').toLowerCase(), [okType, max] = rule(at[2]);
    if (!okType.test(type)) return say(415);
    if (+req.headers.get('Content-Length') > max) return say(413);
    const data = await req.arrayBuffer();
    if (!data.byteLength || data.byteLength > max) return say(413);
    try {
      await env.ANH.put(key, data, { expirationTtl: DAY, metadata: { type } });
    } catch (e) {
      console.log('kv', e.message); // hết 1.000 lượt ghi trong ngày hoặc đầy 1 GB
      return say(507);
    }
    return say(201);
  },
};
