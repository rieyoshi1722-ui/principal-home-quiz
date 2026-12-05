// 使い方: node build_pdf.js <入力html> <出力pdf>
// HTMLをA4のPDFにして、はみ出しがないかも調べる
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const [inFile, outFile] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.resolve(inFile));
  await page.evaluate(() => document.fonts.ready);

  // はみ出しチェック: ページの中身が枠より大きくないか、文字が枠の外に出ていないか
  const problems = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.page').forEach((page, i) => {
      const pg = page.querySelector('.sheet') || page;   // 水色のシートの枠で調べる
      const pr = pg.getBoundingClientRect();
      if (pg.scrollHeight > pg.clientHeight + 1) out.push(`page${i + 1}: 中身が${pg.scrollHeight - pg.clientHeight}pxはみ出し`);
      const last = pg.querySelector('.p-foot');
      if (last) out.push(`page${i + 1}: いちばん下の文字から枠の下まで ${Math.round(pr.bottom - last.getBoundingClientRect().bottom)}px`);
      pg.querySelectorAll('*').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        if (r.right > pr.right + 1 || r.bottom > pr.bottom + 1 || r.left < pr.left - 1)
          out.push(`page${i + 1}: 枠の外 <${el.tagName.toLowerCase()} class="${el.className}"> ${(el.textContent || '').slice(0, 20)}`);
      });
      // 本文の最小フォントサイズ
      let min = 99;
      pg.querySelectorAll('*').forEach((el) => {
        if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < min) min = fs;
        }
      });
      out.push(`page${i + 1}: 最小の文字サイズ ${min}px`);
    });
    return out;
  });
  console.log(problems.join('\n'));

  await page.pdf({ path: outFile, preferCSSPageSize: true, printBackground: true });
  await browser.close();
})();
