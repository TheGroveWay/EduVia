import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser=await chromium.launch({
  executablePath:process.env.BROWSER_EXECUTABLE || undefined,
  headless:true,
  args:process.env.BROWSER_NO_SANDBOX==='1'?['--no-sandbox','--disable-dev-shm-usage']:[],
});
const base=process.env.DEMO_URL || 'http://127.0.0.1:3000';
const errors=[];
const attach=(page)=>page.on('pageerror',err=>errors.push(err.message));
async function signIn(page, role) {
  await page.locator('[data-role="'+role+'"]').click();
  await page.locator('#signin').click();
  await page.locator('#logout').waitFor();
}
async function switchTo(page, role) {
  await page.locator('#logout').click();
  await signIn(page,role);
}

try {
  const desktop=await browser.newContext();
  const page=await desktop.newPage(); attach(page);
  await page.goto(base);
  await page.locator('#start').click();
  await signIn(page,'Teacher');
  await page.locator('nav [data-page=assignments]').click();
  await page.locator('#add').click();
  await page.locator('#f-title').fill('Kingston coding exercise');
  await page.locator('#f-subject').fill('Computing');
  await page.locator('#f-classroom').selectOption('7A');
  await page.locator('#f-description').fill('Explain one way to sort a list.');
  await page.getByRole('button',{name:'Save record'}).click();
  await page.getByRole('cell',{name:'Kingston coding exercise'}).waitFor();
  await switchTo(page,'Student');
  await page.locator('nav [data-page=submissions]').click();
  await page.locator('#add').click();
  await page.locator('#f-assignment').selectOption({label:'Kingston coding exercise'});
  await page.locator('#f-response').fill('Compare two items at a time.');
  await page.getByRole('button',{name:'Save record'}).click();
  await page.getByRole('cell',{name:'Compare two items at a time.'}).waitFor();
  await switchTo(page,'Teacher');
  await page.locator('nav [data-page=submissions]').click();
  await page.getByRole('cell',{name:'Compare two items at a time.'}).waitFor();
  await page.reload();
  await page.locator('#logout').waitFor();
  await page.locator('nav [data-page=submissions]').click();
  await page.getByRole('cell',{name:'Compare two items at a time.'}).waitFor();

  const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await mobile.newPage();attach(p);
  await p.goto(base);
  await p.locator('#start').click();
  await signIn(p,'Student');
  await p.locator('nav [data-page=assignments]').click();
  assert.equal(await p.getByRole('cell',{name:'Kingston coding exercise'}).count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('Browser passed: teacher creates assignment, student submits, teacher reviews, reload retains records, separate mobile visitor is isolated.');
} finally {
  await browser.close();
}
