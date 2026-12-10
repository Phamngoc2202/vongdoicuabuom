const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const output = path.join(root, 'dist');
const page = 'Vong_doi_cua_buom_3D_AR_VR.html';
const vendor = path.join(output, 'vendor', 'three');
fs.mkdirSync(vendor, { recursive: true });

const source = fs.readFileSync(path.join(root, page), 'utf8');
if (!source.includes('<script type="importmap">')) throw new Error('Missing Three.js import map');
const html = source.replace(/(<script type="importmap">)[\s\S]*?(<\/script>)/, (_, open, close) =>
  `${open}\n${JSON.stringify({ imports: { three: './vendor/three/three.module.js' } })}\n${close}`
);

for (const name of ['index.html', page]) {
  fs.writeFileSync(path.join(output, name), html);
}
fs.copyFileSync(path.join(root, 'lifecycle-models.js'), path.join(output, 'lifecycle-models.js'));
for (const file of ['three.module.js', 'three.core.js']) {
  fs.copyFileSync(path.join(root, 'node_modules', 'three', 'build', file), path.join(vendor, file));
}
fs.copyFileSync(path.join(root, 'node_modules', 'three', 'LICENSE'), path.join(vendor, 'LICENSE'));
console.log('Built static site in dist/ with local Three.js assets.');
