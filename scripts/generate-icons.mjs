import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const outDir = resolve('public/icons');
mkdirSync(outDir, { recursive: true });

function iconSvg({ rounded }) {
  const background = rounded
    ? '<rect width="64" height="64" rx="18" fill="url(#bg)"/><rect x="0.6" y="0.6" width="62.8" height="62.8" rx="17.4" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1.2"/>'
    : '<rect width="64" height="64" fill="url(#bg)"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 64 64">
    <defs>
      <linearGradient id="bg" x1="7" y1="5" x2="58" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#2C6957"/>
        <stop offset="0.48" stop-color="#1E4D40"/>
        <stop offset="1" stop-color="#12352B"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.86" cy="0.12" r="0.72">
        <stop offset="0" stop-color="#E9A15E" stop-opacity=".32"/>
        <stop offset="1" stop-color="#E9A15E" stop-opacity="0"/>
      </radialGradient>
      <clipPath id="clip"><rect width="64" height="64" rx="${rounded ? 18 : 0}"/></clipPath>
    </defs>
    ${background}
    <g clip-path="url(#clip)">
      <rect width="64" height="64" fill="url(#glow)"/>
      <circle cx="47" cy="18" r="22" fill="none" stroke="rgba(247,243,234,.06)" stroke-width="5"/>
    </g>
    <g transform="translate(32 32) scale(0.92) translate(-32 -32)">
      <path d="M13 22.5c6.2-1.6 12.3-.7 17.2 2.9v22.2c-4.9-3.3-11-4.3-17.2-2.9V22.5Z" fill="#F7F3EA"/>
      <path d="M33.8 25.4c4.9-3.6 11-4.5 17.2-2.9v22.2c-6.2-1.4-12.3-.4-17.2 2.9V25.4Z" fill="#F7F3EA"/>
      <path d="M32 25.2v22.4" stroke="#1E4D40" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M18 29.7h7.6M18 34.2h6.2M18 38.7h7.6" stroke="#1E4D40" stroke-width="1.9" stroke-linecap="round" opacity=".55"/>
      <circle cx="42.2" cy="35.2" r="7.1" fill="#E9A15E"/>
      <path d="M40.2 31.5 46 35.2l-5.8 3.7v-7.4Z" fill="#1E4D40"/>
    </g>
  </svg>`;
}

writeFileSync(resolve(outDir, 'icon.svg'), iconSvg({ rounded: true }));
writeFileSync(resolve(outDir, 'favicon.svg'), iconSvg({ rounded: true }));

const browserChannel = process.env.BROWSER_CHANNEL?.trim() || 'msedge';
const browser = await chromium.launch({ channel: browserChannel, headless: true });

async function render(svg, size, fileName, transparent) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${svg}</body></html>`,
  );
  await page.screenshot({
    path: resolve(outDir, fileName),
    omitBackground: transparent,
    animations: 'disabled',
  });
  await page.close();
  console.log('generated', fileName, size);
}

await render(iconSvg({ rounded: true }), 192, 'icon-192.png', true);
await render(iconSvg({ rounded: true }), 512, 'icon-512.png', true);
await render(iconSvg({ rounded: false }), 512, 'icon-maskable-512.png', false);
await render(iconSvg({ rounded: false }), 180, 'apple-touch-icon.png', false);

await browser.close();
