// Prints board.html to board.pdf and one PNG per page (board-p1.png ...).
// Run from this folder: node render_board.cjs
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1123, height: 794 }, deviceScaleFactor: 2 });
  await page.goto('file://' + path.join(__dirname, 'board.html'), { waitUntil: 'load' });
  await page.pdf({ path: path.join(__dirname, 'board.pdf'), format: 'A4', landscape: true, printBackground: true, preferCSSPageSize: true });
  const sections = await page.$$('section.page');
  for (let i = 0; i < sections.length; i++) {
    await sections[i].screenshot({ path: path.join(__dirname, `board-p${i + 1}.png`) });
  }
  await browser.close();
  console.log('pdf + ' + sections.length + ' png');
})();
