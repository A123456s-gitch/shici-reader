import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { adaptiveForegroundSvg, iconSvg, splashSvg } from './icon-art.mjs';

const resDir = resolve('android/app/src/main/res');
const browserChannel = process.env.BROWSER_CHANNEL?.trim() || 'msedge';
const browser = await chromium.launch({ channel: browserChannel, headless: true });

async function render(svg, width, height, target, transparent) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}svg{display:block;width:${width}px;height:${height}px}</style></head><body>${svg}</body></html>`,
  );
  await page.screenshot({
    path: target,
    omitBackground: transparent,
    animations: 'disabled',
  });
  await page.close();
  console.log('generated', target.replace(process.cwd() + '\\', '').replace(process.cwd() + '/', ''));
}

const densities = [
  { name: 'mdpi', legacy: 48, foreground: 108 },
  { name: 'hdpi', legacy: 72, foreground: 162 },
  { name: 'xhdpi', legacy: 96, foreground: 216 },
  { name: 'xxhdpi', legacy: 144, foreground: 324 },
  { name: 'xxxhdpi', legacy: 192, foreground: 432 },
];

for (const density of densities) {
  const dir = resolve(resDir, `mipmap-${density.name}`);
  mkdirSync(dir, { recursive: true });
  await render(
    iconSvg({ rounded: true }),
    density.legacy,
    density.legacy,
    resolve(dir, 'ic_launcher.png'),
    true,
  );
  await render(
    iconSvg({ shape: 'circle' }),
    density.legacy,
    density.legacy,
    resolve(dir, 'ic_launcher_round.png'),
    true,
  );
  await render(
    adaptiveForegroundSvg(),
    density.foreground,
    density.foreground,
    resolve(dir, 'ic_launcher_foreground.png'),
    true,
  );
}

const splashes = [
  ['drawable', 480, 320],
  ['drawable-land-mdpi', 480, 320],
  ['drawable-land-hdpi', 800, 480],
  ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960],
  ['drawable-land-xxxhdpi', 1920, 1280],
  ['drawable-port-mdpi', 320, 480],
  ['drawable-port-hdpi', 480, 800],
  ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600],
  ['drawable-port-xxxhdpi', 1280, 1920],
];

for (const [dirName, width, height] of splashes) {
  const dir = resolve(resDir, dirName);
  mkdirSync(dir, { recursive: true });
  await render(splashSvg(width, height), width, height, resolve(dir, 'splash.png'), false);
}

const nodpi = resolve(resDir, 'drawable-nodpi');
mkdirSync(nodpi, { recursive: true });
await render(iconSvg({ rounded: true }), 768, 768, resolve(nodpi, 'splash_icon.png'), true);

await browser.close();
console.log('Android assets generated.');
