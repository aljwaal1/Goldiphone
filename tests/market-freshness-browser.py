"""Run with Playwright: CHROMIUM_EXEC=/path/to/chromium python tests/market-freshness-browser.py."""
import datetime as dt, json, os, re
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root))
Thread(target=server.serve_forever,daemon=True).start()
site=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    opts={'executable_path':os.environ['CHROMIUM_EXEC']} if 'CHROMIUM_EXEC' in os.environ else {}
    b=p.chromium.launch(**opts,args=['--no-sandbox'])
    for width in (320,390):
        ctx=b.new_context(viewport={'width':width,'height':820},is_mobile=True,has_touch=True)
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        now=dt.datetime.now(dt.timezone.utc)
        d3=(now-dt.timedelta(days=3)).date().isoformat()
        d2=(now-dt.timedelta(days=2)).date().isoformat()
        d1=(now-dt.timedelta(days=1)).date().isoformat()
        remote={'stamp':(now-dt.timedelta(days=1,hours=1)).isoformat(),'price':2100,'fails':False}
        def handler(route):
            url=route.request.url
            if '127.0.0.1' in url:return route.continue_()
            if remote['fails']: return route.abort()
            if 'gold-api.com' in url:
                value={'price':remote['price'],'updatedAt':remote['stamp'],'currency':'USD'}
            elif 'stooq.com' in url:
                return route.fulfill(status=200,body=f'Date,Open,High,Low,Close\n{d3},,,,{1900}\n{d2},,,,{1950}')
            elif 'coingecko.com' in url:
                value={'prices':[[int(now.timestamp()*1000),90000]]}
            else:value=[{'date':d1,'quote':'EUR','rate':.93}]
            return route.fulfill(status=200,json=value)
        ctx.route(re.compile(r'^https?://'),handler)
        page.goto(site);page.wait_for_function('!!navigator.serviceWorker.controller')
        expect(page.locator('#marketStatus')).to_contain_text('بيانات سابقة',timeout=3000)
        expect(page.locator('#lastUpdate')).to_contain_text(d1)
        assert page.evaluate("JSON.parse(localStorage.market_cache_v5).assets.gold.map(p=>p.date)") == [d3,d2,d1]
        expect(page.locator('#heroPrice')).to_contain_text('2,100.00')
        remote['stamp']=(now-dt.timedelta(minutes=1)).isoformat()
        page.locator('#refreshBtn').click()
        expect(page.locator('#marketStatus')).to_contain_text('حسب المصدر')
        page.locator('[data-base="EUR"]').click()
        expect(page.locator('#marketStatus')).to_contain_text('صرف مرجعي')
        expect(page.locator('#heroPrice')).to_contain_text('1,953.00')
        page.locator('[data-base="USD"]').click()
        remote['price']=None
        remote['stamp']=None
        page.locator('#refreshBtn').click()
        expect(page.locator('#marketStatus')).to_contain_text('بيانات سابقة')
        expect(page.locator('#heroPrice')).to_contain_text('1,950.00')
        remote['fails']=True
        ctx.set_offline(True);page.reload()
        expect(page.locator('#marketStatus')).to_contain_text('محفوظة')
        expect(page.locator('#heroPrice')).to_contain_text('1,950.00')
        page.locator('#goldWeight').fill('10');page.locator('#goldOunce').fill('2000')
        expect(page.locator('#goldCalcResult')).to_contain_text('الإجمالي')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors,errors
        ctx.close()
        print(f'PASS {width}px stale/fresh/missing quote, reference FX, cached offline and manual calculator')
