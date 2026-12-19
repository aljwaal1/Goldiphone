from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import os, subprocess
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
with TemporaryDirectory(prefix="gold-iphone-") as tmp:
    subprocess.run(["node", str(ROOT / "ios-pages-review/stage-ios-pages.cjs"), str(Path(tmp) / "trial")], check=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=tmp)) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        url=f"http://127.0.0.1:{server.server_port}/trial/"
        with sync_playwright() as p:
            settings={"executable_path":os.environ["CHROMIUM_EXEC"]} if os.environ.get("CHROMIUM_EXEC") else {}
            browser=p.chromium.launch(args=["--no-sandbox"],**settings)
            for width in (320,390):
                ctx=browser.new_context(viewport={"width":width,"height":800},is_mobile=True,has_touch=True)
                page=ctx.new_page()
                errors=[]
                page.on("pageerror",lambda error: errors.append(str(error)))
                page.route("**/*",lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
                page.goto(url)
                page.wait_for_function("!!navigator.serviceWorker.controller")
                ctx.set_offline(True)
                page.reload()
                page.locator("#gold-pf-label").fill("قطعة اختبار")
                page.locator("#gold-pf-grams").fill("10")
                page.locator("#gold-pf-karat").select_option("24")
                page.locator("#gold-pf-cost").fill("900")
                page.locator("#gold-pf-form button").click()
                page.locator("#gold-pf-quote").fill("3110.34768")
                expect(page.locator("#gold-pf-total")).to_contain_text("1,000.000")
                expect(page.locator("#gold-pf-total")).to_contain_text("100.000")
                page.get_by_role("button", name="تعديل قطعة اختبار").click()
                expect(page.locator("#gold-pf-cost")).to_have_value("900")
                page.locator("#gold-pf-cost").fill("950")
                page.locator("#gold-pf-cancel").click()
                expect(page.locator("#gold-pf-items li")).to_contain_text("900.000")
                page.get_by_role("button", name="تعديل قطعة اختبار").click()
                page.locator("#gold-pf-cost").fill("950")
                page.locator("#gold-pf-submit").click()
                expect(page.locator("#gold-pf-total")).to_contain_text("50.000")
                expect(page.locator("#gold-pf-items li")).to_have_count(1)
                page.locator("#gold-pf-currency").select_option("USD")
                expect(page.locator("#gold-pf-items li")).to_have_count(0)
                expect(page.locator("#gold-pf-quote")).to_have_value("")
                page.locator("#gold-pf-currency").select_option("JOD")
                expect(page.locator("#gold-pf-items li")).to_contain_text("قطعة اختبار")
                page.reload()
                expect(page.locator("#gold-pf-items li")).to_contain_text("قطعة اختبار")
                expect(page.locator("#gold-pf-quote")).to_have_value("")
                expect(page.locator("#gold-pf-items li")).to_contain_text("950.000")
                assert page.locator("#gold-pf").evaluate("(el)=>el.scrollWidth <= el.clientWidth+1")
                assert not errors, errors
                ctx.close()
                print(f"PASS {width}px: offline portfolio, currency isolation, valid estimate, saved holdings on relaunch")
            browser.close()
        server.shutdown()

