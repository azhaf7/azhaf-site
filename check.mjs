// The site in dist/ is already built. This stops a publish if a page, style or script points at a local file that is missing.
import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
const files = readdirSync('dist', {recursive: true}).filter(f => /\.(html|css)$/.test(f)); let bad = 0;
for (const f of files) for (const [, , url] of readFileSync(join('dist', f), 'utf8').matchAll(/(href="|src="|url\(["']?)([^"')\s]+)/g)) {
  if (/^([a-z]+:|\/\/|#)/i.test(url)) continue;
  const to = join('dist', dirname(f), decodeURIComponent(url.split(/[?#]/)[0])); if (!existsSync(to)) { console.error(`${f}: ${url} is missing`); bad++; }
}
for (const m of readFileSync('dist/scenes.js', 'utf8').matchAll(/models: '(\w+)'/g)) if (!existsSync(`dist/models/${m[1]}.glb`)) { console.error(`model ${m[1]} is missing`); bad++; }
console.log(`${files.length} files checked, ${bad} missing links`); process.exit(bad ? 1 : 0);
