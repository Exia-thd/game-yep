import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const THREE_HELPER = path.join(ROOT, 'shared', 'yep-three.js');
const OUT_DIR = path.join(ROOT, 'assets', 'models', 'inline');

fs.mkdirSync(OUT_DIR, { recursive: true });

const src = fs.readFileSync(THREE_HELPER, 'utf8');
const specBlockMatch = src.match(/const MODEL_SPECS = \{([\s\S]*?)\n  \};/);
if (!specBlockMatch) {
  console.error('Could not find MODEL_SPECS in shared/yep-three.js');
  process.exit(1);
}

const entryRe = /^\s*([a-zA-Z0-9_]+)\s*:\s*\{\s*url:\s*'([^']+)'/gm;
let m;
let count = 0;
let totalGlb = 0;
let totalJs = 0;

while ((m = entryRe.exec(specBlockMatch[1])) !== null) {
  const key = m[1];
  const relUrl = m[2];
  const absGlb = path.join(ROOT, relUrl);
  if (!fs.existsSync(absGlb)) {
    console.error(`Missing GLB for key "${key}": ${absGlb}`);
    process.exit(1);
  }
  const buf = fs.readFileSync(absGlb);
  const b64 = buf.toString('base64');
  const outPath = path.join(OUT_DIR, `${key}.glb.js`);
  const js = `(window.__YEP_GLB_B64=window.__YEP_GLB_B64||{})[${JSON.stringify(key)}]=${JSON.stringify(b64)};\n`;
  fs.writeFileSync(outPath, js, 'utf8');
  count++;
  totalGlb += buf.length;
  totalJs += js.length;
}

console.log(`Packed ${count} GLB models -> assets/models/inline/*.glb.js`);
console.log(`  Binary total: ${(totalGlb / 1024 / 1024).toFixed(2)} MB | Inline JS total: ${(totalJs / 1024 / 1024).toFixed(2)} MB`);
