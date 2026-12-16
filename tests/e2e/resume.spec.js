import {test,expect} from '@playwright/test'
test('resume context survives reload',async({page},testInfo)=>{
  await page.goto(process.env.TEST_URL||'http://localhost:4176')
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('New here? Create account')
  await page.getByLabel('Name').fill('Tanisha')
  await page.getByLabel('Email').fill(crypto.randomUUID()+'@example.org')
  await page.getByLabel('Password').fill(crypto.randomUUID())
  await click('Create account')
  await page.getByLabel('Quick add').fill('Write report today 15m')
  await click('Add')
  await expect(page.locator('.row')).toHaveCount(1)
  await click('Start focus')
  await click('Pause & save')
  await page.getByLabel('Next action').fill('Test registration')
  await click('Save stopping point')
  await expect(page.locator('article')).toContainText('Test registration')
  await page.reload()
  await expect(page.locator('article')).toContainText('Test registration')
  await page.screenshot({path:testInfo.outputPath('today.png'),fullPage:true,animations:'disabled'})
  await click('Resume task')
  await expect(page.locator('dialog')).toContainText('Test registration')
  await page.screenshot({path:testInfo.outputPath('focus.png'),animations:'disabled'})
  await page.locator('dialog').getByRole('button',{name:'Complete',exact:true}).click()
  await expect(page.locator('.done')).toHaveCount(1)
})

test('mobile page navigation supports history and reduced motion',async({page},testInfo)=>{
  await page.setViewportSize({width:375,height:812})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(process.env.TEST_URL||'http://localhost:4176')
  await page.getByText('New here? Create account').click()
  await page.getByLabel('Name').fill('Planner')
  await page.getByLabel('Email').fill(crypto.randomUUID()+'@example.org')
  await page.getByLabel('Password').fill(crypto.randomUUID())
  await page.getByRole('button',{name:'Create account'}).click()
  for(const [name,selector] of Object.entries({Today:'.day-progress',Tasks:'.tabs',Calendar:'.month',Insights:'.report'})){
    await page.getByRole('link',{name,exact:true}).click()
    await expect(page.locator(selector)).toBeVisible()
    await page.screenshot({path:testInfo.outputPath('mobile-'+name+'.png'),fullPage:true,animations:'disabled'})
    await expect(page.locator('.board')).toHaveCSS('animation-name','none')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  }
  await page.goBack()
  await expect(page.locator('.month')).toBeVisible()
})

test('dictation creates editable drafts before any write',async({page},testInfo)=>{
  await page.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){
        const result=[{transcript:'Call Mom tomorrow at noon next task Read daily at 9 pm'}]
        result.isFinal=true
        this.onresult({resultIndex:0,results:[result]})
      }
      stop(){this.onend()}
      abort(){}
    }
  })
  let writes=0
  page.on('request',req=>{if(req.method()==='POST'&&req.url().endsWith('/api/tasks'))writes++})
  await page.goto(process.env.TEST_URL||'http://localhost:4176')
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('New here? Create account')
  await page.getByLabel('Name').fill('Test')
  await page.getByLabel('Email').fill(crypto.randomUUID()+'@example.org')
  await page.getByLabel('Password').fill(crypto.randomUUID())
  await click('Create account')
  await click('Voice add')
  await click('Start speaking')
  await click('Stop listening')
  await click('Review tasks')
  await expect(page.locator('dialog fieldset')).toHaveCount(2)
  await page.screenshot({path:testInfo.outputPath('voice-review.png'),fullPage:true,animations:'disabled'})
  await page.getByLabel('Title',{exact:true}).first().fill('Call home')
  await page.getByTitle('Remove draft').last().click()
  expect(writes).toBe(0)
  await click('Save 1 task')
  await expect(page.locator('.row')).toContainText('Call home')
  expect(writes).toBe(1)
})
