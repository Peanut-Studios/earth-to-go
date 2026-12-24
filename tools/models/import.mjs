// Copies the listed source models (and their colour maps and licences) into art_sources/kenney.
// Usage: node tools/models/import.mjs <folder with the unpacked kits>   (only needed when list.mjs gains models)
import fs from 'node:fs';
import path from 'node:path';
import { LIST, KITS } from './list.mjs';

const root = process.argv[2];
const DIR = {
  nature: ['etd/kenney_natureKit_2.1/Models/GLTF format'], car: ['carlito/kit/raw/parked'], suburb: ['carlito/kit/raw/suburban'], shop: ['carlito/kit/raw/commercial'], plant: ['carlito/kit/raw/industrial'],
  road: ['carlito/kit/raw/roads'], boat: ['carlito/kit/raw/watercraft'], race: ['carlito/kit/raw/racing'], camp: ['hsj/assets/kenney_survival_kit'], town: ['hsj/assets/kenney_fantasy_town_kit'], pet: ['hsj/assets/kenney_cube_pets'],
  people: ['taxi/assets/3d/people'], food: ['etd/foodKit_v1.2/Models/GLTF format'], xmas: ['etd/kenney_holidaypack/Models/GLTF format'], pirate: ['etd/kenney_piratekit_1.1/Models/glTF format'], train: ['clt/CltCrossingv2/assets/kenney_train-kit'], home: ['etd/furniturekit_updated/Models/GLTF format'],
};
let missing = 0;
for (const kit of Object.keys(KITS)) {
  const src = path.join(root, DIR[kit][0]);
  const out = path.join('art_sources/kenney', kit);
  fs.mkdirSync(out, { recursive: true });
  for (const m of LIST.filter((x) => x.kit === kit)) {
    let ok = false;
    for (const ext of ['glb', 'gltf']) {
      const f = path.join(src, `${m.file}.${ext}`);
      if (!fs.existsSync(f)) continue;
      fs.copyFileSync(f, path.join(out, `${m.file}.${ext}`)); ok = true;
      if (ext === 'gltf') fs.copyFileSync(path.join(src, `${m.file}.bin`), path.join(out, `${m.file}.bin`));
      break;
    }
    if (!ok) { missing++; console.log('missing', kit, m.file); }
  }
  const tex = path.join(src, 'Textures');
  if (fs.existsSync(tex)) for (const t of fs.readdirSync(tex)) if (/\.png$/.test(t)) { fs.mkdirSync(path.join(out, 'Textures'), { recursive: true }); fs.copyFileSync(path.join(tex, t), path.join(out, 'Textures', t)); }
}
console.log(missing ? `${missing} missing` : 'all models copied');
