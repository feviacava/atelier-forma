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
        D = "JSON.parse(sessionStorage.getItem('mock-supabase'))"
        cache = "JSON.parse(Object.entries(localStorage).find(([k])=>k.startsWith('af:data:') && k!=='af:data:local')[1])"
        # ---------- fotos ----------
        await pg.click('.tabbar a[data-tab="evolucao"]'); await pg.wait_for_timeout(400)
        await pg.click('[data-addph]'); await pg.wait_for_timeout(300)
        await pg.set_input_files('#phf input[name=frente]', '/tmp/f1.jpg'); await pg.click('#phf button[type=submit]'); await pg.wait_for_timeout(1500)
        print('foto: arquivos no armazenamento =', await pg.evaluate(f"Object.keys({D}.files).length"), '| fichas =', await pg.evaluate(f"{cache}.photos.length"))
        await pg.evaluate("window.__mockStorageFail = true")
        await pg.click('#photos-host [data-view] >> nth=0'); await pg.wait_for_timeout(500)
        await pg.click('[data-delph]'); await pg.click('[data-act="yes"] >> nth=-1'); await pg.wait_for_timeout(600)
        print('falha ao excluir: arquivo =', await pg.evaluate(f"Object.keys({D}.files).length"), '| ficha mantida =', await pg.evaluate(f"{cache}.photos.length"), '| aviso:', (await pg.locator('.toast').last.inner_text()))
        await pg.evaluate("window.__mockStorageFail = false")
        await pg.click('[data-delph]'); await pg.click('[data-act="yes"] >> nth=-1'); await pg.wait_for_timeout(800)
        print('exclusão ok: arquivo =', await pg.evaluate(f"Object.keys({D}.files).length"), '| ficha =', await pg.evaluate(f"{cache}.photos.length"))
        try: await pg.click('.sheet-x >> nth=-1', timeout=1500)
        except Exception: pass
        # ---------- exclusão de registro não é recriada por aparelho offline ----------
        await pg.click('.tabbar a[data-tab="cardio"]'); await pg.wait_for_timeout(400)
        await pg.click('[data-chips="mod"] [data-value="Bicicleta"]'); await pg.fill('#c-min','25'); await pg.click('[data-save]'); await pg.wait_for_timeout(800)
        cid = await pg.evaluate(f"{cache}.cardio[0].id")
        old = await pg.evaluate(f"(cid)=>{D}.items.find(i=>i.id==='cardio:'+cid)", cid)
        await pg.click('[data-del]'); await pg.click('[data-act="yes"] >> nth=-1'); await pg.wait_for_timeout(800)
        row = await pg.evaluate(f"(cid)=>{D}.items.find(i=>i.id==='cardio:'+cid)", cid)
        print('excluído vira registro apagado no servidor:', row['data'].get('_deleted'))
        # outro aparelho, offline desde antes, envia a versão antiga
        await pg.evaluate("""async (old)=>{ const m = await import('https://esm.sh/@supabase/supabase-js@2'); const c = m.createClient(); await c.from('items').upsert({...old, data:{...old.data, minutes: 99}}); }""", old)
        row2 = await pg.evaluate(f"(cid)=>{D}.items.find(i=>i.id==='cardio:'+cid)", cid)
        await pg.reload(); await pg.wait_for_timeout(1500)
        print('versão antiga não recria o registro:', row2['data'].get('_deleted') is True, '| cardio no aparelho:', await pg.evaluate(f"{cache}.cardio.length"))
        # ---------- relógio adiantado não trava edições ----------
        r = await pg.evaluate("""async ()=>{ const m = await import('https://esm.sh/@supabase/supabase-js@2'); const c = m.createClient(); const uid = JSON.parse(sessionStorage.getItem('mock-supabase')).session.user.id;
           await c.from('items').upsert({user_id: uid, id:'settings', kind:'settings', data:{_ts:'2999-01-01T00:00:00Z', x:1}, updated_at:'2999-01-01T00:00:00Z'});
           return JSON.parse(sessionStorage.getItem('mock-supabase')).items.find(i=>i.id==='settings').updated_at.slice(0,4) }""")
        print('carimbo no futuro é corrigido para agora:', r != '2999')
        # ---------- excluir conta ----------
        await pg.evaluate("window.__mockNoFunction = true")
        await pg.click('#profile-btn'); await pg.wait_for_timeout(400)
        await pg.click('[data-a="delaccount"]'); await pg.click('[data-act="yes"] >> nth=-1'); await pg.wait_for_timeout(300)
        await pg.click('[data-act="yes"] >> nth=-1'); await pg.wait_for_timeout(1500)
        left = await pg.evaluate(f"(()=>{{const d={D};return [d.items.length, Object.keys(d.files).length, Object.keys(d.users).length, !!d.session]}})()")
        print('após excluir conta → itens, fotos, logins, sessão:', left)
        print('aviso:', await pg.locator('.toast').last.inner_text())
        print(errs)
asyncio.run(main())
