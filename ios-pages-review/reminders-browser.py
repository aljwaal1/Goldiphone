"""Mobile-sized offline Chromium test; does not claim native iPhone delivery."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GOLD = (ROOT / 'ios-pages-review/gold-portfolio.html').exists()
TITLE = 'مراجعة محفظة الذهب' if GOLD else 'مراجعة التقارير المالية'


def run():
    with TemporaryDirectory(prefix='finance-reminders-') as work:
        subprocess.run(['node', str(ROOT / 'ios-pages-review/stage-ios-pages.cjs'),
                        str(Path(work) / 'trial')], check=True)
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=work)) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            url = f'http://127.0.0.1:{server.server_port}/trial/'
            with sync_playwright() as playwright:
                config = {'executable_path': os.environ['CHROMIUM_EXEC']} if os.environ.get('CHROMIUM_EXEC') else {}
                browser = playwright.chromium.launch(args=['--no-sandbox'], **config)
                for width in (320, 390):
                    context = browser.new_context(viewport={'width': width, 'height': 760}, is_mobile=True, has_touch=True)
                    page = context.new_page()
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
                    page.goto(url)
                    page.wait_for_function('() => Boolean(navigator.serviceWorker.controller)')
                    context.set_offline(True)
                    page.reload()
                    if not GOLD:
                        page.locator('.nav[data-page=archive]').evaluate('(button) => button.click()')
                    trigger = page.locator('[data-explapp-reminder]')
                    trigger.click()
                    dialog = page.locator('#explapp-reminder-dialog')
                    expect(dialog).to_be_visible()
                    expect(page.locator('#explapp-r-title')).to_have_value(TITLE)
                    assert dialog.evaluate('(d) => d.scrollWidth <= d.clientWidth + 1')
                    with page.expect_download() as exported:
                        page.locator('#explapp-r-download').click()
                    result = exported.value
                    assert result.suggested_filename.endswith('.ics')
                    payload = result.path().read_bytes()
                    assert b'BEGIN:VCALENDAR\r\n' in payload and b'TRIGGER:-PT15M\r\n' in payload
                    assert ('SUMMARY:' + TITLE).encode() in payload
                    expect(page.locator('#explapp-r-status')).to_contain_text('لم يُضف حدث')
                    page.locator('.explapp-r-clock-help summary').click()
                    expect(page.locator('#explapp-r-clock')).to_have_attribute('href', 'shortcuts://run-shortcut?name=ExplApp%20Alarm')
                    expect(page.locator('#explapp-r-clock-time')).to_contain_text(page.locator('#explapp-r-time').input_value())
                    page.get_by_role('button', name='إغلاق نافذة التذكير').click()
                    expect(dialog).not_to_be_visible()
                    expect(trigger).to_be_focused()
                    assert not errors, errors
                    context.close()
                    print(f'PASS at {width}px: offline dialog, Arabic .ics/VALARM export, Clock handoff, focus recovery')
                browser.close()
            server.shutdown()


if __name__ == "__main__":
    run()
