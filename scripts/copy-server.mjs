import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const FILES_TO_COPY = ['api.php', 'config.php.example', '.htaccess', 'dex.json'];

async function main() {
  await fs.mkdir(DIST, { recursive: true });
  for (const file of FILES_TO_COPY) {
    const src = path.join(ROOT, file);
    const dst = path.join(DIST, file);
    await fs.copyFile(src, dst);
    console.log(`Copied ${file} -> dist/${file}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
