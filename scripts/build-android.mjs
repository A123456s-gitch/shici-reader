import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const mode = (process.argv[2] ?? 'release').toLowerCase();
const task = mode === 'debug' ? 'assembleDebug' : mode === 'release' ? 'assembleRelease' : null;

if (!task) {
  console.error('Usage: node scripts/build-android.mjs [debug|release]');
  process.exit(2);
}

const androidDir = resolve('android');
if (!existsSync(androidDir)) {
  console.error('android/ was not found. Run `npx cap add android` first.');
  process.exit(2);
}

const isWindows = process.platform === 'win32';
const result = isWindows
  ? spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', 'gradlew.bat', task], {
      cwd: androidDir,
      stdio: 'inherit',
    })
  : spawnSync('sh', ['gradlew', task], {
      cwd: androidDir,
      stdio: 'inherit',
    });

if (result.error) {
  console.error(`Unable to start Gradle: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
