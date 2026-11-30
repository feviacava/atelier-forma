import os
import asyncio, json
from playwright.async_api import async_playwright
AXE = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','node_modules','axe-core','axe.min.js')).read()
async def audit(pg, label, out):
    await pg.add_script_tag(content=AXE)
    r = await pg.evaluate("""async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,help:v.help,ex:v.nodes.slice(0,40).map(n=>n.target.join(' ')+' :: '+(n.failureSummary||'').split('\\n').slice(1,2).join(''))}))}""")
    out[label] = r
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); out = {}
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(800)
        await audit(pg, 'cadastro', out)
        await pg.fill('#ob-name','Ana'); await pg.fill('#ob-birth','1995-01-01'); await pg.fill('#ob-height','165'); await pg.fill('#ob-weight','60')
        for i in range(6):
            if i==1: await pg.click('[data-chips="goal"] [data-value="massa"]')
            await pg.click('[data-next]'); await pg.wait_for_timeout(200)
        await audit(pg, 'sugestão', out)
        await pg.click('[data-finish]'); await pg.wait_for_timeout(800)
        for tab in ['inicio','treino','biblioteca','cardio','evolucao']:
            await pg.click(f'.tabbar a[data-tab="{tab}"]'); await pg.wait_for_timeout(500); await audit(pg, tab, out)
        await pg.click('.tabbar a[data-tab="biblioteca"]'); await pg.wait_for_timeout(300); await pg.click('.lib-item >> nth=0'); await pg.wait_for_timeout(500); await audit(pg, 'ficha', out)
        agg = {}
        for k, vs in out.items():
            for v in vs: agg.setdefault(v['id'], {'impact': v['impact'], 'help': v['help'], 'telas': [], 'ex': v['ex']})['telas'].append(f"{k}({v['n']})")
        cols = await pg.evaluate("1")
        for k, v in agg.items(): print(f"{v['impact']:9s} {k}: {v['help']} | {', '.join(v['telas'])}\n     ex: {v['ex']}")
        if not agg: print('nenhuma violação WCAG A/AA encontrada')
asyncio.run(main())
