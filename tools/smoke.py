# Chạy thử toàn bộ luồng bằng Chromium không giao diện, camera giả. Sai chỗ nào in ra HỎNG chỗ đó.
#   node tools/serve.js &  rồi  python3 tools/smoke.py [url]
# Cần: pip install playwright pillow. Đoạn clip cần Google Chrome thật (CHROME=/đường/dẫn/chrome).
import asyncio, glob, io, json, os, re, sys, tempfile
import base64
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8123/'
JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/js/')
CHROME = os.environ.get('CHROME') or next((p for p in ('/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(p)), None)
CAMERA = """
window.__denied = %s; window.__tracks = [];
navigator.mediaDevices.getUserMedia = async () => {
  if (window.__denied) throw new DOMException('x', 'NotAllowedError');
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1440;
  const x = c.getContext('2d'), t0 = performance.now();
  setInterval(() => { const t = (performance.now() - t0) / 1000; x.fillStyle = `hsl(${t * 40 %% 360} 60%% 45%%)`; x.fillRect(0, 0, 1080, 1440); x.fillStyle = '#fff'; x.fillRect(t * 300 %% 1080, 900, 160, 160); }, 33);
  const s = c.captureStream(30), tr = s.getVideoTracks()[0];
  tr.getSettings = () => ({ facingMode: 'user' });
  window.__tracks.push(tr);
  return s;
};
"""
STATE = "import('/js/state.js').then(({ S }) => ({ anh: S.slots.filter((s) => s && s.photo).length, clip: S.slots.filter((s) => s && s.clip).length, view: S.view, tpl: S.tpl }))"
bad = []

def check(name, ok, got=''):
    print(('đạt  ' if ok else 'HỎNG ') + name, '' if ok else got)
    if not ok: bad.append(name)

def frame(path):  # khung 2 ô trong suốt, bố cục riêng
    im = Image.new('RGBA', (1200, 1800), (200, 30, 60, 255)); d = ImageDraw.Draw(im)
    for y in (100, 950): d.rectangle((150, y, 1050, y + 700), fill=(0, 0, 0, 0))
    im.save(path)

async def page(b, js='', denied='false', w=390, h=844, share=False):
    c = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, permissions=['camera'], accept_downloads=True)
    if share:  # link và mã QR cũng đang cất (SHARE trong share.js)
        async def on2(r): f = await r.fetch(); await r.fulfill(response=f, body=(await f.text()).replace('SHARE = false', 'SHARE = true'))
        await c.route('**/js/share.js', on2)
    g = await c.new_page()
    g.errs = []
    g.on('pageerror', lambda e: g.errs.append(str(e)))
    g.on('console', lambda m: re.match(r'\[(chụp|clip|lưu|chọn ảnh)\]', m.text) and g.errs.append(m.text))
    await g.add_init_script(CAMERA % denied + js)
    await g.goto(URL); await g.wait_for_timeout(1500)
    return c, g
async def pick(g, click, path):
    async with g.expect_file_chooser() as fc: await click
    await (await fc.value).set_files(path)
async def until(g, n):  # chờ đủ n ảnh
    for _ in range(120):
        if (await g.evaluate(STATE))['anh'] >= n: break
        await g.wait_for_timeout(250)
    await g.wait_for_timeout(700)
async def save(g):
    async with g.expect_download(timeout=90000) as d: await g.click('[data-a=save]')
    f = await d.value
    return f.suggested_filename, open(await f.path(), 'rb').read()
async def shoot_by_hand(g):
    while 'on' in (await g.get_attribute('[data-a=timer]', 'class')).split(): await g.click('[data-a=timer]')

def dai_mp4(d):  # số giây của file mp4
    i = d.index(b'mvhd') + 4; o, n = (20, 8) if d[i] else (12, 4); return int.from_bytes(d[i + o + 4:i + o + 4 + n], 'big') / int.from_bytes(d[i + o:i + o + 4], 'big')


async def cat_clip(g, ten, luu=True):  # đang xem clip: kéo hai tay nắm, lưu ra đúng đoạn đã cắt, kéo trả lại thì nguyên cả clip
    await g.wait_for_function("document.querySelector('.cut') && !document.querySelector('.cut').classList.contains('wait')", timeout=60000)
    check(f'{ten}: có thanh cắt', await g.locator('.cut').is_visible())
    d = await g.evaluate("+document.querySelector('.cut-h.r').getAttribute('aria-valuemax')"); r = await g.locator('.cut-in').bounding_box(); y = r['y'] + r['height'] / 2; px = r['width'] / d
    async def keo(tu, den):
        await g.mouse.move(tu, y); await g.mouse.down(); await g.mouse.move((tu + den) / 2, y, steps=4); await g.mouse.move(den, y, steps=4); await g.mouse.up(); await g.wait_for_timeout(300)
    gio = "[...document.querySelectorAll('.cut-h')].map((h) => +h.getAttribute('aria-valuenow'))"
    x0, x1 = r['x'], r['x'] + r['width']; await keo(x0 - 6, x0 - 6 + 3.4 * px); await keo(x1 + 6, x1 + 6 - 2.2 * px); a, b = await g.evaluate(gio)
    check(f'{ten}: kéo hai tay nắm thì cắt hai đầu', abs(a - 3.4) < .15 and abs(d - b - 2.2) < .15 and await g.evaluate("document.querySelector('.cut').classList.contains('on')"), (a, b, d))
    if luu:
        name, data = await save(g); await g.wait_for_timeout(300); check(f'{ten}: lưu đúng đoạn đã cắt', abs(dai_mp4(data) - (b - a)) < .12, (dai_mp4(data), b - a)); open('/tmp/cat.mp4', 'wb').write(data)
        await g.evaluate("document.querySelectorAll('.pop, .done, .sheet').forEach((e) => e.click())"); await g.wait_for_timeout(2500)
    await keo(x0 + a * px - 6, x1); a2, _ = await g.evaluate(gio); check(f'{ten}: còn ít nhất 1 giây', abs(b - a2 - 1) < .06, (a2, b))
    await keo(x0 + a2 * px - 6, x0 - 40); await keo(x0 + b * px + 6, x1 + 40); check(f'{ten}: kéo ra hết thì về cả clip', await g.evaluate(gio) == [0, d] and not await g.evaluate("document.querySelector('.cut').classList.contains('on')"))


async def flow_camera(b):  # chụp tự động, chụp lại, chữ, bộ lọc, lưu, bộ mới
    c, g = await page(b)
    check('có nút tải khung, chưa có khung nào thì không có tab Của bạn', await g.locator('[data-act=up]:visible').count() == 1 and await g.locator('[data-cat=mine]').count() == 0)
    for tab, n in (('new', 10), ('newyear', 13), ('retro', 5), ('postcard', 4), ('dog', 3), ('1', 15), ('2', 11), ('4', 12), ('6', 17)):
        await g.click(f'[data-cat="{tab}"]'); await g.wait_for_timeout(300); check(f'tab {tab}: {n} khung', await g.locator('.hm-it').count() == n)
    await c.close(); c, g = await page(b) # mở lại từ đầu: đã xem tab 6 ảnh thì danh sách ô còn dài 6
    await g.click('[data-cat=newyear]')
    await g.click('[data-tpl=ny-1-4]'); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1800)
    await g.click('[data-a=shoot]'); await until(g, 4); s = await g.evaluate(STATE)
    check('hẹn giờ: tự chụp đủ 4 ô, có clip', s['anh'] == 4 and s['clip'] == 4, s)
    whole = "document.querySelector('.camx').classList.contains('whole')"
    check('đủ ảnh thì thu ra cả khung', await g.evaluate(whole))
    check('đủ ảnh thì có dòng nhắc chụp lại', await g.locator('.cx-main .cx-again').is_visible() and await g.inner_text('.cx-main .cx-again') == 'Chưa ưng? Chạm từng ô để chụp lại')
    await g.click('[data-slot="2"]'); await g.wait_for_timeout(700)
    check('chạm ảnh 3: phóng lại vào ô đó', not await g.evaluate(whole) and await g.evaluate("(() => { const a = document.querySelector('.cx-vf').getBoundingClientRect(), b = document.querySelector('[data-slot=\"2\"]').getBoundingClientRect(); return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 2 && a.width > 300; })()"))
    await g.wait_for_timeout(1500); check('chạm ô thì chưa đếm, chờ bấm chụp', not await g.locator('.cx-count').is_visible()); await g.click('[data-a=shoot]'); await g.wait_for_timeout(600); check('bấm chụp thì mới đếm', await g.locator('.cx-count').is_visible())
    await g.click('[data-a=shoot]'); await g.wait_for_timeout(700)
    check('đang đếm chụp lại mà bấm nút chụp: dừng, về cả khung', await g.evaluate(whole) and (await g.evaluate(STATE))['anh'] == 4 and not await g.locator('.cx-count').is_visible())
    await g.click('[data-slot="0"]'); await g.wait_for_timeout(700); await g.click('[data-k=eye]')
    check('bộ lọc Mắt chỉ chỉnh to lên', await g.evaluate("document.querySelector('.cx-rule b').textContent === '0' && window.CoongBeauty.PARAMS.find((p) => p.key === 'eye').min === 0"))
    await g.evaluate("document.querySelector('.cx-board').click()"); await g.wait_for_timeout(700); check('chạm ra ngoài ô thì về cả khung', await g.evaluate(whole))
    first = "import('/js/state.js').then(({ S }) => S.slots[0].photo.id)"
    old = await g.evaluate(first)
    await g.click('[data-slot="0"]'); await g.wait_for_timeout(700); await g.click('[data-a=shoot]'); await g.wait_for_timeout(6500)
    check('chạm ô 1 rồi bấm chụp: đếm và chụp lại, xong về cả khung', await g.evaluate(first) != old and await g.evaluate(whole))
    kho = "import('/js/state.js').then(({ S }) => ({ kho: S.shots.map((s) => s.photo.id), o: S.slots.map((s) => s.photo && s.photo.id) }))"
    k = await g.evaluate(kho); check('ảnh cũ vẫn trong kho', len(k['kho']) == 5 and old in k['kho'], k)
    await g.wait_for_timeout(1200); check('chồng ảnh có số đếm', await g.locator('.cx-left em').inner_text() == '5')
    cao = "document.querySelector('.cx-main').clientHeight"; h0 = await g.evaluate(cao); await g.click('[data-a=frame]'); await g.wait_for_timeout(200); h1 = await g.evaluate(cao); await g.click('[data-a=framok]'); await g.wait_for_timeout(500)
    await g.click('[data-a=kho]'); await g.wait_for_timeout(700); check('đủ ảnh thì khung to hơn lúc mở bảng khung, mở kho thì khung đứng yên', h0 > h1 and h0 == await g.evaluate(cao), (h0, h1)); await g.click('[data-slot="1"]'); await g.click('.cx-kho button:nth-child(1)'); k = await g.evaluate(kho)
    check('kho: đặt ảnh cũ vào ô 2', k['o'][1] == old, k)
    await g.evaluate("import('/js/state.js').then(({ S }) => { window.__old = S.shots[0].photo; })"); await g.click('[data-a=del]'); await g.click('[data-v="1"]'); await g.wait_for_timeout(400); k = await g.evaluate(kho)
    check('kho: xoá ảnh, ô 2 lấy lại ảnh trước', len(k['kho']) == 4 and all(k['o']) and len(set(k['o'])) == 4, k)
    check('ảnh đã xoá trả bộ nhớ', await g.evaluate('(__old.hd.cv ? __old.hd.cv.width : 0) + __old.preview.width') == 0)
    await g.click('[data-a=khok]'); await g.wait_for_timeout(500)
    for _ in range(5): await g.click('[data-slot="3"]'); await g.wait_for_timeout(700); await g.click('[data-a=shoot]'); await g.wait_for_timeout(7200)
    k = await g.evaluate(kho); await g.wait_for_timeout(1500); await g.click('[data-a=khok]'); await g.wait_for_timeout(600); await g.click('[data-a=shoot]'); await g.wait_for_timeout(1500)
    check('đủ 9 ảnh: kho tự mở, đóng rồi bấm chụp thì mở lại, không chụp thêm', len(k['kho']) == 9 and len((await g.evaluate(kho))['kho']) == 9 and await g.evaluate("document.querySelector('.camx').classList.contains('khom')"), k)
    await g.click('[data-a=khok]'); await g.wait_for_timeout(600); await g.click('[data-a=export]'); await g.wait_for_timeout(1500)
    check('trang Xuất tắt hẳn camera', await g.evaluate("__tracks.every((t) => t.readyState === 'ended')"))
    check('trang Xuất chỉ còn nút lưu', await g.evaluate("[...document.querySelectorAll('.xp-act button')].filter((e) => e.offsetWidth).map((e) => e.dataset.a).join()") == 'save')
    cho = "['canvas', '.cut', '.xp-it', '[data-a=save]'].map((q) => { const e = document.querySelector(q === 'canvas' ? '.xp-view > :is(canvas, video)' : q), b = e ? e.getBoundingClientRect() : { top: 0, bottom: 0 }, z = innerWidth / 390; return [b.top, b.bottom].map((v) => Math.round(v / z)); })"; a = await g.evaluate(cho)
    check('ảnh ghép, dải chọn, nút lưu đúng chỗ như Figma 734:4723', a[0] == [100, 637] and a[2] == [708, 760] and a[3] == [776, 828], a)
    if CHROME:
        await g.click('.xp-it.k-clip'); await g.wait_for_function("!document.querySelector('.cut').classList.contains('wait')", timeout=60000); await g.wait_for_timeout(500); d = await g.evaluate(cho); check('clip: thanh cắt nằm trên dải chọn, dải chọn đứng yên', d[1] == [652, 692] and d[2:] == a[2:] and d[0][0] > 100 and d[0][1] < 640, d); await g.screenshot(path='/tmp/xp_clip.png'); await g.click('.xp-it.k-sheet'); await g.wait_for_timeout(300); await g.screenshot(path='/tmp/xp_sheet.png')
    name, data = await save(g); im = Image.open(io.BytesIO(data))
    check('lưu ảnh ghép 1200 × 1800', im.size == (1200, 1800), (name, im.size))
    await g.click('.xp-it.k-one'); name, data = await save(g); size = Image.open(io.BytesIO(data)).size
    check('lưu ảnh lẻ đủ nét', 'anh1' in name and min(size) > 1000, (name, size))
    if CHROME:
        await g.click('.xp-it.k-clip'); name, data = await save(g); check('lưu clip', name.endswith('.mp4') and len(data) > 100000, (name, len(data)))
        dai = dai_mp4(data); so = await g.evaluate("import('/js/state.js').then(({ S }) => S.shots.length)"); check('clip có hậu trường của mọi ảnh trong kho', so == 9 and 17.8 < dai < 18.8, (so, dai))
        await cat_clip(g, 'điện thoại')
    check('trang Xuất không còn nút Mới, có nút QR, điện thoại không có nút In', await g.locator('[data-a=qr]').count() == 1 and await g.locator('.xp-top [data-a=new]').count() == 0 and not await g.locator('[data-a=print]').is_visible())
    await g.click('.xp-top [data-home]'); await g.click('[data-v=""]'); check('bấm logo ở trang Xuất: có hỏi, Ở lại thì ảnh còn nguyên', (await g.evaluate(STATE))['view'] == 'export' and (await g.evaluate(STATE))['anh'] == 4)
    await g.click('.xp-top [data-a=back]'); await g.wait_for_timeout(1200); await g.click('.camx [data-a=back]'); await g.click('[data-v=leave]'); await g.wait_for_timeout(900); await g.click('.hm-top [data-home]:visible'); s = await g.evaluate(STATE)
    check('bỏ bộ ảnh: về trang chủ, hết ảnh', s['view'] == 'home' and s['anh'] == 0, s)
    check('không có lỗi', not g.errs, g.errs); await c.close()

async def flow_files(b, tmp):  # khung khách tải lên: nhiều file, file hỏng, ảnh nằm đúng ô, xoá
    c, g = await page(b)
    frame(f'{tmp}/khung.png'); Image.open(f'{tmp}/khung.png').resize((800, 1200)).save(f'{tmp}/khung hai.png')
    Image.new('RGBA', (1080, 1080), (0, 0, 0, 0)).save(f'{tmp}/vuong.png'); Image.new('RGB', (1200, 1800), (9, 90, 200)).save(f'{tmp}/kin.png'); open(f'{tmp}/hong.png', 'w').write('x')
    for ten in ('vuong', 'kin', 'hong'):
        await pick(g, g.click('[data-act=up]:visible'), f'{tmp}/{ten}.png'); await g.wait_for_selector('.scrim')
        check(f'file {ten}: báo chưa dùng được, không thêm khung', 'Chưa dùng được khung này' in await g.inner_text('.scrim') and await g.locator('[data-cat=mine]').count() == 0); await g.click('.scrim [data-v=""]')
    # ô rộng hơn bố cục mẫu một chút: phải lấy đúng ô thật, không hở viền; hình trang trí cắt ngang ô: vẫn tính là 4 ô
    im = Image.new('RGBA', (1200, 1800), (9, 9, 9, 255)); d = ImageDraw.Draw(im)
    for x, y in ((60, 60), (60, 720), (624, 60), (624, 720)): d.rectangle((x, y, x + 515, y + 640), fill=(0, 0, 0, 0))
    im.save(f'{tmp}/rong.png'); d.rectangle((60, 380, 575, 400), fill=(255, 0, 0, 255)); im.save(f'{tmp}/cat.png')
    im = Image.new('RGBA', (1200, 1800), (9, 9, 9, 255)); d = ImageDraw.Draw(im); [d.rectangle((60, y, 1140, y + 420), fill=(0, 0, 0, 0)) for y in (60, 500, 940)]; im.save(f'{tmp}/ba.png')
    im = Image.new('RGBA', (1200, 1800), (9, 9, 9, 255)); d = ImageDraw.Draw(im); [d.rectangle(o, fill=(0, 0, 0, 0)) for o in ((60, 60, 575, 700), (60, 720, 575, 1360), (624, 60, 1140, 480), (624, 500, 1140, 920), (624, 940, 1140, 1360))]; im.save(f'{tmp}/nam.png')
    o = await g.evaluate("""async (l) => { const { addFrame, removeFrame } = await import('/js/custom.js'), { resolveTemplate } = await import('/js/templates.js'); const ra = [];
      for (const b of l) { const id = await addFrame(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], 'a.png', { type: 'image/png' })); ra.push(resolveTemplate(id).slots.map((s) => [s.x, s.y, s.x + s.w, s.y + s.h])); await removeFrame(id); } return ra; }""", [base64.b64encode(open(f'{tmp}/{n}.png', 'rb').read()).decode() for n in ('rong', 'cat', 'ba', 'nam')])
    check('ô ảnh phủ kín ô thật, không hở viền', len(o[0]) == 4 and all(a[0] <= x and a[1] <= y and a[2] >= x + 515 and a[3] >= y + 640 for a, (x, y) in zip(o[0], ((60, 60), (60, 720), (624, 60), (624, 720)))), o[0])
    check('hình trang trí cắt ngang ô: vẫn ra 4 ô như cũ', o[1] == o[0], o[1]); check('khung 3 ô xếp sát nhau: ra đúng 3 ô', len(o[2]) == 3, o[2]); check('khung 2 ô trái 3 ô phải: ra đúng 5 ô', len(o[3]) == 5, o[3])
    await pick(g, g.click('[data-act=up]:visible'), [f'{tmp}/khung hai.png', f'{tmp}/kin.png', f'{tmp}/khung.png']); await g.wait_for_selector('.scrim'); s = await g.evaluate(STATE)
    check('tải 3 file, 1 file hỏng: thêm 2 khung, báo 1 khung', '1 khung chưa dùng được' in await g.inner_text('.scrim') and await g.locator('.hm-my').count() == 2, await g.inner_text('.scrim'))
    await g.click('.scrim [data-v=""]')
    check('mở tab Của bạn, chọn khung mới nhất, dò ra 2 ô', s['tpl'].startswith('mine-') and await g.inner_text('.hm-tab.on') == 'Của bạn' and await g.inner_text('.hm-my.on b') == 'khung' and await g.inner_text('.hm-bar small') == 'Của bạn · 2 ảnh', (s, await g.inner_text('.hm-bar small')))
    await g.evaluate("(async () => { const { putPhoto } = await import('/js/state.js'), { makePhoto } = await import('/js/photo.js'); ['rgb(220,60,60)', 'rgb(60,120,220)'].forEach((m, i) => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d'); x.fillStyle = m; x.fillRect(0, 0, 1600, 1200); putPhoto(i, makePhoto(c)); }); })()")
    await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1500)
    await g.click('[data-a=export]'); await g.wait_for_timeout(700); _, data = await save(g); im = Image.open(io.BytesIO(data)).convert('RGB')
    near = lambda p, q: all(abs(x - y) < 14 for x, y in zip(im.getpixel(p), q))
    check('ảnh nằm đúng ô của khung tự tải', near((600, 400), (220, 60, 60)) and near((600, 1300), (60, 120, 220)) and near((50, 50), (200, 30, 60)), [im.getpixel(p) for p in ((600, 400), (600, 1300), (50, 50))])
    await g.click('.xp-top [data-a=back]'); await g.wait_for_timeout(800); await g.click('.camx [data-a=back]'); await g.click('[data-v=leave]'); await g.wait_for_timeout(600)
    await g.reload(); await g.wait_for_timeout(1800); await g.click('[data-cat=mine]'); await g.wait_for_timeout(400)
    check('mở lại app vẫn còn 2 khung', await g.locator('.hm-my').count() == 2)
    await g.locator('.hm-my b', has_text='khung hai').click(); check('bấm vào tên cũng chọn khung', await g.inner_text('.hm-my.on b') == 'khung hai')
    await g.click('.hm-my.on [data-del]'); await g.click('.scrim [data-v=""]'); check('Giữ lại thì khung còn nguyên', await g.locator('.hm-my').count() == 2)
    await g.click('.hm-my.on [data-del]'); await g.click('.scrim [data-v="1"]'); await g.wait_for_timeout(400); check('xoá một khung, khung còn lại được chọn', await g.locator('.hm-my').count() == 1 and await g.inner_text('.hm-my.on b') == 'khung')
    await g.click('.hm-my [data-del]'); await g.click('.scrim [data-v="1"]'); await g.wait_for_timeout(400); s = await g.evaluate(STATE)
    check('xoá hết: mất tab Của bạn, về khung có sẵn', await g.locator('[data-cat=mine]').count() == 0 and not s['tpl'].startswith('mine-'), s)
    await g.reload(); await g.wait_for_timeout(1500); check('mở lại: khung đã xoá không quay lại', await g.locator('[data-cat=mine]').count() == 0)
    check('không có lỗi', not g.errs, g.errs); await c.close()

async def flow_edge(b):  # từ chối quyền, dừng hẹn giờ, máy không có WebCodecs, màn hình nhỏ và xoay ngang
    c, g = await page(b, denied='true')
    await g.click('[data-act=use]:visible'); await g.wait_for_timeout(800)
    check('từ chối quyền: hiện nút Cấp quyền', await g.locator('[data-a=allow]').inner_text() == 'Cấp quyền')
    await g.evaluate('window.__denied = false'); await g.click('[data-a=allow]'); await g.wait_for_timeout(1200)
    check('cấp quyền xong: có hình', await g.evaluate("document.querySelector('.cx-vf video').videoWidth > 0 && document.querySelector('.err').hidden"))
    await g.click('[data-a=shoot]'); await g.wait_for_timeout(1300); await g.click('[data-a=shoot]'); await g.wait_for_timeout(3500)
    check('bấm lần nữa thì dừng hẹn giờ', (await g.evaluate(STATE))['anh'] == 0 and await g.evaluate("document.querySelector('.cx-count').hidden"))
    await c.close()
    c, g = await page(b, js='delete window.VideoEncoder;')
    await g.click('[data-cat=newyear]'); await g.click('[data-tpl=ny-1-2]'); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(2500); await g.click('[data-a=shoot]'); await until(g, 2)
    r = await g.evaluate("import('/js/clip-plan.js').then(({ clipPlan }) => Array.from({ length: 9 }, (_, i) => [clipPlan(Array(i + 1).fill(5.2), i + 1).shots[0], clipPlan([0.8, 5], i + 1)]))")
    check('mỗi cảnh 5, 3, 2 giây theo số ảnh trong kho, thiếu hình thì lấy phần có', [round(x[0]) for x in r] == [5, 5, 3, 3, 2, 2, 2, 2, 2] and all(abs(x[1]['shots'][0] - .8) < .001 and x[1]['stack'] == .5 for x in r), r)
    s = await g.evaluate(STATE); check('không có WebCodecs: vẫn chụp và có clip', s['anh'] == 2 and s['clip'] == 2, s)
    await g.click('[data-a=export]'); await g.wait_for_timeout(800); await g.click('.xp-it.k-clip'); await g.wait_for_timeout(1500)
    check('xem trước clip dự phòng', await g.evaluate("(() => { const c = document.querySelector('.xp-view canvas'), d = c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data; return d[0] + d[1] + d[2] > 0; })()"))
    await cat_clip(g, 'dự phòng', luu=False)
    check('không có lỗi', not g.errs, g.errs); await c.close()
    for w, h in ((320, 568), (844, 390), (1280, 800)):
        c, g = await page(b, w=w, h=h)
        await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1500); await shoot_by_hand(g); await g.click('[data-a=shoot]'); await g.wait_for_timeout(900)
        nut = '[data-a=export]:visible'
        await g.evaluate("document.querySelector('[data-a=export]').click()"); await g.wait_for_timeout(300)
        check(f'màn hình {w} × {h}: thiếu ảnh thì chưa xuất được, có nhắc', (await g.evaluate(STATE))['view'] == 'camera' and 'mo' in await g.get_attribute(nut, 'class') and 'Còn 3 ô' in await g.inner_text('#toast'))
        for _ in range(3): await g.click('[data-a=shoot]'); await g.wait_for_timeout(1700)
        if w > 1000:
            await g.wait_for_timeout(900); hien = "['.cx-export', '.cx-shutter', '.cx-tools', '.cx-big', '.cx-kho'].map((k) => document.querySelector(k).offsetWidth > 0)"; het = [True, True, True, True, False]
            so = "import('/js/state.js').then(({ S }) => S.shots.length)"
            check('MacBook đủ ảnh: bảng trái giữ nguyên, không mở kho, không logo', await g.evaluate(hien) == het and not await g.locator('.cx-top .hm-logo').is_visible(), await g.evaluate(hien))
            xa = "document.querySelector('.camx').classList.contains('whole')"; await g.click('[data-slot="1"]'); await g.wait_for_timeout(1200); check('MacBook tắt hẹn giờ, chạm ô: mở camera ở ô đó, chưa chụp, bảng trái giữ nguyên', await g.evaluate(hien) == het and not await g.evaluate(xa) and await g.evaluate(so) == 4)
            await g.click('[data-a=shoot]'); await g.wait_for_timeout(1700); check('MacBook tắt hẹn giờ, bấm chụp: chụp ngay rồi về cả khung', await g.evaluate(so) == 5 and await g.evaluate(xa))
            await g.click('[data-a=timer]'); await g.click('.cx-big [data-cell="1"]'); await g.wait_for_timeout(700); await g.click('[data-a=shoot]'); await g.wait_for_timeout(500); check('hẹn giờ 5 giây: bấm chụp thì đếm từ 5', await g.inner_text('.cx-count') == '5')
            await g.click('[data-a=shoot]'); await g.wait_for_timeout(900); check('MacBook bấm nút chụp lúc đang đếm: dừng, giữ ảnh cũ', await g.evaluate(so) == 5 and await g.evaluate(xa))
        await g.click(nut); await g.wait_for_timeout(600)
        if w > 1000:
            check('MacBook: trang Xuất còn nút In và Lưu', await g.evaluate("[...document.querySelectorAll('.xp-act button')].filter((e) => e.offsetWidth).map((e) => e.dataset.a).join()") == 'print,save'); await g.screenshot(path='/tmp/xp_mac.png')
            await g.evaluate("window.__in = []; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.tagName === 'IFRAME') n.addEventListener('load', () => { n.contentWindow.print = () => { const i = n.contentDocument.images[0]; __in.push([i.naturalWidth, i.naturalHeight, n.contentDocument.querySelector('style').textContent.match(/size:([^;}]+)/)[1]]); }; }); }))).observe(document.body, { childList: true })")
            await g.click('[data-a=print]'); await g.wait_for_function('__in.length === 1', timeout=30000); r = await g.evaluate('__in[0]'); check('MacBook: nút In gửi đúng bản 1200 × 1800, khổ 4 × 6 inch', r == [1200, 1800, '4in 6in'], r)
        check(f'màn hình {w} × {h}: chụp và xuất', (await g.evaluate(STATE))['view'] == 'export' and not g.errs, g.errs)
        if w > 1000:
            await g.click('.xp-top [data-home]'); await g.click('[data-v=leave]'); await g.wait_for_timeout(900); s = await g.evaluate(STATE); check('MacBook: bấm logo ở trang Xuất, Rời đi: về trang chủ, hết ảnh', s['view'] == 'home' and s['anh'] == 0 and not g.errs, (s, g.errs))
            await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1500); await g.click('.cx-top [data-a=back]'); await g.wait_for_timeout(700); check('màn chụp chưa có ảnh: bấm quay lại về thẳng trang chủ', (await g.evaluate(STATE))['view'] == 'home')
        await c.close()

async def flow_share(b):  # nút chia sẻ trên điện thoại, trang người nhận, hết hạn; Cloudflare giả nằm trong bộ nhớ
    kho, hong = {}, [False]
    async def store(r):
        q = r.request; ten = q.url.split('.dev/')[1]; cors = {'access-control-allow-origin': '*'}
        if q.method == 'PUT' and not hong[0]: kho[ten] = (q.headers.get('content-type'), q.post_data_buffer)
        co = kho.get(ten)
        if q.method == 'OPTIONS': await r.fulfill(status=200, headers={**cors, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
        elif hong[0] or not co: await r.fulfill(status=507 if hong[0] else 404, body='{}', headers=cors)
        else: await r.fulfill(status=200, body=co[1] if q.method == 'GET' else '{}', content_type=co[0], headers=cors)
    c, g = await page(b, share=True, js="window.__gui = []; navigator.share = async (d) => { window.__gui.push(d.url); };")
    await c.route(re.compile(r'https://coonglab-anh\.[\w.-]*workers\.dev/'), store)
    await g.click('[data-cat=newyear]'); await g.click('[data-tpl=ny-1-4]'); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1800); await g.click('[data-a=shoot]'); await until(g, 4)
    await g.click('[data-a=export]'); await g.wait_for_timeout(2500)
    check('điện thoại: mở trang Xuất chưa tải gì lên', not kho, list(kho))
    hong[0] = True; await g.click('[data-a=qr]'); await g.wait_for_selector('.qrp.loi')
    check('Cloudflare hết mức: báo lỗi, có nút thử lại', 'Chưa tạo được mã' in await g.inner_text('.qrp')); hong[0] = False
    await g.click('.qrp-m .btn'); await g.wait_for_selector('.qrp-m svg'); link = 'https://' + await g.inner_text('.qrp-l>a')
    await g.wait_for_selector('.qrp.ok', timeout=90000)
    check('mã QR: đủ file rồi mới bật nút chép và mở', re.fullmatch(r'https://coonglab\.web\.app/export/\d{12}', link) and len(kho) == (7 if CHROME else 6) and await g.get_attribute('[data-a=qr-open]', 'href') == link, (link, list(kho)))
    await c.grant_permissions(['clipboard-read', 'clipboard-write']); await g.click('[data-a=qr-copy]'); await g.wait_for_timeout(300); check('chép link', await g.evaluate('navigator.clipboard.readText()') == link)
    n = len(kho); await g.click('[data-a=qr-close]'); check('đóng màn QR', await g.locator('.qrp').count() == 0)
    await g.click('[data-a=qr]'); await g.wait_for_selector('.qrp.ok'); check('mở lại: dùng lại link cũ', 'https://' + await g.inner_text('.qrp-l>a') == link and len(kho) == n)
    h = await c.new_page(); await h.add_init_script("window.__gui = []; navigator.share = async (d) => { window.__gui.push(d.url); };"); duong = link.split('.app')[1]
    await h.goto(URL.rstrip('/') + duong); await h.wait_for_selector('.sh .xp-view img', timeout=20000)
    check('trang người nhận: đủ ảnh, có nút chia sẻ, không còn nút Mới', await h.locator('.xp-it').count() == n - 1 and await h.locator('[data-a=new]').count() == 0)
    await h.click('[data-a=share]'); check('người nhận chia sẻ tiếp đúng link', await h.evaluate('__gui[0]') == link)
    m = next(k for k in kho if k.endswith('/m')); d = json.loads(kho[m][1]); d['t'] -= 24 * 36e5; kho[m] = (kho[m][0], json.dumps(d).encode())
    await h.reload(); await h.wait_for_selector('.sh-msg'); check('sau 24 giờ: link hết hạn', 'hết hạn' in await h.inner_text('.sh-msg') and '24 giờ' in await h.inner_text('.sh-msg'))
    check('không có lỗi', not g.errs, g.errs); await c.close()

async def flow_share_kho(b):  # kho có 6 ảnh, khung 4 ô: chỉ 4 ảnh trong khung được tải lên
    kho = {}; cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
    async def store(r):
        q = r.request
        if q.method == 'PUT': kho[q.url.split('/')[-1]] = q.post_data_buffer
        await r.fulfill(status=201, headers=cors)
    c, g = await page(b); await c.route(re.compile(r'https://coonglab-anh\.[\w.-]*workers\.dev/'), store)
    await g.evaluate("""async () => {
      const [{ S }, { makePhoto, openRaw }, { newSlot }, { go }] = await Promise.all(['state', 'photo', 'render', 'nav'].map((f) => import(`/js/${f}.js`)));
      S.tpl = 'ny-1-4'; S.shots = [];
      for (let i = 0; i < 6; i++) { const v = document.createElement('canvas'); v.width = 300 + i * 40; v.height = 400; v.getContext('2d').fillRect(0, 0, 99, 99); const b = await new Promise((ok) => v.toBlob(ok, 'image/jpeg')); S.shots.push(newSlot(makePhoto(await openRaw(b), b))); }
      S.slots = [5, 1, 2, 4].map((i) => S.shots[i]); go('export'); }""")
    await g.wait_for_timeout(1200); await g.click('[data-a=qr]'); await g.wait_for_selector('.qrp.ok', timeout=60000)
    rong = sorted(Image.open(io.BytesIO(v)).width for k, v in kho.items() if k.isdigit()); ds = [x['k'] for x in json.loads(kho['m'])['list']]
    check('QR: chỉ tải ảnh trong khung, không tải cả kho', rong == [340, 380, 460, 500] and ds == ['sheet'] + ['one'] * 4 and await g.locator('.xp-it').count() == 7, (rong, ds))
    check('không có lỗi', not g.errs, g.errs); await c.close()

async def flow_cameras(b):  # MacBook có webcam và máy ảnh cắm ngoài: icon của nút theo camera đang chọn
    two = """;(() => { const md = navigator.mediaDevices, L = { ft: 'FaceTime HD Camera', usb: 'Logitech BRIO' }, g = md.getUserMedia; let id = 'ft';
      md.getUserMedia = async (c) => { id = (c.video.deviceId && c.video.deviceId.exact) || 'ft'; const me = id, s = await g(c), t = s.getVideoTracks()[0]; Object.defineProperty(t, 'label', { get: () => L[me] }); t.getSettings = () => ({ deviceId: me }); t.getCapabilities = () => ({}); return s; };
      md.enumerateDevices = async () => Object.entries(L).map(([deviceId, label]) => ({ kind: 'videoinput', deviceId, label })); })()"""
    icon = "(() => { const b = document.querySelector('[data-a=switch]'); return b.querySelector('.now').getAttribute('style').match(/cam\\/(\\w+)/)[1] + (b.classList.contains('on') ? ' vàng' : ''); })()"
    c, g = await page(b, js=two, w=1440, h=844)
    await g.click('[data-act=use]:visible'); await g.wait_for_timeout(3000); check('MacBook: máy ảnh ngoài thì icon máy ảnh, vàng', await g.evaluate(icon) == 'camExt vàng', await g.evaluate(icon))
    await g.click('[data-a=switch]'); await g.wait_for_timeout(400); if_ = await g.evaluate("[...document.querySelectorAll('.cx-cams .mico')].map((e) => e.getAttribute('style').match(/cam\\/(\\w+)/)[1]).join()")
    check('danh sách camera: đúng icon từng loại', if_ == 'webcam,camExt,check', if_)
    await g.click('.cx-cams button:has-text("FaceTime")'); await g.wait_for_timeout(2000); check('chọn webcam: nút đổi sang icon webcam, vẫn vàng', await g.evaluate(icon) == 'webcam vàng', await g.evaluate(icon))
    await shoot_by_hand(g)
    for _ in range(2): await g.click('[data-a=shoot]'); await g.wait_for_timeout(1700)
    ids = "import('/js/state.js').then(({ S }) => S.slots.map((s) => s.photo && s.photo.id))"; old = await g.evaluate(ids)
    khop = await g.evaluate("(() => { const a = document.querySelector('.cx-big img').getBoundingClientRect(), b = document.querySelector('.cx-big div').getBoundingClientRect(); return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height); })()"); check('khung ở bảng trái: vùng bấm khớp hình', khop < 2, khop)
    await g.click('.cx-big [data-cell="0"]'); await g.wait_for_timeout(900); mo = await g.locator('.pickf').count(); await g.click('[data-a=shoot]'); await g.wait_for_timeout(1700); new = await g.evaluate(ids)
    check('bấm ô 1 ở bảng trái: chụp lại đúng ô 1, không mở bảng khung', mo == 0 and new[0] != old[0] and new[1:] == old[1:], (old, new))
    await g.click('[data-a=frame]'); await g.wait_for_timeout(400); check('bấm khung nhỏ: mở bảng chọn khung', await g.locator('.pickf').count() == 1); await g.click('[data-a=framok]')
    check('không có lỗi', not g.errs, g.errs); await c.close()
    c, g = await page(b); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1500); check('điện thoại: giữ icon đổi trước / sau', await g.evaluate(icon) == 'camSwitch', await g.evaluate(icon)); await c.close()

async def flow_thuoc(b):  # thước chạm của bộ lọc: quán tính, và vòng quanh icon
    c, g = await page(b); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(2500); await g.screenshot(path='/tmp/f_0.png')
    vong = "[...document.querySelectorAll('.cx-tools .cx-ringv')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.parentNode.dataset.k).join()"; muc = "+document.querySelector('.cx-rule b').textContent"
    nut = await g.evaluate("[...document.querySelectorAll('.cx-tools .cx-adj')].map((e) => e.dataset.k).join()"); check('9 nút bộ lọc, không Auto, không hạt phim, Reset ở cuối', nut == 'smooth,white,lipstick,eye,exposure,contrast,sat,sharp,reset', nut)
    muc3 = {}
    for k in ('smooth', 'white', 'sharp', 'exposure', 'eye'): await g.click(f'.cx-tools [data-k={k}]'); await g.wait_for_timeout(450); muc3[k] = await g.evaluate(muc)
    check('mặc định Mịn da 25, Sáng da 25, Sắc nét 100, còn lại 0 và không có vòng', muc3 == {'smooth': 25, 'white': 25, 'sharp': 100, 'exposure': 0, 'eye': 0} and await g.evaluate(vong) == 'smooth,white,sharp', (muc3, await g.evaluate(vong)))
    await g.click('.cx-tools [data-k=exposure]'); await g.wait_for_timeout(450); r = await g.locator('.cx-rule').bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + 14
    await g.mouse.move(x, y); await g.mouse.down(); await g.mouse.move(x + 90, y, steps=6); await g.wait_for_timeout(200); await g.mouse.up(); await g.wait_for_timeout(700); check('Phơi sáng có chiều âm, vuốt ngược 90 thì về -50', await g.evaluate(muc) == -50 and 'exposure' in await g.evaluate(vong), await g.evaluate(muc)); await g.screenshot(path='/tmp/f_am.png')
    await g.click('.cx-tools [data-k=reset]'); await g.wait_for_timeout(300); check('Reset đưa về mức mặc định', await g.evaluate(vong) == 'smooth,white,sharp' and await g.evaluate(muc) == 0, await g.evaluate(vong)); await g.screenshot(path='/tmp/f_rs.png')
    await g.click('.cx-tools [data-k=eye]'); await g.wait_for_timeout(450)
    r = await g.locator('.cx-rule').bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + 14; chu = "document.querySelector('.cx-rule b').textContent"
    await g.mouse.move(x, y); await g.mouse.down(); await g.mouse.move(x - 40, y, steps=4); await g.mouse.move(x - 90, y, steps=4); await g.wait_for_timeout(200); await g.mouse.up(); await g.wait_for_timeout(700); m1 = await g.evaluate(chu)
    await g.mouse.move(x, y); await g.mouse.down(); await g.mouse.move(x + 200, y, steps=6); await g.mouse.up(); await g.wait_for_timeout(900); check('thước chạm: vuốt 90 thì lên 25, vuốt ngược hết thì về 0', [m1, await g.evaluate(chu)] == ['25', '0'], m1)
    # tự gửi sự kiện với giờ định sẵn, để máy chạy chậm không làm sai tốc độ hất
    hat = """(d) => { const el = document.querySelector('.cx-rule'), r = el.getBoundingClientRect(), x = r.left + r.width / 2, ev = (t, dx, at) => { const e = new PointerEvent(t, { bubbles: true, pointerId: 7, clientX: x + dx, clientY: r.top + 14 }); Object.defineProperty(e, 'timeStamp', { value: at }); el.dispatchEvent(e); };
      ev('pointerdown', 0, 0); for (let k = 1; k <= 5; k++) ev('pointermove', d * k / 5, k * 12); ev('pointerup', d, 62); }"""
    await g.evaluate(hat, -50); await g.wait_for_timeout(1800); m = await g.evaluate(muc)
    check('thước chạm: hất nhanh thì trôi thêm theo quán tính, có vòng mức', 40 < m < 80 and 'eye' in await g.evaluate(vong), m)
    await g.evaluate(hat, 380); await g.wait_for_timeout(1500); check('thước chạm: hất ngược thì dừng ở 0', await g.evaluate(muc) == 0, g.errs); await c.close()


async def flow_v(b):  # MacBook: giơ chữ V là tự đếm và chụp. Bộ nhận tay thật tải từ mạng nên ở đây thay bằng bản giả: window.__v bật thì thấy chữ V
    pts = [.5, .9] + [.45, .8, .42, .75, .44, .7, .48, .7] + [.45, .6, .43, .5, .42, .4, .41, .3] + [.52, .6, .55, .5, .57, .4, .59, .3] + [.57, .62, .58, .56, .57, .66, .56, .7] + [.61, .66, .62, .62, .61, .69, .6, .72]
    gia = "let v = false; onmessage = ({ data: d }) => { if ('v' in d) { v = d.v; return; } if (d.bitmap) d.bitmap.close(); postMessage({ id: d.id, faces: v ? [new Float32Array(%s)] : [] }); };" % pts
    js = "const W0 = Worker; window.__w = []; window.Worker = class extends W0 { constructor(...a) { super(...a); __w.push(this); } }; window.__v = (v) => __w.forEach((w) => w.postMessage({ v }));"
    dem = "!document.querySelector('.cx-count').hidden"
    for w, h in ((1440, 844), (390, 844)):
        c, g = await page(b, js, w=w, h=h); await c.route('**/js/face-worker.js', lambda r: r.fulfill(body=gia, content_type='text/javascript')); await g.reload(); await g.wait_for_timeout(1200)
        await g.click('[data-act=use]:visible'); await g.wait_for_timeout(2500)
        ten = 'MacBook' if w > 1000 else 'điện thoại'
        if w < 1000:
            check('điện thoại: chữ V tắt sẵn, không tải gì', not await g.locator('.cx-v').is_visible() and not await g.evaluate("__w.length"))
            await g.click('[data-a=v]'); await g.wait_for_timeout(800)
        check(ten + ': có dòng nhắc giơ chữ V', await g.locator('.cx-v').is_visible() and not await g.evaluate(dem))
        await g.evaluate('__v(true)'); await g.wait_for_timeout(600); await g.evaluate('__v(false)'); await g.wait_for_timeout(1500); check(ten + ': chữ V thoáng qua thì không chụp', not await g.evaluate(dem))
        chuV = "document.querySelector('[data-a=v]').classList.contains('on')"; kho = "import('/js/state.js').then(({ S }) => ({ so: S.shots.length, o: S.slots.map((s) => s.photo && s.photo.id) }))"
        await g.click('[data-a=timer]'); await g.wait_for_timeout(300); check(ten + ': tắt hẹn giờ thì chữ V tắt theo', not await g.evaluate(chuV) and not await g.locator('.cx-v').is_visible())
        await g.click('[data-a=v]'); await g.wait_for_timeout(1200); check(ten + ': bật chữ V thì hẹn giờ bật theo', await g.evaluate(chuV) and 'on' in (await g.get_attribute('[data-a=timer]', 'class')).split())
        await g.evaluate('__v(true)'); await g.wait_for_timeout(2300); check(ten + ': giữ chữ V 1 giây thì tự đếm', await g.evaluate(dem))
        await g.click('[data-a=shoot]'); await g.wait_for_timeout(2800); check(ten + ': bấm dừng mà tay còn giơ thì không đếm lại', not await g.evaluate(dem))
        await g.evaluate('__v(false)'); await g.wait_for_timeout(1500); n = await g.evaluate("import('/js/state.js').then(({ S }) => S.slots.length)"); await g.evaluate('__v(true)'); await g.wait_for_timeout(2500); await g.evaluate('__v(false)'); await until(g, n); await g.wait_for_timeout(1500)
        d = await g.evaluate(kho); check(ten + ': giơ một lần thì chụp hết khung rồi dừng', d['so'] == n and all(d['o']) and not await g.evaluate(dem), (d, g.errs))
        ho = "(() => { const a = document.querySelector('.cx-v').getBoundingClientRect(), b = document.querySelector('.cx-board').getBoundingClientRect(); return a.top - b.bottom; })()"
        check(ten + ': đủ ảnh thì nhắc chữ V, bỏ dòng bấm vào ảnh, không đè khung', await g.locator('.cx-v').is_visible() and 'chụp thêm' in await g.inner_text('.cx-v') and await g.evaluate("[...document.querySelectorAll('.cx-again')].every((e) => !e.offsetWidth || getComputedStyle(e).visibility === 'hidden')") and await g.evaluate(ho) >= 8, await g.evaluate(ho))
        await g.screenshot(path='/tmp/v_%d.png' % w)
        for k in range(1, 3):
            await g.evaluate('__v(true)'); await g.wait_for_timeout(2500); await g.evaluate('__v(false)'); await g.wait_for_timeout(8000); d2 = await g.evaluate(kho)
            check(ten + ': giơ thêm thì chụp 1 ảnh vào ô %d, ảnh cũ còn trong kho' % ((k - 1) % n + 1), d2['so'] == n + k and [i for i in range(n) if d2['o'][i] != d['o'][i]] == [(k - 1) % n] and not await g.evaluate(dem), (d, d2)); d = d2
        await g.evaluate("document.querySelector('[data-slot=\"3\"]').click()"); await g.wait_for_timeout(1500); check(ten + ': chạm ô 4 thì chưa chụp', not await g.evaluate(dem)); await g.evaluate('__v(true)'); await g.wait_for_timeout(2500); await g.evaluate('__v(false)'); await g.wait_for_timeout(8000); d2 = await g.evaluate(kho)
        check(ten + ': chạm ô 4 rồi giơ chữ V thì chụp lại đúng ô 4', d2['so'] == n + 3 and d2['o'][3] != d['o'][3] and d2['o'][:3] == d['o'][:3], (d, d2))
        await g.evaluate("import('/js/state.js').then(({ S }) => { while (S.shots.length < 9) S.shots.push(S.shots[0]); })"); await g.evaluate('__v(true)'); await g.wait_for_timeout(2500); check(ten + ': kho đầy thì giơ chữ V không chụp nữa', not await g.evaluate(dem)); await g.evaluate('__v(false)')
        await g.click('[data-a=v]'); await g.reload(); await g.wait_for_timeout(1200)
        if await g.locator('.scrim [data-v=drop]').count(): await g.click('.scrim [data-v=drop]'); await g.wait_for_timeout(500)
        await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1500); check(ten + ': mở lại app thì MacBook bật chữ V, điện thoại tắt', await g.locator('.cx-v').is_visible() == (w > 1000)); await c.close()


async def flow_mo(b):  # hàng bộ lọc: hai mép mờ dần, đầu nào hết thì hiện rõ
    for w, h in ((390, 844), (1440, 844)):
        c, g = await page(b, w=w, h=h); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(2600); mep = "(() => { const e = document.querySelector('.cx-tools .cx-adjrow'); return ['--fl', '--fr'].map((k) => e.style.getPropertyValue(k)).join(); })()"
        a = await g.evaluate(mep); await g.screenshot(path=f'/tmp/m0_{w}.png'); await g.evaluate("document.querySelector('.cx-tools .cx-adjrow').scrollLeft = 80"); await g.wait_for_timeout(300); d = await g.evaluate(mep); await g.screenshot(path=f'/tmp/m1_{w}.png')
        await g.evaluate("document.querySelector('.cx-tools .cx-adjrow').scrollLeft = 999"); await g.wait_for_timeout(300); e = await g.evaluate(mep); await g.screenshot(path=f'/tmp/m2_{w}.png'); check(f'hàng bộ lọc {w}: hai mép mờ theo chỗ cuộn', [a, d, e] == ['0px,56px', '56px,56px', '56px,0px'] and not g.errs, (a, d, e, g.errs)); await c.close()

async def flow_kho(b):  # kho ảnh: tên và số ảnh, Xong, Xoá, Xoá tất cả (Figma 901:2189, 893:5278)
    for w, h in ((390, 844), (1440, 844), (390, 664), (844, 390)):
        c, g = await page(b, w=w, h=h); ten = f'kho {w} × {h}'; await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1800); await g.click('[data-a=shoot]'); await until(g, 4); await g.wait_for_timeout(1200)
        khung = "(() => { const b = document.querySelector('.cx-board').getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => Math.round(v)); })()"; k0 = await g.evaluate(khung); await g.screenshot(path=f'/tmp/k0_{w}_{h}.png')
        await g.click('[data-a=kho]'); await g.wait_for_timeout(900); await g.screenshot(path=f'/tmp/k_{w}_{h}.png')
        k1 = await g.evaluate(khung); await g.click('.cx-kho button:nth-child(2)'); await g.wait_for_timeout(700); k2 = await g.evaluate(khung); check(ten + ': mở kho, bấm ảnh trong kho thì khung đứng yên', (k0 == k1 or w == 844) and k1 == k2, (k0, k1, k2))
        if (w, h) == (844, 390): u = await g.evaluate("[...document.querySelectorAll('.cx-kho button:not(.cx-het)')].map((e) => Math.round(e.getBoundingClientRect().top)).join()"); check('kho xoay ngang: ẩn hàng nút trên', not await g.locator('.cx-top').is_visible()); check('kho xoay ngang: xếp lưới như MacBook', int(u.split(',')[0]) == int(u.split(',')[2]) < int(u.split(',')[3]) and await g.inner_text('[data-a=khok]') == 'Xong' and not await g.locator('.cx-het').is_visible(), u)
        khoa = "document.querySelector('[data-a=export]').disabled && document.querySelector('[data-a=export]').classList.contains('mo')"; check(ten + ': mở kho thì nút Xuất mờ và khoá', await g.evaluate(khoa))
        if h > w: d = await g.evaluate("document.querySelector('.cx-kho').getBoundingClientRect().top - document.querySelector('.cx-board').getBoundingClientRect().bottom"); check(ten + ': khung không chạm hàng ảnh', 10 <= d <= 60, d)
        r = await g.evaluate("['.cx-kho button', '[data-a=khok]', '[data-a=del]'].map((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); })")
        check(ten + ': số ảnh, có Xong và Xoá, không còn nút chụp', (await g.inner_text('.cx-kh b') == 'Kho ảnh 4/9' if w > h else await g.inner_text('[data-a=khok]') == '4/9' and not await g.locator('.cx-kh').is_visible()) and not await g.locator('.cx-shutter').is_visible() and all(x[3] <= h and x[2] <= w for x in r), r)
        if (w, h) == (390, 844): check('kho đúng chỗ như Figma, nút cao 44', r == [[16, 702, 82, 768], [16, 784, 189, 828], [201, 784, 374, 828]], r)
        await g.click('[data-a=khok]'); await g.wait_for_timeout(700); check(ten + ': Xong thì đóng kho, ảnh còn nguyên', await g.locator('.cx-shutter').is_visible() and (await g.evaluate(STATE))['anh'] == 4)
        check(ten + ': đóng kho thì nút Xuất sáng lại', not await g.evaluate(khoa))
        await g.click('[data-a=frame]'); await g.wait_for_timeout(900); await g.screenshot(path=f'/tmp/f_{w}_{h}.png'); check(ten + ': chọn khung, chỉ điện thoại cầm dọc còn hàng nút trên', await g.locator('.cx-top').is_visible() == (h > w))
        r = await g.evaluate("(() => { const b = document.querySelector('[data-a=framok]').getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); })()")
        check(ten + ': chọn khung chỉ còn nút Áp dụng, Xuất khoá', await g.evaluate(khoa) and not await g.locator('.cx-shutter').is_visible() and not await g.locator('[data-a=kho]').is_visible() and r[3] <= h and r[3] - r[1] == (52 if w > 1000 else 44 if h > w else r[3] - r[1]), r)
        ma = await g.evaluate("(() => { const b = document.querySelector('.cx-pickf .xp-fr:not(.on)'); b.click(); return b.dataset.id; })()"); await g.wait_for_timeout(500); await g.click('[data-a=framok]'); await g.wait_for_timeout(700)
        check(ten + ': Áp dụng thì đổi khung và đóng bảng', (await g.evaluate(STATE))['tpl'] == ma and await g.locator('.cx-shutter').is_visible() and await g.locator('.pickf').count() == 0)
        # chạm chỗ trống thì đóng kho, đóng bảng khung
        cho = "(() => { const m = document.querySelector('.cx-main').getBoundingClientRect(), b = document.querySelector('.cx-board').getBoundingClientRect(); return [Math.min(b.right + 12, innerWidth - 4), Math.max(m.top, 0) + Math.min(m.height, innerHeight) / 2]; })()"
        await g.click('[data-a=kho]'); await g.wait_for_timeout(900); await g.click('.cx-board', position={'x': 3, 'y': 3}); await g.wait_for_timeout(300); m1 = await g.locator('.khom').count(); await g.mouse.click(*await g.evaluate(cho)); await g.wait_for_timeout(700); m2 = await g.locator('.khom').count()
        await g.click('[data-a=frame]'); await g.wait_for_timeout(900); m3 = await g.locator('.pickf').count(); await g.mouse.click(*await g.evaluate(cho)); await g.wait_for_timeout(700); m4 = await g.locator('.pickf').count()
        check(ten + ': chạm chỗ trống thì đóng kho, đóng chọn khung', [m1, m2, m3, m4] == [1, 0, 1, 0] and await g.locator('.cx-shutter').is_visible(), [m1, m2, m3, m4])
        het = '[data-a=delall]' if w > h else '[data-a=delhet]'; await g.click('[data-a=kho]'); await g.wait_for_timeout(500); await g.click(het); await g.wait_for_timeout(500); await g.screenshot(path=f'/tmp/kp_{w}_{h}.png'); await g.click('[data-v=""]'); await g.wait_for_timeout(300); con = (await g.evaluate(STATE))['anh']
        await g.click(het); await g.click('[data-v="1"]'); await g.wait_for_timeout(900); s = await g.evaluate("import('/js/state.js').then(({ S }) => S.shots.length)")
        check(ten + ': Xoá hết có hỏi, xoá xong về chụp từ ô 1', con == 4 and s == 0 and await g.locator('.cx-shutter').is_visible() and not await g.evaluate("document.querySelector('.camx').matches('.khom, .whole')") and not await g.locator('[data-a=kho]').is_visible(), (con, s))
        await g.click('[data-a=shoot]'); await until(g, 1); check(ten + ': chụp tiếp được', (await g.evaluate(STATE))['anh'] == 1 and not g.errs, g.errs); await c.close()

async def flow_day(b):  # chụp tới tấm thứ 9 thì kho tự mở
    for w, h in ((390, 844), (1440, 844), (844, 390)):
        c, g = await page(b, w=w, h=h); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1800); await g.click('[data-a=shoot]'); await until(g, 4); await g.wait_for_timeout(1800); mo = "document.querySelector('.camx').classList.contains('khom')"; a = await g.evaluate(mo)
        await g.evaluate("import('/js/state.js').then(({ S }) => { const o = S.shots.slice(0, 4); while (S.shots.length < 8) S.shots.push({ ...o[S.shots.length - 4] }); })"); await g.click('[data-a=shoot]'); await g.wait_for_timeout(9000); await g.screenshot(path=f'/tmp/d9_{w}.png')
        n = await g.evaluate("import('/js/state.js').then(({ S }) => S.shots.length)"); check(f'{w}: chụp tới tấm thứ 9 thì kho tự mở', not a and n == 9 and await g.evaluate(mo) and not g.errs, (a, n, g.errs))
        if w < h: check('kho đầy: thấy ô Xoá hết, nút ghi 9/9', await g.inner_text('[data-a=khok]') == '9/9' and await g.evaluate("(() => { const b = document.querySelector('.cx-het').getBoundingClientRect(); return b.width > 60 && Math.abs(b.right - 374) < 2; })()"))
        await c.close()

async def flow_gon(b):  # thu gọn bảng điều khiển ở MacBook và điện thoại xoay ngang (Figma 907:6535)
    for w, h in ((1440, 844), (1100, 700), (844, 390), (667, 375)):
        c, g = await page(b, w=w, h=h); mac = w > 1000; ten = f'thu gọn {w} × {h}'; await g.click('[data-act=use]:visible'); await g.wait_for_timeout(2200)
        o = "(() => { const b = document.querySelector('.cx-vf').getBoundingClientRect(), p = document.querySelector('.cx-panel').getBoundingClientRect(); return { x: Math.round((b.left + b.right) / 2), top: Math.round(b.top), h: Math.round(b.height), pr: Math.round(p.right), pl: Math.round(p.left) }; })()"
        co = "(() => { const c = document.querySelector('.camx').classList; return [c.contains('gon'), c.contains('peek')].map(Number).join(''); })()"
        a = await g.evaluate(o)
        if mac: check(ten + ': bảng bên trái, ô chụp ở giữa phần còn lại', a['pl'] <= 0 and abs(a['x'] - (a['pr'] + w) / 2) <= 2 and a['h'] < h, a)
        else: check(ten + ': điện thoại xoay ngang tự thu gọn, không có tab', await g.evaluate(co) == '10' and not await g.locator('.cx-tab').is_visible())
        if mac: await g.click('[data-a=gon]'); await g.mouse.move(w / 2, h / 2)
        await g.wait_for_timeout(900); d = await g.evaluate(o)
        check(ten + ': thu gọn thì ô chụp cao kín màn hình, nằm giữa', await g.evaluate(co) == '10' and abs(d['h'] - h) <= 2 and abs(d['top']) <= 1 and abs(d['x'] - w / 2) <= 2, d)
        nut = "['[data-a=switch]', '[data-a=flash]', '[data-a=v]', '[data-a=timer]', '[data-a=export]', '[data-a=shoot]'" + (", '[data-a=gon]'" if mac else '') + "].map((q) => { const e = document.querySelector(q), b = e.getBoundingClientRect(), t = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); return b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight && (e.contains(t) || t === e); })"
        check(ten + ': mọi nút nổi đều bấm được', all(await g.evaluate(nut)), await g.evaluate(nut))
        if mac:
            await g.mouse.move(6, 200); await g.wait_for_timeout(700); e = await g.evaluate(o); check(ten + ': đưa chuột vào cạnh trái thì bảng hiện lại, hình đứng yên', await g.evaluate(co) == '01' and [e[k] for k in ('x', 'top', 'h')] == [d[k] for k in ('x', 'top', 'h')] and await g.locator('.cx-tools').is_visible(), (d, e))
            await g.mouse.move(200, 300); await g.wait_for_timeout(700); check(ten + ': chuột còn trong bảng thì bảng còn', await g.evaluate(co) == '01')
            await g.mouse.move(w * .7, 300); await g.wait_for_timeout(900); check(ten + ': rời chuột thì bảng vào lại', await g.evaluate(co) == '10')
            await g.mouse.move(6, h / 2); await g.wait_for_timeout(600); await g.mouse.click(8, h / 2); await g.wait_for_timeout(900); check(ten + ': bấm tab vàng thì ghim bảng lại', await g.evaluate(co) == '00' and await g.evaluate(o) == a, await g.evaluate(o)); await g.click('[data-a=gon]'); await g.mouse.move(w / 2, h / 2); await g.wait_for_timeout(700)
        await g.hover('[data-a=frame]'); await g.wait_for_timeout(500); z = await g.evaluate("getComputedStyle(document.querySelector('[data-a=frame]')).scale"); await g.click('[data-a=frame]'); await g.wait_for_timeout(1000); await g.screenshot(path=f'/tmp/gf_{w}.png')
        q = await g.evaluate("(() => { const R = (k) => { const b = document.querySelector(k).getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom].map(Math.round); }; return [R('.cx-panel'), R('.cx-pickf'), R('.cx-vf'), getComputedStyle(document.querySelector('.cx-top')).display, getComputedStyle(document.querySelector('.cx-tab')).display]; })()")
        check(ten + ': chọn khung trượt ra ở bên phải, không có hàng nút trên, hình nằm bên trái', q[0][1] == w and q[0] == q[1] and q[0][3] - q[0][2] == h and q[2][1] <= q[0][0] and q[3] == q[4] == 'none' and z == '1.2', (q, z))
        q = await g.evaluate("(() => { const a = document.querySelector('.cx-pickf .xp-frames').getBoundingClientRect(), b = document.querySelector('.cx-apply').getBoundingClientRect(); return b.top - a.bottom; })()"); check(ten + ': danh sách khung cách nút Áp dụng ít nhất 8', q >= 7.5, q)
        await g.click('[data-a=framok]'); await g.wait_for_timeout(900); check(ten + ': Áp dụng thì về màn kín như cũ', await g.evaluate(co) == '10' and {**await g.evaluate(o), 'pl': 0, 'pr': 0} == {**d, 'pl': 0, 'pr': 0}, (await g.evaluate(o), d)); await g.mouse.move(w / 2, h / 2)
        await g.click('[data-a=shoot]'); await until(g, 4); await g.wait_for_timeout(1300); await g.screenshot(path=f'/tmp/gd_{w}.png')
        lo = await g.evaluate("(() => { const f = document.querySelector('.cx-board').getBoundingClientRect(), s = document.querySelector('.cx-shutter').getBoundingClientRect(); return [f.top >= 0 && f.bottom <= innerHeight, s.left >= f.right || s.right <= f.left, getComputedStyle(document.querySelector('.cx-tools')).display, (() => { const a = document.querySelector('.cx-main .cx-again').getBoundingClientRect(); return a.width > 0 && a.top >= f.bottom && a.bottom <= innerHeight && Math.abs((a.left + a.right) / 2 - innerWidth / 2) < 2; })()]; })()")
        q = await g.evaluate("(() => { const b = document.querySelector('.cx-shutter').getBoundingClientRect(); return [innerWidth - b.right, (b.top + b.bottom) / 2 - innerHeight / 2]; })()"); check(ten + ': nút chụp ở giữa cạnh phải', 28 <= q[0] <= 34 and abs(q[1]) <= 2, q)
        check(ten + ': đủ ảnh thì thấy trọn khung, nút chụp không che, dòng nhắc ở giữa cạnh dưới', lo == [True, True, 'none', True], lo)
        await g.click('[data-a=kho]'); await g.wait_for_timeout(700); m = await g.evaluate(co); await g.click('[data-a=khok]'); await g.wait_for_timeout(700); check(ten + ': mở kho thì bảng tự ra, đóng thì vào', m == '00' and await g.evaluate(co) == '10')
        await g.click('[data-a=export]'); await g.wait_for_timeout(1200); x = await g.evaluate("['.xp-top', '.xp-act', '.xp-view > :is(canvas, video)', '.xp-strip'].map((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.right, b.bottom].map(Math.round); })")
        check(ten + ': trang Xuất cũng có bảng bên trái', x[0][0] < 40 and x[1][1] <= x[2][0] and x[3][1] <= x[2][0] and x[1][2] <= h + 1, x)
        await g.click('.xp-top [data-a=back]'); await g.wait_for_timeout(900); check(ten + ': quay lại vẫn đang thu gọn', await g.evaluate(co) == '10' and not g.errs, g.errs); 
        if not mac: await g.set_viewport_size({'width': 390, 'height': 844}); await g.wait_for_timeout(900); check(ten + ': xoay dọc lại thì đủ nút như thường', await g.locator('[data-a=frame]').is_visible() and await g.evaluate(co) == '00' and not g.errs, g.errs)
        await c.close()

async def flow_logo(b):  # MacBook: logo cùng cỡ, cùng độ cao ở mọi trang; điện thoại xoay ngang: hàng nút trên cùng cao bằng nhau
    c, g = await page(b, w=1440, h=844); L = "[...document.querySelectorAll('.hm-logo svg')].map((e) => e.getBoundingClientRect()).filter((b) => b.width).map((b) => [b.left, b.top, b.width, b.height].map(Math.round))[0]"
    a = await g.evaluate(L); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1800); await g.click('[data-a=gon]'); await g.mouse.move(700, 300); await g.wait_for_timeout(800); d = await g.evaluate(L); await g.click('[data-a=shoot]'); await until(g, 4); await g.click('[data-a=export]'); await g.wait_for_timeout(1000); e = await g.evaluate(L)
    check('MacBook: logo mọi trang cùng cỡ, cùng độ cao', a[1:] == d[1:] == e[1:] and d == e, (a, d, e)); await c.close()
    c, g = await page(b, w=844, h=390); await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1800); N = "['back', 'switch', 'flash', 'v', 'timer', 'export'].map((k) => { const b = document.querySelector(`.cx-top [data-a=${k}]`).getBoundingClientRect(); return [b.top, b.height].map(Math.round).join(); })"
    a = d = await g.evaluate(N); check('điện thoại xoay ngang: các nút trên cao bằng nút Xuất', len(set(a)) == 1 and len(set(d)) == 1 and a[0].endswith(',40'), (a, d)); await c.close()

async def flow_mep(b):  # vùng an toàn khi in: ô ảnh của mọi khung cách mép giấy ít nhất 60 px (0,5 cm)
    c, g = await page(b); r = await g.evaluate("import('/js/templates.js').then(({ TEMPLATES }) => TEMPLATES.map((t) => [t.id, Math.min(...t.slots.flatMap((s) => [s.x, s.y, t.w - s.x - s.w, t.h - s.y - s.h]))]))")
    check('mọi khung: ô ảnh cách mép giấy ít nhất 0,5 cm', len(r) > 40 and all(m >= 60 for _, m in r), [x for x in r if x[1] < 60]); await c.close()

async def flow_ngang(b):  # khung ảnh ngang 4:3
    for tpl, n, giay in (('basic-1n', 1, (1800, 1200)), ('basic-6n', 6, (1200, 1800))):
        c, g = await page(b); await g.click(f'[data-cat="{n}"]'); await g.wait_for_timeout(500); await g.evaluate(f"document.querySelector('[data-tpl={tpl}]').click()")
        check(f'{tpl}: tên khung', await g.inner_text('.hm-bar b') == 'Khung trắng ngang')
        await g.click('[data-act=use]:visible'); await g.wait_for_timeout(1800); await shoot_by_hand(g)
        r = await g.evaluate("(() => { const a = document.querySelector('.cx-vf').getBoundingClientRect(), b = document.querySelector('.cx-main').getBoundingClientRect(); return [a.width / a.height, (a.y + a.height / 2) - (b.y + b.height / 2)]; })()"); check(f'{tpl}: ô ngắm 4:3, nằm giữa', abs(r[0] - 4 / 3) < .02 and abs(r[1]) < 3, r)
        if n == 1: await g.click('[data-a=timer]'); await g.click('[data-a=shoot]'); await until(g, 1); await g.wait_for_timeout(900); check(f'{tpl}: khung 1 ảnh không có dòng nhắc chụp lại', not await g.locator('.cx-main .cx-again').is_visible())
        else:
            for _ in range(n): await g.click('[data-a=shoot]'); await g.wait_for_timeout(1700)
        await g.click('[data-a=export]'); await g.wait_for_timeout(1500); check(f'{tpl}: chụp hẹn giờ mới có clip', await g.locator('.xp-it.k-clip').count() == (n == 1)); _, data = await save(g); im = Image.open(io.BytesIO(data)); check(f'{tpl}: xuất đúng cỡ giấy', im.size == giay, im.size)
        wh = await g.evaluate("import('/js/state.js').then(({ S }) => [S.shots[0].photo.w, S.shots[0].photo.h])"); check(f'{tpl}: ảnh lẻ ngang, đủ nét', abs(wh[0] / wh[1] - 4 / 3) < .02 and wh[0] >= 1000, wh)
        if CHROME and n == 1: await g.click('.xp-it.k-clip'); name, data = await save(g); check(f'{tpl}: lưu clip ngang', name.endswith('.mp4') and len(data) > 50000, (name, len(data)))
        check('không có lỗi', not g.errs, g.errs); await c.close()

async def main():
    html = open(JS + '../index.html').read()
    files = {os.path.basename(f) for f in glob.glob(JS + '*.js')} - {'main.js', 'beauty.js', 'face-worker.js'}
    pre = set(re.findall(r'modulepreload" href="/js/([\w-]+\.js)', html))
    check('index.html tải sẵn đủ module', files == pre, files ^ pre)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--enable-unsafe-swiftshader'])
        with tempfile.TemporaryDirectory() as tmp:
            for f in (flow_camera(b), flow_files(b, tmp), flow_share(b), flow_share_kho(b), flow_cameras(b), flow_v(b), flow_thuoc(b), flow_mo(b), flow_kho(b), flow_day(b), flow_gon(b), flow_logo(b), flow_mep(b), flow_ngang(b), flow_edge(b)): await f
        await b.close()
    print('\nTất cả đạt' if not bad else f'\nHỎNG {len(bad)}: ' + '; '.join(bad))
    sys.exit(bool(bad))

asyncio.run(main())
