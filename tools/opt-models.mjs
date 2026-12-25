// Otimiza modelos do Poly Haven (CC0): junta malhas, simplifica, texturas em webp e meshopt.
// uso: node opt-models.mjs <pasta entrada> <pasta saída> [parte total]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, weld, simplify, textureCompress, meshopt, prune, palette } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp'; import fs from 'fs'; import path from 'path';
const [,, IN, OUT, part = 0, total = 1] = process.argv;
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder':MeshoptEncoder, 'meshopt.decoder':MeshoptDecoder });
// triângulos desejados por modelo (padrão 1800)
const TRI = { Camera_01:3500, wheelchair_01:5000, vintage_microscope:3000, filmstrip_projector_8mm:4000, chemistry_set:4500, marble_bust_01:3000, vintage_cabinet_01:3000,
  book_encyclopedia_set_01:900, concrete_cat_statue:2000, barrel_stove:2000, ornate_mirror_01:2200, WetFloorSign_01:300, power_box_01:2200, old_gas_mask:2500, modular_industrial_pipes_01:4000,
  SchoolChair_01:1100, SchoolDesk_01:900, plastic_monobloc_chair_01:900, metal_office_desk:1500, mounted_fluorescent_lights:900, industrial_caged_sconce:1600, caged_hanging_light:1500, hanging_industrial_lamp:900 };
const BIG = new Set(['Camera_01','marble_bust_01','ornate_mirror_01','filmstrip_projector_8mm','wooden_bookshelf_worn','metal_office_desk','SchoolDesk_01','vintage_cabinet_01','drawer_cabinet','standing_chalkboard_01']);
const names = fs.readdirSync(IN).sort().filter((_, i) => i % total == part);
for (const n of names){
  const doc = await io.read(path.join(IN, n, n + '.gltf'));
  const tris = () => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount())/3, 0);
  await doc.transform(dedup(), flatten(), join({ keepNamed:false }), weld());
  const before = tris(), want = TRI[n] || 1800;
  if (before > want) await doc.transform(simplify({ simplifier:MeshoptSimplifier, ratio:want/before, error:.012 }));
  const sz = BIG.has(n) ? 1024 : 512;
  await doc.transform(prune(), textureCompress({ encoder:sharp, targetFormat:'webp', resize:[sz, sz], quality:80 }), meshopt({ encoder:MeshoptEncoder, level:'medium' }));
  const f = path.join(OUT, n + '.glb'); await io.write(f, doc);
  const mats = doc.getRoot().listMaterials().length, prims = doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).length;
  console.log(n, before | 0, '->', tris() | 0, 'mats', mats, 'prims', prims, (fs.statSync(f).size/1024 | 0) + 'KB');
}
