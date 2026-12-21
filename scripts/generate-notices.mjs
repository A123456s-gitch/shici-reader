import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rootManifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const isWindows = process.platform === 'win32';
function listProductionPackages() {
  const args = ['ls', '--omit=dev', '--all', '--parseable'];
  let stdout = '';
  try {
    const command = isWindows ? (process.env.ComSpec ?? 'cmd.exe') : 'npm';
    const commandArgs = isWindows
      ? ['/d', '/s', '/c', 'npm ls --omit=dev --all --parseable']
      : args;
    stdout = execFileSync(command, commandArgs, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    if (typeof error.stdout === 'string') stdout = error.stdout;
  }

  const seen = new Set();
  const packages = [];
  for (const line of stdout.split(/\r?\n/)) {
    const directory = line.trim();
    if (!directory) continue;
    const manifestPath = join(directory, 'package.json');
    if (!existsSync(manifestPath)) continue;
    const real = resolve(directory);
    if (real === root || seen.has(real.toLowerCase())) continue;
    seen.add(real.toLowerCase());

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    // Optional native Canvas bindings are only used by PDF.js in Node.js and are
    // not bundled into the browser or Android builds.
    if (
      !manifest.name ||
      manifest.name.startsWith('@napi-rs/') ||
      manifest.name.startsWith('@types/') ||
      manifest.name === 'csstype'
    ) {
      continue;
    }

    packages.push({ directory: real, manifest });
  }

  return packages.sort((left, right) => left.manifest.name.localeCompare(right.manifest.name));
}

function licenseFilesFor(directory) {
  return readdirSync(directory)
    .filter((name) => /^(licen[cs]e|copying|notice|ofl)(\.[^.]+)?$/i.test(name) && !/\.map$/i.test(name))
    .sort((left, right) => {
      const score = (name) => (name.toLowerCase() === 'license' ? 0 : 1);
      return score(left) - score(right) || left.localeCompare(right);
    });
}

function readLicenseText(directory, file, packageName) {
  let text = readFileSync(join(directory, file), 'utf8').replace(/\r\n?/g, '\n').trim();
  if (packageName === 'jszip') {
    // JSZip is dual-licensed MIT / GPL-3.0; this project uses the MIT option.
    text = text.split(/\nGPL version 3\b/i)[0].trim();
  }
  return text;
}

const packages = listProductionPackages();
const rows = packages.map(({ directory, manifest }) => {
  const files = licenseFilesFor(directory).map((file) => ({
    file,
    text: readLicenseText(directory, file, manifest.name),
  }));
  return {
    name: manifest.name,
    version: manifest.version,
    license:
      typeof manifest.license === 'string'
        ? manifest.license
        : manifest.license
          ? JSON.stringify(manifest.license)
          : 'See license files',
    files,
  };
});

const directNames = new Set(Object.keys(rootManifest.dependencies ?? {}));
const lines = [];

lines.push('# Third-Party Notices');
lines.push('');
lines.push(
  'Shici Reader is released under the MIT License (see [LICENSE](LICENSE)). It also includes and depends on the open-source components listed below. Their original license texts and copyright notices are reproduced in this file.',
);
lines.push('');
lines.push(
  'This file is generated from the installed production dependency tree and bundled assets. Run `npm run notices` after changing dependencies.',
);
lines.push('');
lines.push('## Runtime components');
lines.push('');
lines.push('| Package | Version | License | Direct |');
lines.push('| --- | --- | --- | --- |');
for (const row of rows) {
  lines.push(
    `| \`${row.name}\` | ${row.version} | ${row.license.replace(/\|/g, '\\|')} | ${directNames.has(row.name) ? 'yes' : 'no'} |`,
  );
}
lines.push('');
lines.push('Optional Node-only packages for PDF.js (such as `@napi-rs/canvas` and its platform binaries) are not included in the browser or Android distributions.');
lines.push('');

lines.push('## Bundled data and assets');
lines.push('');
lines.push('- **ECDICT core dictionary** (`public/data/ecdict-core.json`) — MIT License, Copyright (c) 2025 Linwei. The full notice is reproduced below and is also available at [`public/data/ECDICT-LICENSE.md`](public/data/ECDICT-LICENSE.md).');
lines.push('- **Lora font** — bundled through `@fontsource/lora` under the SIL Open Font License 1.1; see the `@fontsource/lora` section below.');
lines.push('- **Icons** — `lucide-react`, licensed under ISC; its license file also contains the MIT notice for icons derived from Feather.');
lines.push('- **Sample article, test fixtures and screenshots** — original content created for this project, covered by the project MIT License.');
lines.push('');

lines.push('## External services');
lines.push('');
lines.push('These services are contacted at runtime only when the corresponding feature is used; no code from them is bundled with the app.');
lines.push('');
lines.push('- [MyMemory Translation API](https://mymemory.translated.net/) — free online word and sentence translation.');
lines.push('- [Free Dictionary API](https://dictionaryapi.dev/) — optional English definitions and example sentences.');
lines.push('- OpenAI-compatible AI endpoints (for example DeepSeek, OpenAI, or another provider) — optional, only when the user enters their own endpoint, model and API key.');
lines.push('');
lines.push('Use of these services is subject to their own terms and privacy practices.');
lines.push('');

lines.push('## Android build dependencies');
lines.push('');
lines.push('The Android build also resolves transitive dependencies from Google Maven and Maven Central (for example AndroidX and Kotlin libraries). Those artifacts carry their own license and NOTICE metadata; the majority are licensed under the Apache License 2.0. See the upstream artifacts for full notices.');
lines.push('');

lines.push('## License texts');
lines.push('');
for (const row of rows) {
  lines.push(`### ${row.name} ${row.version}`);
  lines.push('');
  lines.push(`License: ${row.license}`);
  lines.push('');
  if (row.files.length === 0) {
    lines.push('No standalone license file was included in the installed package. See the package metadata and upstream repository.');
    lines.push('');
    continue;
  }
  for (const licenseFile of row.files) {
    lines.push(`<details>`);
    lines.push(`<summary>${licenseFile.file}</summary>`);
    lines.push('');
    lines.push('```text');
    lines.push(licenseFile.text);
    lines.push('```');
    lines.push('');
    lines.push('</details>');
    lines.push('');
  }
}

const ecdict = readFileSync(join(root, 'public', 'data', 'ECDICT-LICENSE.md'), 'utf8').trim();
lines.push('### ECDICT core dictionary');
lines.push('');
lines.push('<details>');
lines.push('<summary>ECDICT-LICENSE.md</summary>');
lines.push('');
lines.push('```text');
lines.push(ecdict);
lines.push('```');
lines.push('');
lines.push('</details>');
lines.push('');

writeFileSync(join(root, 'THIRD_PARTY_NOTICES.md'), `${lines.join('\n')}\n`, 'utf8');
console.log(
  `Generated THIRD_PARTY_NOTICES.md for ${rows.length} runtime packages (${rows.filter((row) => row.files.length === 0).length} without standalone license files).`,
);
