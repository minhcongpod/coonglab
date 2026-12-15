# Chạy thử toàn bộ luồng bằng Chromium headless, chụp màn hình từng bước vào /home/claude/test/shots
# python3 tools/smoke.py [url]
import sys, os, asyncio
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8123/'
OUT = '/home/claude/test/shots'
PH = '/home/claude/test'
os.makedirs(OUT, exist_ok=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, permissions=['camera'], accept_downloads=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(URL)
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'{OUT}/01-home.png')

        # chọn khung strip3 rồi tải 3 ảnh
        await pg.click('[data-act=all]')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{OUT}/02-templates.png')
        await pg.click('[data-tpl=strip3]')
        await pg.click('[data-act=use]')
        await pg.wait_for_timeout(300)
        async with pg.expect_file_chooser() as fc:
            await pg.click('[data-act=upload]')
        f = await fc.value
        await f.set_files([f'{PH}/p0.jpg', f'{PH}/p1.jpg', f'{PH}/p2.jpg'])
        await pg.wait_for_selector('canvas.main')
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=f'{OUT}/03-editor-khung.png')

        # kéo ảnh ô 2
        box = await pg.locator('canvas.main').bounding_box()
        cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] * 0.45
        await pg.mouse.move(cx, cy); await pg.mouse.down(); await pg.mouse.move(cx + 40, cy + 20, steps=5); await pg.mouse.up()
        await pg.wait_for_timeout(200)

        await pg.click('[data-tab=mau]')
        await pg.wait_for_timeout(500)
        await pg.click('[data-p=hoaico]')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/04-mau.png')

        await pg.click('[data-tab=chinh]')
        await pg.click('[data-t=exposure]')
        await pg.fill('#adj', '40')
        await pg.dispatch_event('#adj', 'input')
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=f'{OUT}/05-chinh.png')
        await pg.click('[data-a=ok]')

        await pg.click('[data-tab=cat]')
        await pg.fill('#str', '12'); await pg.dispatch_event('#str', 'input')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{OUT}/06-cat.png')

        await pg.click('[data-tab=chu]')
        await pg.click('[data-q="Cà phê muối"]')
        await pg.click('[data-f=hand]')
        await pg.click('[data-bg="#ffcc00"]')
        await pg.click('[data-c="#111111"]')
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=f'{OUT}/07-chu.png')

        await pg.click('[data-act=export]')
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=f'{OUT}/08-export.png')
        async with pg.expect_download() as dl:
            await pg.click('[data-a=save]')
        d = await dl.value
        await d.save_as(f'{OUT}/out-strip3.jpg')
        await pg.wait_for_timeout(300)
        await pg.click('.scrim', position={'x': 10, 'y': 10})

        # đổi sang Signature + Ảnh đơn tỉ lệ 1:1 rồi xuất
        await pg.click('[data-tab=khung]')
        await pg.click('.mini[data-tpl=signature]')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/09-signature.png')
        await pg.click('[data-act=export]')
        async with pg.expect_download() as dl:
            await pg.click('[data-a=save]')
        await (await dl.value).save_as(f'{OUT}/out-signature.jpg')
        await pg.click('.scrim', position={'x': 10, 'y': 10})
        for tid in ['polaroid', 'film', 'postcard', 'grid4', 'strip4', 'signature-dark']:
            await pg.click(f'.mini[data-tpl={tid}]')
            await pg.wait_for_timeout(300)
            await pg.click('[data-act=export]')
            async with pg.expect_download() as dl:
                await pg.click('[data-a=save]')
            await (await dl.value).save_as(f'{OUT}/out-{tid}.jpg')
            await pg.click('.scrim', position={'x': 10, 'y': 10})

        # camera
        await pg.click('[data-a=shoot]')
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'{OUT}/10-camera.png')
        await pg.click('.shutter')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/11-review.png')
        await pg.click('[data-a=use]')
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=f'{OUT}/12-after-camera.png')
        print('ERRORS:', errs)
        await b.close()

asyncio.run(main())
