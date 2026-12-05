"use strict";
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const out = process.env.EVIDENCE_DIR;
const run = process.env.BROWSER_ENGINE === "webkit" ? webkit : chromium;
const exe = process.env.BROWSER_EXE;
async function main() {
  const browser = await run.launch({ headless:true, ...(exe ? {executablePath:exe} : {}) });
  console.log(`${run.name()} ${browser.version()}`);
  try {
    for (const [name, viewport, colorScheme, scale] of [
      ["desktop",{width:1280,height:960},"light",1],
      ["mobile",{width:375,height:900},"light",1],
      ["mobile-dark-text2x",{width:375,height:900},"dark",2],
    ]) {
      const page=await browser.newPage({viewport,colorScheme,reducedMotion:"reduce"});
      const errors=[]; const external=[]; let checks=0;
      page.on("pageerror",e=>errors.push(e.message));
      page.on("request",r=>{if(!r.url().startsWith("file:")) external.push(r.url());});
      await page.goto(pathToFileURL(path.join(__dirname,"index.html")).href);
      if(scale!==1) await page.evaluate(() => {document.documentElement.style.fontSize="200%"});
      const ids=async()=>page.locator("[data-exhibit-id]").evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.exhibitId)));
      assert.equal((await ids()).length,20); checks++;
      assert.equal(await page.locator("#result-count").textContent(),"20 件表示"); checks++;
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width); checks++;
      if(out && scale===1) await page.screenshot({path:path.join(out,`${run.name()}-${name}-before-after.png`)});
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").getAttribute("id"),"search"); checks++;
      await page.keyboard.type("Combobox");
      assert.deepEqual(await ids(),[95]); checks++;
      await page.locator("#search").fill("押しボタン");
      assert.deepEqual(await ids(),[1,2,3,4,5,6,7,8,10,12,82]); checks++;
      await page.locator("#search").fill("チェックボックス");
      assert.deepEqual(await ids(),[14]); checks++;
      await page.locator("#search").fill("不存在no-match");
      assert.deepEqual(await ids(),[]); checks++;
      await page.locator("#reset").click();
      assert.equal(await page.locator(":focus").getAttribute("id"),"search"); checks++;
      await page.locator("#family").selectOption("choice");
      assert.deepEqual(await ids(),[14,16,85,95]); checks++;
      if(out && scale===1) await page.screenshot({path:path.join(out,`${run.name()}-${name}-choice.png`)});
      await page.locator("#family").selectOption("undecided");
      assert.equal((await ids()).length,151); checks++;
      await page.locator("#family").selectOption("");
      assert.deepEqual((await ids()).sort((a,b)=>a-b),Array.from({length:171},(_,i)=>i+1)); checks++;
      assert.deepEqual(errors,[]); checks++;
      assert.deepEqual(external,[]); checks++;
      console.log(`${name}: ${checks} checks PASS`);
      await page.close();
    }
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1});
