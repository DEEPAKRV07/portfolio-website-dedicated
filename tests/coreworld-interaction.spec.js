import { test, expect } from '@playwright/test';
import { openPortfolioMenu } from './portfolio-menu.mjs';

test('narrow touch navigation exposes every section without a clipped link rail', async ({browser,baseURL})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const page=await context.newPage();
  try {
  await page.goto('./');
  const navigation=page.locator('.section-navigation');
  await expect(page.locator('#foundry')).toHaveAttribute('data-render','webgl');
  await expect(page.getByRole('button',{name:'Menu'})).toHaveAttribute('aria-expanded','false');
  await page.getByRole('button',{name:'Menu'}).tap();
  await expect(navigation.locator('a[data-section]')).toHaveCount(8);
  await expect(navigation.getByRole('link',{name:'Contact',exact:true})).toBeVisible();
  await expect(navigation).toHaveJSProperty('scrollWidth',await navigation.evaluate(node=>node.clientWidth));
  await navigation.getByRole('link',{name:'Experience',exact:true}).tap();
  await expect(page.locator('#foundry')).toHaveAttribute('data-destination','experience');
  } finally {
    await context.close();
  }
});

test('manual probe steering, touch controls, inspection and automatic route recovery', async ({page})=>{
  test.setTimeout(120_000);
  await page.goto('./');
  await expect(page.locator('#foundry')).toHaveAttribute('data-render','webgl');
  const canvas=page.locator('.scene-stage > canvas');
  const snapshot=()=>page.evaluate(()=>window.__foundry.snapshot());
  await canvas.focus();
  const journey=(await snapshot()).navigation.journeyId;
  const start=(await snapshot()).navigation.pose;
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#foundry')).toHaveAttribute('data-destination','experience');
  await expect(page.locator('#foundry')).toHaveAttribute('data-navigation','travelling');
  await expect.poll(async()=>{const pose=(await snapshot()).navigation.pose;return Math.hypot(pose.x-start.x,pose.z-start.z);},{timeout:30_000}).toBeGreaterThan(.05);
  await page.getByRole('button',{name:'Skip travel'}).click();
  await expect(page.locator('#foundry')).toHaveAttribute('data-navigation','docked');
  expect((await snapshot()).navigation.journeyId).toBe(journey+1);
  await page.keyboard.press('Alt+0');
  await expect(page.locator('#foundry')).toHaveAttribute('data-destination','overview');
  if (await page.locator('#foundry').getAttribute('data-navigation') === 'travelling')
    await page.getByRole('button',{name:'Skip travel'}).click();
  await expect(page.locator('#foundry')).toHaveAttribute('data-navigation','docked');
  const initial=(await snapshot()).navigation.pose;
  await page.getByText('Pilot probe',{exact:true}).click();
  await page.keyboard.down('d');
  await page.waitForTimeout(1000);
  await page.keyboard.up('d');
  await expect.poll(async()=>(await snapshot()).navigation.pose.x,{timeout:15_000}).toBeGreaterThan(initial.x+.05);
  expect((await snapshot()).navigation.status).toBe('exploring');
  const left=page.getByRole('button',{name:'Left',exact:true});
  const before=(await snapshot()).navigation.pose.x;
  const point=await left.boundingBox();
  await page.mouse.move(point.x+point.width/2,point.y+point.height/2);
  await page.mouse.down();await page.waitForTimeout(1000);await page.mouse.up();
  await expect.poll(async()=>(await snapshot()).navigation.pose.x,{timeout:15_000}).toBeLessThan(before-.05);
  await canvas.focus();
  await page.keyboard.press('e');
  await openPortfolioMenu(page);
  await page.getByRole('link',{name:'Projects',exact:true}).click();
  if (await page.locator('#foundry').getAttribute('data-navigation') === 'travelling')
    await page.getByRole('button',{name:'Skip travel'}).click();
  await expect(page.locator('#foundry')).toHaveAttribute('data-navigation','docked');
  await expect(page.locator('.foundry-screen-view')).toBeVisible();
  await page.getByRole('combobox',{name:'Choose a project to show on the monitor'}).selectOption('football');
  await expect(page).toHaveURL(/football\/screen$/);
  await expect(page.locator('.foundry-screen-view video')).toBeVisible();
  expect((await snapshot()).navigation.status).toBe('docked');
});

test('the static reader works with scripting disabled and the graphics fallback keeps all content', async ({browser,baseURL})=>{
  const context=await browser.newContext({javaScriptEnabled:false});
  const page=await context.newPage();
  await page.goto(new URL('read.html',baseURL).href);
  for(const heading of ['About','Experience','Projects','Skills','Education','Contact'])
    await expect(page.getByRole('heading',{name:heading,exact:true,level:2})).toBeVisible();
  await expect(page.locator('video')).toHaveCount(1);
  await expect(page.getByRole('link',{name:'Resume PDF',exact:true})).toHaveAttribute('href',/my_resume.pdf$/);
  await context.close();
  const fallback=await browser.newPage();
  await fallback.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:original.call(this,type,...args);};
  });
  await fallback.goto(baseURL);
  await expect(fallback.locator('#foundry')).toHaveAttribute('data-render','reading');
  await fallback.getByRole('link',{name:'Experience',exact:true}).click();
  await expect(fallback.locator('.timeline-entry').first()).toBeVisible();
  await fallback.close();
});
