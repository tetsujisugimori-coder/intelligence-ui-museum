'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const {execFileSync} = require('node:child_process');
const {chromium, webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const site = path.resolve(process.argv[2]);
const outputs = path.resolve(process.argv[3]);
const portal = '/docs/research/iphone-common/';
const get = (page, id) => page.locator('#' + id);
const viewport = {width: 375, height: 812};
const output = (engine, name) => console.log('PASS', engine, name);
const notes = (page, i = '01') => get(page, 'IP-' + i + '-notes');
const result = (page, i = '01') => get(page, 'IP-' + i + '-result');
const saved = page => get(page, 'storage-status').getAttribute('data-state');
const input = async (page, text = '観測入力') => {
  await result(page).selectOption('PASS');
  await notes(page).fill(text);
  assert.equal(await saved(page), 'saved');
};
const ready = async (page, origin) => {
  await page.goto(origin + portal);
  await result(page).waitFor();
  await get(page, 'device').waitFor();
};
const accept = async (page, action, yes = true) => {
  page.once('dialog', dialog => yes ? dialog.accept() : dialog.dismiss());
  await get(page, action).click();
};
const addFile = (page, contents) => get(page, 'import-file').setInputFiles({
  name: 'trial.json', mimeType: 'application/json', buffer: Buffer.from(contents),
});
const exportFile = async page => {
  const [download] = await Promise.all([page.waitForEvent('download'), get(page, 'download').click()]);
  return fs.readFile(await download.path(), 'utf8');
};
const profile = async () => fs.mkdtemp(path.join(os.tmpdir(), 'ium-iphone-profile-'));

async function server(args) {
  const process = spawn('python3', ['-u', 'scripts/research/iphone-common/serve.py',
    '--site', site, '--port', '0', ...args]);
  const origin = await new Promise((resolve, reject) => {
    process.once('error', reject);
    process.once('exit', code => reject(Error('Server exited ' + code)));
    process.stderr.resume();
    process.stdout.once('data', chunk => resolve(String(chunk).split(' ')[0]));
  });
  return {origin, stop: () => process.kill()};
}

async function test(engine, http, https) {
  const name = engine.name();
  const executablePath = process.env[name.toUpperCase() + '_EXECUTABLE'];
  const personalized = await profile();
  const extra = executablePath ? {executablePath} : {};
  let persistent;
  try {
    persistent = await engine.launchPersistentContext(personalized, {...extra, viewport, acceptDownloads: true});
    let page = await persistent.newPage();
    await ready(page, http);
    await input(page, '即時');
    await get(page, 'device').fill('模擬端末');
    await get(page, 'os').fill('模擬OS');
    await get(page, 'browser').fill('模擬ブラウザー');
    await get(page, 'orientation').fill('縦');
    await get(page, 'textSize').fill('標準');
    await get(page, 'zoom').fill('150%');
    await get(page, 'voiceOver').fill('OFF');
    await get(page, 'testedAt').fill('2026-12-09T19:20');
    await get(page, 'timeZone').fill('JST');
    await result(page, '02').selectOption('PARTIAL');
    await notes(page, '02').fill('倍率の残件');
    await result(page, '03').selectOption('BLOCKED');
    await get(page, 'IP-03-blocked').fill('環境準備待ち');
    await page.reload();
    await notes(page).waitFor();
    assert.equal(await notes(page).inputValue(), '即時');
    assert.equal(await get(page, 'testedAt').inputValue(), '2026-12-09T19:20');
    const revisit = await persistent.newPage();
    await ready(revisit, http);
    assert.equal(await result(revisit, '02').inputValue(), 'PARTIAL');
    await persistent.close();
    persistent = await engine.launchPersistentContext(personalized, {...extra, viewport, acceptDownloads: true});
    page = await persistent.newPage();
    await ready(page, http);
    assert.equal(await get(page, 'device').inputValue(), '模擬端末');
    assert.equal(await get(page, 'IP-03-blocked').inputValue(), '環境準備待ち');
    assert.equal(await saved(page), 'restored');
    const good = await exportFile(page);
    const record = JSON.parse(good);
    assert.equal(record.schemaVersion, 2);
    assert.ok(record.integrity.sha256);
    assert.equal(record.tests.length, 14);
    assert.equal(record.voiceOver, 'OFF');
    assert.equal(await page.locator('#checks a').count(), 10);
    output(name, 'save, fields, reload, revisit, persistent restart, backup');

    await accept(page, 'reset', false);
    assert.equal(await notes(page).inputValue(), '即時');
    await accept(page, 'reset');
    assert.equal(await notes(page).inputValue(), '');
    await addFile(page, good);
    await get(page, 'import-preview').waitFor();
    await accept(page, 'apply-import', false);
    assert.equal(await notes(page).inputValue(), '');
    await accept(page, 'apply-import');
    assert.equal(await notes(page).inputValue(), '即時');
    for (const bad of ['{', JSON.stringify({...record, device: undefined}), good.replace('模擬端末', '改変端末')]) {
      await addFile(page, bad);
      await page.waitForFunction(() => document.querySelector('#status').textContent.includes('読込できません'));
      assert.equal(await notes(page).inputValue(), '即時');
    }
    const invalidDate = await page.evaluate(async ticket => {
      const {encodeBackup} = await import('/docs/research/iphone-common/ticket.mjs');
      const {integrity, ...data} = ticket;
      return encodeBackup({...data, testedAt:'2026-02-31T15:10'},crypto.subtle);
    }, record);
    await addFile(page, invalidDate);
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('試験日時の入力形式'));
    const cryptoBad = JSON.stringify({...record, integrity:{...record.integrity, sha256:'0'.repeat(64)}});
    await addFile(page, cryptoBad);
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('SHA-256が一致しません'));
    const legacy = {schemaVersion: 1, build: record.build, recordedAt: record.recordedAt, secure: true,
      device: '旧端末', settings: '', tests:record.tests.map(row => row.id === 'IP-06'
        ? {id:row.id,result:'PASS',observations:'旧観測'}
        : {id:row.id,result:'NOT_TESTED',observations:''})};
    await addFile(page, JSON.stringify(legacy));
    await get(page, 'import-preview').waitFor();
    assert.match(await get(page, 'import-summary').textContent(), /旧観測/);
    await accept(page, 'apply-import');
    assert.equal(await result(page,'06').inputValue(), 'NOT_TESTED');
    assert.match(await notes(page,'06').inputValue(), /旧観測/);
    const changed = await persistent.newPage();
    await changed.route('**/build.json', async route => {
      const response = await route.fetch();
      const data = await response.json();
      data.tree = 'a'.repeat(40);
      await route.fulfill({json:data});
    });
    await ready(changed, http);
    assert.equal(await notes(changed).inputValue(), '');
    await addFile(changed, good);
    await get(changed,'import-preview').waitFor();
    await accept(changed,'apply-import');
    assert.equal(await result(changed).inputValue(), 'NOT_TESTED');
    assert.match(await notes(changed).inputValue(), /即時/);
    await changed.close();
    output(name, 'JSON restore, confirmation, invalid/altered data, legacy and different tree separation');

    const competing = await persistent.newPage();
    await ready(competing,http);
    await notes(page).fill('first tab');
    await notes(competing).fill('second tab');
    await competing.waitForFunction(() => document.querySelector('#saved-candidate').length === 2);
    await competing.reload();
    await get(competing,'saved-candidates').waitFor();
    assert.equal(await get(competing,'saved-candidate').locator('option').count(), 2);
    await get(competing,'open-candidate').click();
    assert.match(await get(competing,'import-summary').textContent(), /first tab|second tab/);
    await accept(competing,'apply-import');
    assert.match(await notes(competing).inputValue(), /first tab|second tab/);
    await page.evaluate(() => localStorage.clear());
    await competing.waitForFunction(() => document.querySelector('#storage-notice').textContent.includes('見つかりません'));
    assert.match(await notes(competing).inputValue(), /first tab|second tab/);
    await competing.reload();
    await notes(competing).waitFor();
    assert.equal(await notes(competing).inputValue(), '');
    await addFile(competing, good);
    await get(competing,'import-preview').waitFor();
    await accept(competing,'apply-import');
    assert.equal(await notes(competing).inputValue(), '即時');
    await competing.evaluate(() => localStorage.setItem(localStorage.key(0), '{"broken":true}'));
    await competing.reload();
    await notes(competing).waitFor();
    assert.match(await get(competing,'storage-notice').textContent(), /破損/);
    output(name, 'multiple tabs, explicit selection, corruption, storage clearing and backup recovery');
  } finally {
    await persistent?.close();
    await fs.rm(personalized,{recursive:true,force:true});
  }

  const browser = await engine.launch(extra);
  try {
    for (const error of ['SecurityError','QuotaExceededError','AbortError']) {
      const page = await browser.newPage({viewport,acceptDownloads: true});
      if(error === 'SecurityError') {
        await page.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}}));
      } else {
        await page.addInitScript(name => {
          const put = Storage.prototype.setItem;
          window.injectFailure = false;
          Storage.prototype.setItem = function(key,value) {
            if (window.injectFailure) throw new DOMException('simulated', name);
            return put.call(this,key,value);
          };
        },error);
      }
      await ready(page,http);
      if (error !== 'SecurityError') {
        await input(page,'保存済み');
        await page.evaluate(() => {window.injectFailure = true;});
      }
      await notes(page).fill('未保存の手入力');
      assert.equal(await saved(page),'error');
      assert.match(await get(page,'storage-alert').textContent(), /失敗/);
      assert.equal(JSON.parse(await exportFile(page)).tests[0].observations,'未保存の手入力');
      await page.reload();
      await notes(page).waitFor();
      assert.equal(await notes(page).inputValue(),error === 'SecurityError' ? '' : '保存済み');
      await page.close();
      output(name, 'synthetic ' + error);
    }
    const context = await browser.newContext({viewport,acceptDownloads:true,ignoreHTTPSErrors:true});
    const httpPage = await context.newPage();
    const insecure = 'http://ium-iphone.test';
    await httpPage.route(insecure + '/**', async route => route.fulfill({
      response:await route.fetch({url:http + new URL(route.request().url()).pathname}),
    }));
    await ready(httpPage,insecure);
    assert.equal(await httpPage.evaluate(() => globalThis.isSecureContext),false);
    for (const id of ['04','08','09','13']) {
      assert.equal(await result(httpPage,id).inputValue(),'BLOCKED');
      assert.equal(await result(httpPage,id).isDisabled(),true);
    }
    await input(httpPage,'HTTP保持');
    await httpPage.reload();
    await notes(httpPage).waitFor();
    assert.equal(await notes(httpPage).inputValue(),'HTTP保持');
    const transfer = await exportFile(httpPage);
    assert.equal(JSON.parse(transfer).integrity.sha256,null);
    const httpsPage = await context.newPage();
    await ready(httpsPage,https);
    assert.equal(await httpsPage.evaluate(() => Boolean(globalThis.crypto?.subtle)),true);
    assert.equal(await notes(httpsPage).inputValue(),'');
    await addFile(httpsPage,transfer);
    await get(httpsPage,'import-preview').waitFor();
    assert.match(await get(httpsPage,'import-summary').textContent(), /暗号学的完全性は未確認/);
    await accept(httpsPage,'apply-import');
    assert.equal(await notes(httpsPage).inputValue(),'HTTP保持');
    assert.equal(await result(httpsPage,'04').inputValue(),'NOT_TESTED');
    assert.equal(await result(httpsPage,'04').isDisabled(),false);
    await httpsPage.setViewportSize({width:320,height:700});
    await httpsPage.emulateMedia({colorScheme:'dark'});
    await httpsPage.evaluate(() => document.documentElement.style.fontSize='200%');
    assert.equal(await httpsPage.evaluate(() => parseInt(getComputedStyle(document.documentElement).fontSize)),32);
    assert.ok(await httpsPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await httpsPage.screenshot({path:path.join(outputs,name+'-320-32.png'), fullPage:false});
    await httpsPage.setViewportSize({width:800,height:375});
    assert.ok(await httpsPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.equal(await get(httpsPage,'storage-status').getAttribute('role'),null);
    assert.equal(await get(httpsPage,'storage-alert').getAttribute('role'),'alert');
    const r4 = await context.newPage();
    await r4.goto(http + '/docs/draft-r4/r4/');
    await get(r4,'draft-number').fill('50000');
    assert.equal(await r4.locator('[data-component=Card] [data-plan=A]').getAttribute('data-state'),'WITHIN');
    await get(r4,'preview-change').click();
    await get(r4,'confirm-change').click();
    assert.match(await get(r4,'state').innerText(), /受領件数\s*1/);
    await context.close();
    output(name, 'non-secure persistence, HTTPS separation/import, narrow dark 32px/layout, R4 shipped smoke');
  } finally {
    await browser.close();
  }
}

(async () => {
  await fs.mkdir(outputs,{recursive:true});
  const certDir = await profile();
  const cert = path.join(certDir,'cert.pem');
  const key = path.join(certDir,'key.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj',
    '/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-out',cert,'-keyout',key], {stdio:'ignore'});
  const http = await server([]);
  const https = await server(['--cert',cert,'--key',key]);
  try { for(const engine of [chromium,webkit]) await test(engine,http.origin,https.origin); }
  finally {
    http.stop();
    https.stop();
    await fs.rm(certDir,{recursive:true,force:true});
  }
})().catch(error => {console.error(error); process.exitCode=1;});
