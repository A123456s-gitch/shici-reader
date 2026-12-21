/** Shared vector artwork for the PWA icon and the native Android launcher/splash assets. */

function artMarkup() {
  return `
    <path d="M13 22.5c6.2-1.6 12.3-.7 17.2 2.9v22.2c-4.9-3.3-11-4.3-17.2-2.9V22.5Z" fill="#F7F3EA"/>
    <path d="M33.8 25.4c4.9-3.6 11-4.5 17.2-2.9v22.2c-6.2-1.4-12.3-.4-17.2 2.9V25.4Z" fill="#F7F3EA"/>
    <path d="M32 25.2v22.4" stroke="#1E4D40" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M18 29.7h7.6M18 34.2h6.2M18 38.7h7.6" stroke="#1E4D40" stroke-width="1.9" stroke-linecap="round" opacity=".55"/>
    <circle cx="42.2" cy="35.2" r="7.1" fill="#E9A15E"/>
    <path d="M40.2 31.5 46 35.2l-5.8 3.7v-7.4Z" fill="#1E4D40"/>
  `;
}

function iconInner({ rounded = true, shape = 'rounded' } = {}) {
  const circle = shape === 'circle';
  const clip = circle
    ? '<circle cx="32" cy="32" r="32"/>'
    : rounded
      ? '<rect width="64" height="64" rx="18"/>'
      : '<rect width="64" height="64"/>';
  const highlight =
    rounded && !circle
      ? '<rect x="0.6" y="0.6" width="62.8" height="62.8" rx="17.4" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1.2"/>'
      : '';

  return `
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
      <clipPath id="clip">${clip}</clipPath>
    </defs>
    ${highlight}
    <g clip-path="url(#clip)">
      <rect width="64" height="64" fill="url(#bg)"/>
      <rect width="64" height="64" fill="url(#glow)"/>
      <circle cx="47" cy="18" r="22" fill="none" stroke="rgba(247,243,234,.06)" stroke-width="5"/>
    </g>
    <g transform="translate(32 32) scale(0.92) translate(-32 -32)">${artMarkup()}</g>
  `;
}

export function iconSvg({ rounded = true, shape = 'rounded' } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 64 64">${iconInner({ rounded, shape })}</svg>`;
}

export function adaptiveForegroundSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="432" height="432" viewBox="0 0 108 108">
    <g transform="translate(54 54) scale(1.55) translate(-32 -36)">${artMarkup()}</g>
  </svg>`;
}

export function splashSvg(width, height) {
  const shortSide = Math.min(width, height);
  const iconSize = Math.round(shortSide * 0.35);
  const x = Math.round((width - iconSize) / 2);
  const y = Math.round((height - iconSize) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="#F7F3EA"/>
    <circle cx="${width * 0.08}" cy="${height * 0.08}" r="${shortSide * 0.52}" fill="#E4EFE8" opacity=".55"/>
    <circle cx="${width * 0.98}" cy="${height * 0.96}" r="${shortSide * 0.56}" fill="#F2DFC9" opacity=".55"/>
    <svg x="${x}" y="${y}" width="${iconSize}" height="${iconSize}" viewBox="0 0 64 64">${iconInner({ rounded: true })}</svg>
  </svg>`;
}
