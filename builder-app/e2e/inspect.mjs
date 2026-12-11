import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { serveBuilder } from './server.mjs';
const server=await serveBuilder();
await mkdir(new URL('./out/',import.meta.url),{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Users/dariu/AppData/Local/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--disable-dev-shm-usage']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('console',msg=>console.log('console',msg.type(),msg.text().slice(0,1000)));
 page.on('pageerror',error=>console.log('pageerror',error.message));
 page.on('response',res=>{if(res.status()>=400)console.log('HTTP',res.status(),res.url());});
 await page.goto(server.base+'/builder/');
 await page.waitForSelector('canvas',{timeout:60000});
 console.log('BODY',await page.locator('body').innerText());
 await page.screenshot({path:new URL('./out/inspect-desktop.png',import.meta.url).pathname.replace(/^\/(\w:)/,'$1')});
} finally {await browser.close();await server.close();}
