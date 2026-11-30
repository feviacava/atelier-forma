import os
import asyncio, json
from playwright.async_api import async_playwright
MOCK = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'mock','supabase-mock.js')).read()
CONFIG = "export const SUPABASE_URL = 'https://mock.supabase.co'; export const SUPABASE_ANON_KEY = 'anon'; export const APP_VERSION = 'teste';"
async def main():
    errs=[]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        await ctx.route('https://esm.sh/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=MOCK, headers={'Access-Control-Allow-Origin':'*'}))
        await ctx.route('**/js/config.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=CONFIG))
        pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console: '+m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(800)
        await pg.screenshot(path='shots/80_login.png')
        # cadastro
        await pg.click('[data-mode="signup"]')
        await pg.fill('input[name=name]','Usuária Teste A'); await pg.fill('input[name=email]','conta-a@exemplo-teste.com'); await pg.fill('input[name=password]','123456')
        await pg.click('button[type=submit]'); await pg.wait_for_timeout(800)
        print('após cadastro:', await pg.inner_text('h1'))
        await pg.click('[data-next]')
        await pg.click('[data-chips="goal"] [data-value="massa"]'); await pg.click('[data-next]')
        await pg.click('[data-next]'); await pg.click('[data-next]'); await pg.click('[data-next]'); await pg.click('[data-skip]')
        await pg.click('[data-finish]'); await pg.wait_for_timeout(800)
        # treino
        await pg.click('.tabbar a[data-tab="treino"]'); await pg.wait_for_timeout(500)
        c = pg.locator('.ex-card >> nth=0')
        await c.locator('.set-in >> nth=0').fill('30'); await c.locator('.set-check >> nth=0').click(); await pg.wait_for_timeout(300)
        await pg.locator('[data-save]').evaluate("e=>e.scrollIntoView({block:'center'})"); await pg.click('[data-save]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act="yes"]'); await pg.wait_for_timeout(800); await pg.click('.sheet-x >> nth=-1')
        kinds = await pg.evaluate("JSON.parse(sessionStorage.getItem('mock-supabase')).items.map(i=>i.kind)")
        print('no servidor:', sorted(set(kinds)), len(kinds))
        # conflito: este aparelho fica offline e edita a medida; "outro aparelho" grava uma versão mais nova no servidor
        await pg.evaluate("window.__mockOffline = true")
        await pg.click('.tabbar a[data-tab="evolucao"]'); await pg.wait_for_timeout(400)
        await pg.click('[data-newm]'); await pg.wait_for_timeout(300)
        await pg.fill('#mf [name=weight]', '60'); await pg.click('#mf [type=submit]'); await pg.wait_for_timeout(300)
        q = await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('af:queue')).map(k=>JSON.parse(localStorage.getItem(k)).length)[0]")
        print('na fila (offline):', q)
        mid = await pg.evaluate("JSON.parse(Object.entries(localStorage).find(([k])=>k.startsWith('af:data:') && k!=='af:data:local')[1]).measures.slice(-1)[0].id")
        # outro aparelho grava a mesma medida com hora mais nova direto no servidor
        await pg.evaluate("""(mid)=>{const d=JSON.parse(sessionStorage.getItem('mock-supabase'));const uid=d.session.user.id;
          d.items.push({user_id:uid,id:'measure:'+mid,kind:'measure',date:null,updated_at:'2999-01-01T00:00:00Z',data:{id:mid,date:'2026-11-30',weight:61,_ts:'2999-01-01T00:00:00Z',circ:{}}});
          sessionStorage.setItem('mock-supabase',JSON.stringify(d))}""", mid)
        # este aparelho volta a ficar online e envia a versão antiga
        await pg.evaluate("window.__mockOffline = false"); await pg.evaluate("window.dispatchEvent(new Event('online'))"); await pg.wait_for_timeout(1200)
        srv = await pg.evaluate("(mid)=>JSON.parse(sessionStorage.getItem('mock-supabase')).items.filter(i=>i.id==='measure:'+mid).map(i=>i.data.weight)", mid)
        print('no servidor depois de reconectar:', srv, '(esperado [61])')
        await pg.reload(); await pg.wait_for_timeout(1500)
        loc = await pg.evaluate("(mid)=>JSON.parse(Object.entries(localStorage).find(([k])=>k.startsWith('af:data:') && k!=='af:data:local')[1]).measures.filter(m=>m.id===mid).map(m=>m.weight)", mid)
        print('no aparelho depois de recarregar:', loc, '(esperado [61])')
        # edição offline que ainda não subiu não some ao recarregar
        await pg.evaluate("window.__mockOffline = true")
        await pg.click('.tabbar a[data-tab="cardio"]'); await pg.wait_for_timeout(400)
        await pg.click('[data-chips="mod"] [data-value="Bicicleta"]'); await pg.fill('#c-min','25'); await pg.click('[data-save]'); await pg.wait_for_timeout(400)
        await pg.reload(); await pg.wait_for_timeout(1500)
        n = await pg.evaluate("JSON.parse(Object.entries(localStorage).find(([k])=>k.startsWith('af:data:') && k!=='af:data:local')[1]).cardio.length")
        print('cardio feito offline continua após recarregar:', n)
        print(errs)
asyncio.run(main())
