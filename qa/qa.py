import sys, subprocess, time, os
from playwright.sync_api import sync_playwright
dist='/home/claude/afina/app/dist-artifact'
srv=subprocess.Popen(['python3','-m','http.server','8765','-d',dist],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
theme=sys.argv[1] if len(sys.argv)>1 else 'light'
out=f'shots/{theme}'; os.makedirs(out,exist_ok=True)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/home/claude/afina/qa/code.y4m'])
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=theme,permissions=['camera'])
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append('console: '+m.text))
    pg.goto('http://localhost:8765/'); pg.wait_for_timeout(900)
    n=[0]
    def shot(name,full=True):
        n[0]+=1; pg.screenshot(path=f'{out}/{n[0]:02d}-{name}.png',full_page=full)
    shot('bienvenida',False)
    pg.get_by_text('Ver la app con datos de ejemplo').click(); pg.wait_for_timeout(800); shot('hoy')
    # marcar pasos de la mañana
    boxes=pg.locator('.slot--AM .step__check'); 
    for i in range(boxes.count()): boxes.nth(i).click(); pg.wait_for_timeout(250)
    pg.wait_for_timeout(500); shot('hoy-manana-hecha',False)
    pg.wait_for_timeout(1800)
    if pg.locator('.sheet').count(): shot('logro',False); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    if pg.locator('.discovery-cta').count(): pg.locator('.discovery-cta').click(); pg.wait_for_timeout(500); shot('descubrimiento',False); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.locator('.sun-cta').click(); pg.wait_for_timeout(400); shot('sol-setup',False)
    pg.get_by_role('button',name='Activar hasta').click(); pg.wait_for_timeout(600)
    pg.get_by_text('Demo: adelantar 1 h').click(); pg.get_by_text('Demo: adelantar 1 h').click(); pg.wait_for_timeout(300)
    pg.locator('.sun').scroll_into_view_if_needed(); shot('sol-activo',False)
    pg.get_by_role('button',name='Ya he reaplicado').click(); pg.wait_for_timeout(700); shot('sol-reaplicado',False)
    pg.wait_for_timeout(2500)
    while pg.locator('.sheet').count(): pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.locator('.tab',has_text='Armario').click(); pg.wait_for_timeout(600); shot('armario')
    pg.locator('.tile').first.click(); pg.wait_for_timeout(600); shot('producto')
    pg.locator('.topbar .iconbtn').first.click(); pg.wait_for_timeout(300)
    # escáner con cámara falsa
    pg.locator('.fab').click(); pg.wait_for_timeout(500); shot('anadir')
    pg.locator('.scanhero').click(); pg.wait_for_timeout(700); shot('camara',False)
    pg.wait_for_selector('.review',timeout=12000); pg.wait_for_timeout(500); shot('revision')
    pg.locator('.review .btn--primary').last.click(); pg.wait_for_timeout(700); shot('guardado',False)
    pg.get_by_role('button',name='Listo').click(); pg.wait_for_timeout(300)
    pg.locator('.tab',has_text='Progreso').click(); pg.wait_for_timeout(600); shot('progreso')
    pg.locator('.tab',has_text='Perfil').click(); pg.wait_for_timeout(500); shot('perfil')
    print('ERRORS',errs)
    b.close()
finally: srv.terminate()
