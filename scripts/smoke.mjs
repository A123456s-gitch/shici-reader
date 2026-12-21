import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const baseUrl = process.env.SMOKE_URL ?? 'http://127.0.0.1:4173/';
const outDir = resolve('screenshots');
mkdirSync(outDir, { recursive: true });

const browserChannel = process.env.BROWSER_CHANNEL?.trim() || 'msedge';
const browser = await chromium.launch({ channel: browserChannel, headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
});

// A deterministic stand-in for the browser speech engine, so playback logic can be tested.
await context.addInitScript(() => {
  class FakeUtterance {
    constructor(text) {
      this.text = text;
      this.lang = '';
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
      this.onend = null;
      this.onerror = null;
    }
  }
  let current = null;
  const voices = [
    { name: 'Test US', lang: 'en-US', localService: true, default: true, voiceURI: 'test-us' },
    { name: 'Test UK', lang: 'en-GB', localService: true, default: false, voiceURI: 'test-uk' },
  ];
  const synth = {
    getVoices: () => voices,
    addEventListener: () => {},
    removeEventListener: () => {},
    cancel: () => {
      if (current) {
        clearTimeout(current._timer);
        current = null;
      }
    },
    speak: (utterance) => {
      current = utterance;
      utterance._timer = setTimeout(() => {
        if (current === utterance) {
          current = null;
          utterance.onend?.();
        }
      }, 90);
    },
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: FakeUtterance,
  });
});

const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => {
  pageErrors.push(error.message);
  console.log('[pageerror]', error.message);
});
page.on('console', (message) => {
  if (message.type() === 'warning' || message.type() === 'error') {
    console.log(`[console ${message.type()}]`, message.text());
  }
});

const shot = (name) => page.screenshot({ path: resolve(outDir, name) });

async function waitToastGone() {
  await page.locator('.toast').waitFor({ state: 'detached', timeout: 4500 }).catch(() => {});
  await page.waitForTimeout(250);
}

async function sheetContains(text, timeout = 8000) {
  await page.waitForFunction(
    (needle) =>
      (document.querySelector('[data-testid="lookup-sheet"]')?.textContent ?? '').includes(needle),
    text,
    { timeout },
  );
}

async function waitForArticleCount(count, timeout = 8000) {
  await page.waitForFunction(
    (expected) => document.querySelectorAll('[data-testid="article-card"]').length === expected,
    count,
    { timeout },
  );
}

try {
  console.log('1. Home');
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.top-brand__name').innerText(), '拾词');
  assert.equal(await page.locator('[data-testid="article-card"]').count(), 1);
  assert.match(await page.locator('.hero__title').innerText(), /读进/);
  await shot('01-home.png');

  console.log('2. Reader and word lookup');
  await page.locator('[data-testid="article-card"]').first().click();
  await page.waitForSelector('[data-testid="reader"]');
  assert.equal(await page.locator('[data-testid="mode-word"]').getAttribute('aria-pressed'), 'true');
  await shot('02-reader.png');

  await page.locator('.article-body .word[data-word="quiet"]').first().click();
  await page.waitForSelector('[data-testid="lookup-sheet"]');
  await page.waitForSelector('[data-testid="lookup-translation"]', { timeout: 15000 });
  const wordTranslation = await page.locator('[data-testid="lookup-translation"]').innerText();
  assert.match(wordTranslation, /安静/);
  assert.ok(!wordTranslation.includes('\\n'), 'translation should contain real line breaks');
  const wordSheetText = await page.locator('[data-testid="lookup-sheet"]').innerText();
  assert.match(wordSheetText, /本地词典/);
  assert.match(wordSheetText, /\/.+\//);
  await sheetContains('已播放 1 遍', 5000);
  await page.waitForTimeout(400);
  await shot('03-word-lookup.png');

  // Manual repeat 3 times, then infinite loop and stop.
  await page.locator('[data-testid="play-button"]').click();
  await sheetContains('正在播放', 2500);
  await sheetContains('已播放 3 遍', 6000);
  const repeatButton = page.locator('.repeat-control');
  await repeatButton.click(); // 3 -> 5
  await repeatButton.click(); // 5 -> infinity
  await sheetContains('重复 ∞');
  await page.locator('[data-testid="play-button"]').click();
  await sheetContains('正在循环播放', 3000);
  await page.waitForTimeout(250);
  await page.locator('[data-testid="play-button"]').click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="play-button"]')?.textContent?.includes('播放') ?? false,
  );
  await repeatButton.click(); // infinity -> 1
  await repeatButton.click(); // 1 -> 3
  await sheetContains('重复 ×3');

  // Slow speed switches the active playback.
  await page.locator('.speed-control button', { hasText: '慢速' }).click();
  await page.locator('[data-testid="play-button"]').click();
  await sheetContains('正在播放', 2500);
  await sheetContains('已播放 3 遍', 6000);
  await page.locator('.speed-control button', { hasText: '常速' }).click();

  await page.locator('[data-testid="save-button"]').click();
  await sheetContains('已收藏');
  await page.locator('button[aria-label="关闭查词窗口"]').click();
  await page.waitForSelector('[data-testid="lookup-sheet"]', { state: 'detached' });
  assert.equal(await page.locator('.word.is-selected').innerText(), 'quiet');

  console.log('3. Sentence mode and online translation');
  await page.locator('[data-testid="mode-sentence"]').click();
  await page.locator('.article-body .sentence').first().click();
  await page.waitForSelector('[data-testid="lookup-translation"]', { timeout: 25000 });
  const sentenceTranslation = await page.locator('[data-testid="lookup-translation"]').innerText();
  assert.ok(sentenceTranslation.length > 2, 'sentence translation should not be empty');
  assert.match(sentenceTranslation, /[\u4e00-\u9fff]/, 'sentence translation should be Chinese');
  await sheetContains('已播放 1 遍', 5000);
  await page.waitForTimeout(400);
  await shot('04-sentence-lookup.png');
  await page.locator('[data-testid="save-button"]').click();
  await sheetContains('已收藏');
  await page.locator('button[aria-label="关闭查词窗口"]').click();

  // Save some reading progress, then return to the library.
  await page.locator('.reader-scroll').evaluate((element) => element.scrollTo(0, 520));
  await page.waitForTimeout(900);
  await page.locator('button[aria-label="返回书架"]').click();
  await page.waitForSelector('[data-testid="open-import"]');
  const progressText = await page.locator('.article-card__progress').first().innerText();
  assert.notEqual(progressText, '未开始');
  console.log('   progress after reading:', progressText);

  // Reopening the article should restore the saved scroll position.
  await page
    .locator('.article-card', { hasText: 'The Quiet Power of Reading' })
    .locator('[data-testid="article-card"]')
    .click();
  await page.waitForSelector('[data-testid="reader"]');
  await page.waitForTimeout(400);
  const restoredScroll = await page
    .locator('.reader-scroll')
    .evaluate((element) => element.scrollTop);
  assert.ok(restoredScroll > 50, `expected the reader to restore scroll position, got ${restoredScroll}`);
  await page.locator('button[aria-label="返回书架"]').click();
  await page.waitForSelector('[data-testid="open-import"]');

  console.log('4. Collection');
  await page.locator('.nav-item', { hasText: '生词本' }).click();
  await page.waitForSelector('.collection-tabs');
  assert.equal(await page.locator('[data-testid="vocab-word-card"]').count(), 1);
  assert.match(await page.locator('[data-testid="vocab-word-card"]').innerText(), /quiet/);
  await waitToastGone();
  await shot('05-vocab-words.png');
  await page.locator('[data-testid="vocab-word-card"]').first().click();
  await page.waitForSelector('[data-testid="lookup-translation"]');
  assert.match(await page.locator('[data-testid="lookup-sheet"]').innerText(), /安静/);
  await page.locator('button[aria-label="关闭查词窗口"]').click();

  await page.locator('.collection-tabs button', { hasText: '句子' }).click();
  assert.equal(await page.locator('[data-testid="vocab-sentence-card"]').count(), 1);
  await waitToastGone();
  await shot('06-vocab-sentences.png');

  console.log('5. Settings');
  await page.locator('.nav-item', { hasText: '设置' }).click();
  await page.waitForSelector('.settings');
  await waitToastGone();
  await shot('07-settings.png');
  await page.locator('.segmented button', { hasText: 'AI 翻译' }).click();
  await page.waitForSelector('.ai-panel');
  assert.ok(await page.locator('.inline-warning').isVisible());
  await page.locator('.ai-panel').scrollIntoViewIfNeeded();
  await waitToastGone();
  await shot('08-settings-ai.png');
  await page.locator('.segmented button', { hasText: '免费在线' }).click();

  console.log('6. Import pasted stories (two at once)');
  await page.locator('.nav-item', { hasText: '书架' }).click();
  await page.locator('[data-testid="open-import"]').click();
  await page.waitForSelector('[data-testid="import-sheet"]');
  const paste = [
    'A New Morning',
    '',
    'A new morning brings fresh air. Small steps make a steady habit.',
    '',
    '---',
    '',
    '# Evening Notes',
    '',
    'The evening is quiet. A good book is company.',
  ].join('\n');
  await page.locator('[data-testid="paste-textarea"]').fill(paste);
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="import-submit"]')?.textContent?.includes('导入 2 篇文章') ??
      false,
  );
  assert.equal(await page.locator('input[placeholder*="多篇文章"]').isDisabled(), true);
  await page.waitForTimeout(400);
  await waitToastGone();
  await shot('09-import-paste.png');
  await page.locator('[data-testid="import-submit"]').click();
  await page.waitForSelector('[data-testid="import-sheet"]', { state: 'detached' });
  await waitForArticleCount(3);
  let titles = await page.locator('.article-card__title').allInnerTexts();
  assert.ok(titles.includes('A New Morning'));
  assert.ok(titles.includes('Evening Notes'));
  await page.locator('.library').scrollIntoViewIfNeeded();
  await waitToastGone();
  await shot('10-home-after-import.png');

  console.log('7. Import two files');
  await page.locator('[data-testid="open-import"]').click();
  await page.waitForSelector('[data-testid="import-sheet"]');
  await page.getByRole('tab', { name: /上传文件/ }).click();
  await page
    .locator('[data-testid="import-sheet"] input[type="file"]')
    .setInputFiles([
      {
        name: 'notes.md',
        mimeType: 'text/markdown',
        buffer: Buffer.from('# Markdown Wonders\n\n**Reading** every day makes a difference.'),
      },
      {
        name: 'letter.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('A Letter Home\n\nDear friend, I hope this letter finds you well.'),
      },
    ]);
  await page.waitForFunction(
    () => document.querySelectorAll('.selected-file').length === 2,
  );
  await page.locator('[data-testid="import-submit"]').click();
  await page.waitForSelector('[data-testid="import-sheet"]', { state: 'detached' });
  await waitForArticleCount(5);
  titles = await page.locator('.article-card__title').allInnerTexts();
  assert.ok(titles.includes('Markdown Wonders'));
  assert.ok(titles.includes('A Letter Home'));
  await page.locator('.library').scrollIntoViewIfNeeded();
  await waitToastGone();
  await shot('11-home-five-articles.png');

  console.log('8. Import PDF and Word documents');
  await page.locator('[data-testid="open-import"]').click();
  await page.waitForSelector('[data-testid="import-sheet"]');
  await page.getByRole('tab', { name: /上传文件/ }).click();
  await page
    .locator('[data-testid="import-sheet"] input[type="file"]')
    .setInputFiles([
      resolve('fixtures/word-sample.docx'),
      resolve('fixtures/pdf-sample.pdf'),
    ]);
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.selected-file').length === 2 &&
      document.querySelectorAll('.selected-file.has-error').length === 0,
    null,
    { timeout: 20000 },
  );
  const documentFiles = await page.locator('.selected-file').allInnerTexts();
  assert.ok(
    documentFiles.some(
      (text) => text.includes('word-sample.docx') && text.includes('A Short Walk by the River'),
    ),
  );
  assert.ok(
    documentFiles.some(
      (text) => text.includes('pdf-sample.pdf') && text.includes('The Library at Dusk'),
    ),
  );
  await page.waitForTimeout(350);
  await waitToastGone();
  await shot('12-import-documents.png');
  await page.locator('[data-testid="import-submit"]').click();
  await page.waitForSelector('[data-testid="import-sheet"]', { state: 'detached' });
  await waitForArticleCount(7);
  titles = await page.locator('.article-card__title').allInnerTexts();
  assert.ok(titles.includes('A Short Walk by the River'));
  assert.ok(titles.includes('The Library at Dusk'));
  await page.locator('.library').scrollIntoViewIfNeeded();
  await waitToastGone();
  await shot('13-home-all-imports.png');

  // Verify the extracted PDF and Word articles display clean paragraphs and titles.
  await page
    .locator('.article-card', { hasText: 'The Library at Dusk' })
    .locator('[data-testid="article-card"]')
    .first()
    .click();
  await page.waitForSelector('[data-testid="reader"]');
  assert.equal(await page.locator('.reader-hero h1').innerText(), 'The Library at Dusk');
  const pdfBody = await page.locator('[data-testid="article-body"]').innerText();
  assert.match(pdfBody, /Mara opened a book/);
  assert.match(pdfBody, /street lamps came on one by one/);
  await page.locator('button[aria-label="返回书架"]').click();
  await page.waitForSelector('[data-testid="open-import"]');

  await page
    .locator('.article-card', { hasText: 'A Short Walk by the River' })
    .locator('[data-testid="article-card"]')
    .first()
    .click();
  await page.waitForSelector('[data-testid="reader"]');
  assert.equal(await page.locator('.reader-hero h1').innerText(), 'A Short Walk by the River');
  const wordBody = await page.locator('[data-testid="article-body"]').innerText();
  assert.match(wordBody, /A Small Discovery/);
  assert.match(wordBody, /wooden box rested on the stones/);
  await page.locator('button[aria-label="返回书架"]').click();
  await page.waitForSelector('[data-testid="open-import"]');

  console.log('9. Persistence, service worker and offline reading');
  const swState = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 8000));
    await Promise.race([navigator.serviceWorker.ready, timeout]);
    const registration = await navigator.serviceWorker.getRegistration();
    return {
      supported: true,
      active: registration?.active?.state ?? null,
      controller: Boolean(navigator.serviceWorker.controller),
    };
  });
  console.log('   service worker:', swState);
  assert.equal(swState.supported, true);
  assert.equal(swState.active, 'activated');

  await page.reload({ waitUntil: 'networkidle' });
  await waitForArticleCount(7);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  });

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForArticleCount(7, 10000);
  assert.equal(await page.locator('.top-brand__name').innerText(), '拾词');

  // The local dictionary and reader must still work with the network switched off.
  await page
    .locator('.article-card', { hasText: 'A New Morning' })
    .locator('[data-testid="article-card"]')
    .click();
  await page.waitForSelector('[data-testid="reader"]');
  await page.locator('.article-body .word[data-word="morning"]').first().click();
  await page.waitForSelector('[data-testid="lookup-translation"]', { timeout: 8000 });
  const offlineTranslation = await page.locator('[data-testid="lookup-translation"]').innerText();
  assert.match(offlineTranslation, /早|晨|上午/, 'offline dictionary lookup should still work');
  assert.match(await page.locator('[data-testid="lookup-sheet"]').innerText(), /本地词典/);
  await page.waitForTimeout(700);
  await shot('14-offline-lookup.png');
  await page.locator('button[aria-label="关闭查词窗口"]').click();
  await page.locator('button[aria-label="返回书架"]').click();
  await page.waitForSelector('[data-testid="open-import"]');

  // The PDF/Word parsing chunks are precached too, so document import works offline.
  await page.locator('[data-testid="open-import"]').click();
  await page.waitForSelector('[data-testid="import-sheet"]');
  await page.getByRole('tab', { name: /上传文件/ }).click();
  await page
    .locator('[data-testid="import-sheet"] input[type="file"]')
    .setInputFiles([resolve('fixtures/word-sample.docx')]);
  await page.waitForFunction(
    () => {
      const file = document.querySelector('.selected-file');
      return Boolean(
        file &&
          !file.classList.contains('has-error') &&
          file.textContent?.includes('A Short Walk by the River'),
      );
    },
    null,
    { timeout: 20000 },
  );
  await page.locator('.import-sheet .sheet__footer .btn--ghost').click();
  await page.waitForSelector('[data-testid="import-sheet"]', { state: 'detached' });
  await page.waitForTimeout(350);
  await shot('15-offline-home.png');
  await context.setOffline(false);

  assert.deepEqual(pageErrors, [], 'there should be no uncaught page errors');
  console.log('\nSmoke test passed.');
} finally {
  await browser.close();
}
