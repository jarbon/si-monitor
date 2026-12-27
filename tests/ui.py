from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 for w in (1060,375):
  t=b.new_page(viewport=dict(width=w,height=850));errors=[];t.on('pageerror',lambda err:errors.append(str(err)))
  t.goto((Path.home()/'Library/Application Support/SI Monitor/dashboard.html').as_uri())
  for i in range(3):
   t.locator('nav button').nth(i).click(timeout=3000)

   assert not errors,errors
   assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,i)
   if i==0:
    t.select_option('select',label='Changes')
    t.select_option('select',label='Cards')
    t.locator('input').fill('Claude');assert t.locator('#list a').count()
   if i==1:
    assert t.locator('circle').count()>=14
    t.locator('[data-choice="Anthropic"]').click();assert t.locator('circle').count()>=22
   if i==2:
    if t.locator('[data-example]').inner_text()=='Simulation':t.locator('[data-example]').click()
    t.locator('#sparse').click();assert t.locator('circle').count()==4
    t.locator('#record').click()
    t.locator('[data-example]').click()
  print(w,'passed')
