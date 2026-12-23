// Shrinks the exported models without changing any node, name or vertex position you could see. Run it after every Blender build:
//   npm i --no-save --prefix /tmp/pack @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//   NODE_MODULES=/tmp/pack/node_modules node blender/pack.mjs
import {readdirSync, statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const need = createRequire((process.env.NODE_MODULES || fileURLToPath(new URL('./node_modules', import.meta.url))) + '/x.js');
const {NodeIO} = need('@gltf-transform/core'), {EXTMeshoptCompression, KHRMeshQuantization} = need('@gltf-transform/extensions'), {dedup, weld, quantize, reorder} = need('@gltf-transform/functions'), {MeshoptEncoder, MeshoptDecoder} = need('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder});
const dir = fileURLToPath(new URL('../dist/models/', import.meta.url));
for (const f of readdirSync(dir).filter(f => f.endsWith('.glb'))) {
  const doc = await io.read(dir + f), was = statSync(dir + f).size;
  if (doc.getRoot().listExtensionsUsed().some(e => e.extensionName === 'EXT_meshopt_compression')) { console.log(f, 'already packed'); continue; }
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {   // positions stay plain numbers, because the page moves these nodes itself; they are only rounded to 1/16384 of the mesh
    const a = p.getAttribute('POSITION'), v = a.getArray(), lo = a.getMin([]), hi = a.getMax([]), step = 2 ** Math.ceil(Math.log2(Math.max(...hi.map((h, i) => h - lo[i]), 1e-6) / 16384));
    a.setArray(v.map(x => Math.round(x / step) * step));
  }
  await doc.transform(dedup({keepUniqueNames: true}), quantize({pattern: /^NORMAL$/, quantizeNormal: 8}), weld(), reorder({encoder: MeshoptEncoder, target: 'size'}));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.QUANTIZE});
  await io.write(dir + f, doc); console.log(f, Math.round(was / 1024), '->', Math.round(statSync(dir + f).size / 1024), 'KB');
}
