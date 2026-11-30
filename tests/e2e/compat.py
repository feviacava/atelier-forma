import os
"""Teste de compatibilidade: mesmo roteiro em WebKit (motor do Safari), Chromium e Firefox,
com tamanhos e características de iPhone, iPad, Android, tablet e computador."""
import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/'

async def flow(pg, name, shots, mobile=True):
    os.makedirs(shots, exist_ok=True)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.on('console', lambda m: errs.append('console ' + m.text) if m.type == 'error' else None)
    res = {}
    await pg.goto(BASE); await pg.wait_for_timeout(900)
    # cadastro
    await pg.fill('#ob-name', 'Teste')
    await pg.fill('#ob-birth', '1999-04-12')
    await pg.dispatch_event('#ob-birth', 'change')
    res['data_nasc'] = await pg.input_value('#ob-birth')
    await pg.fill('#ob-height', '1,65'); await pg.fill('#ob-weight', '62,5')
    await pg.click('[data-next]')
    await pg.click('[data-chips="goal"] [data-value="recomposicao"]'); await pg.click('[data-chips="level"] [data-value="intermediario"]')
    await pg.click('[data-next]'); await pg.click('[data-chips="days"] [data-value="4"]'); await pg.click('[data-next]')
    await pg.click('[data-next]')
    await pg.click('[data-chips="focus"] [data-value="Glúteos"]')
    await pg.click('[data-chips^="limits_Dor"] [data-value="joelho"]')
    await pg.click('[data-next]'); await pg.click('[data-next]'); await pg.wait_for_timeout(300)
    await pg.click('[data-finish]'); await pg.wait_for_timeout(900)
    prof = await pg.evaluate("JSON.parse(localStorage.getItem('af:data:local')).profile")
    res['altura_peso'] = [prof['height'], prof['weight']]
    # cada aba: sem rolagem lateral e com a barra de abas visível
    over = {}
    for tab in ['inicio', 'treino', 'biblioteca', 'cardio', 'evolucao']:
        await pg.click(f'.tabbar a[data-tab="{tab}"]'); await pg.wait_for_timeout(500)
        over[tab] = await pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
        if tab in ('treino', 'cardio'): await pg.screenshot(path=f'{shots}/{name}_{tab}.png')
    res['rolagem_lateral'] = [k for k, v in over.items() if v]
    res['abas_visiveis'] = await pg.is_visible('.tabbar')
    # treino: preparação, série, cronômetro de descanso
    await pg.click('.tabbar a[data-tab="treino"]'); await pg.wait_for_timeout(500)
    res['preparacao_itens'] = await pg.locator('.warm li').count()
    card = pg.locator('.ex-card').first
    await card.locator('.set-in').first.fill('40,5')
    await card.locator('.set-check').first.click(); await pg.wait_for_timeout(600)
    res['cronometro_descanso'] = await pg.evaluate("!!document.querySelector('.rest.on, .rest-bar.on, body.rest-on')")
    await pg.evaluate("document.querySelector('[data-save]').scrollIntoView({block:'center'})")
    await pg.click('[data-save]'); await pg.wait_for_timeout(400)
    await pg.click('[data-act="yes"] >> nth=-1'); await pg.wait_for_timeout(700)
    s = await pg.evaluate("JSON.parse(localStorage.getItem('af:data:local')).sessions")
    res['treino_salvo_kg'] = s[0]['entries'][0]['sets'][0]['kg'] if s else None
    await pg.click('.sheet-x >> nth=-1'); await pg.wait_for_timeout(400)
    # ficha + voltar do navegador fecha a ficha
    await pg.click('.tabbar a[data-tab="biblioteca"]'); await pg.wait_for_timeout(400)
    await pg.click('.lib-item[data-ex="hip_thrust_bb"]'); await pg.wait_for_timeout(700)
    res['foto_real_carregou'] = await pg.evaluate("(()=>{const i=document.querySelector('.sheet [data-exphoto] img');return !!(i&&i.complete&&i.naturalWidth)})()")
    await pg.go_back(); await pg.wait_for_timeout(500)
    res['voltar_fecha_ficha'] = (await pg.locator('.sheet-wrap').count()) == 0 and (await pg.evaluate('location.hash')) == '#biblioteca'
    # cardio
    await pg.click('.tabbar a[data-tab="cardio"]'); await pg.wait_for_timeout(400)
    await pg.click('[data-chips="mod"] [data-value="Pular corda"]'); await pg.fill('#c-min', '15')
    res['corda_sem_km'] = not await pg.is_visible('#c-km')
    await pg.click('[data-save]'); await pg.wait_for_timeout(300)
    c = await pg.evaluate("JSON.parse(localStorage.getItem('af:data:local')).cardio.length")
    res['cardio_salvo'] = c == 1
    # medida
    await pg.click('.tabbar a[data-tab="evolucao"]'); await pg.wait_for_timeout(400)
    await pg.click('[data-newm]'); await pg.wait_for_timeout(300)
    await pg.fill('#mf [name=weight]', '62,3'); await pg.click('#mf [type=submit]'); await pg.wait_for_timeout(300)
    m = await pg.evaluate("JSON.parse(localStorage.getItem('af:data:local')).measures")
    res['medida_salva'] = any(x.get('weight') == 62.3 for x in m)
    # recarregar mantém os dados (armazenamento local)
    await pg.reload(); await pg.wait_for_timeout(900)
    res['dados_apos_recarregar'] = await pg.evaluate("JSON.parse(localStorage.getItem('af:data:local')).sessions.length") == 1
    res['erros'] = errs[:5]
    return res

async def main():
    async with async_playwright() as p:
        D = p.devices
        targets = [
            ('iphone13_safari', p.webkit, D['iPhone 13']),
            ('iphone_se_safari', p.webkit, D['iPhone SE']),
            ('iphone15promax_safari', p.webkit, D['iPhone 15 Pro Max']),
            ('ipad_safari', p.webkit, D['iPad (gen 7)']),
            ('ipad_pro_paisagem', p.webkit, D['iPad Pro 11 landscape']),
            ('mac_safari', p.webkit, {'viewport': {'width': 1440, 'height': 900}}),
            ('pixel7_chrome', p.chromium, D['Pixel 7']),
            ('galaxy_s9_chrome', p.chromium, D['Galaxy S9+']),
            ('galaxy_tab_chrome', p.chromium, D['Galaxy Tab S4']),
            ('pc_chrome', p.chromium, {'viewport': {'width': 1366, 'height': 768}}),
            ('pc_firefox', p.firefox, {'viewport': {'width': 1280, 'height': 800}}),
        ]
        only = sys.argv[1:] or None
        out = {}
        for name, bt, opts in targets:
            if only and name not in only: continue
            b = await bt.launch()
            ctx = await b.new_context(**opts)
            pg = await ctx.new_page()
            try:
                out[name] = await flow(pg, name, os.path.join(os.path.dirname(os.path.abspath(__file__)),'capturas'))
            except Exception as e:
                out[name] = {'FALHOU': str(e).split('\n')[0]}
            await b.close()
            print(name, json.dumps(out[name], ensure_ascii=False), flush=True)

asyncio.run(main())
