export type LayerOneBiomeId =
  | 'overgrown_cavern'
  | 'slate_chasm'
  | 'bunker_ruins'
  | 'crystal_depths';

export interface BiomeMeta {
  id: LayerOneBiomeId;
  nameUk: string;
  floorColor: string;
  mapTint: string;
  accentHex: string;
}

export const LAYER_ONE_BIOMES: Record<LayerOneBiomeId, BiomeMeta> = {
  overgrown_cavern: {
    id: 'overgrown_cavern',
    nameUk: 'Зарослі гроти',
    floorColor: '#3e6243',
    mapTint: '#26412b',
    accentHex: '#4ade80',
  },
  slate_chasm: {
    id: 'slate_chasm',
    nameUk: 'Сланцеві провалля',
    floorColor: '#48505a',
    mapTint: '#2a3038',
    accentHex: '#94a3b8',
  },
  bunker_ruins: {
    id: 'bunker_ruins',
    nameUk: 'Руїни бункера',
    floorColor: '#6d716a',
    mapTint: '#3e423d',
    accentHex: '#f59e0b',
  },
  crystal_depths: {
    id: 'crystal_depths',
    nameUk: 'Кристалічні глибини',
    floorColor: '#374151',
    mapTint: '#1f2b40',
    accentHex: '#38bdf8',
  },
};

export type SimBlockId =
  | 'air'
  | 'bedrock'
  | 'cavern_slate'
  | 'cracked_cavern_slate'
  | 'overgrown_slate'
  | 'bunker_concrete'
  | 'mossy_bunker_concrete'
  | 'overgrown_bunker_panel'
  | 'mossy_slate_bricks'
  | 'cracked_slate_pillar'
  | 'corroded_grate'
  | 'rusty_metal_beam'
  | 'rusty_barrel'
  | 'hanging_cables'
  | 'rubble_pile'
  | 'scavenge_crate'
  | 'containment_barricade'
  | 'lab_emergency_light'
  | 'geotree_lower'
  | 'geotree_upper'
  | 'glow_plant'
  | 'pale_lichen_cluster'
  | 'cave_spore_bulb'
  | 'mineral_crystal_cluster'
  | 'bear_trap'
  | 'jump_pad'
  | 'cavern_stalagmite'
  | 'rust_grate_trap'
  | 'water';

export interface SimBlockVisual {
  id: SimBlockId;
  nameUk: string;
  color: string;
  textureId?: string;
  heightScale?: number;
  widthScale?: number;
  yOffset?: number;
  emissive?: string;
  category: 'rock' | 'flora' | 'bunker' | 'trap' | 'loot' | 'portal' | 'fluid';
}

export const SIM_BLOCK_VISUALS: Record<SimBlockId, SimBlockVisual> = {
  air: { id: 'air', nameUk: 'Повітря', color: '#090c10', category: 'rock' },
  bedrock: { id: 'bedrock', nameUk: 'Бедрок', color: '#1b1d24', category: 'portal' },
  cavern_slate: { id: 'cavern_slate', nameUk: 'Печерний сланець', color: '#2b313a', textureId: 'cavern_slate', category: 'rock' },
  cracked_cavern_slate: { id: 'cracked_cavern_slate', nameUk: 'Тріснутий сланець', color: '#39414d', textureId: 'cracked_cavern_slate', category: 'rock' },
  overgrown_slate: { id: 'overgrown_slate', nameUk: 'Зарослий сланець', color: '#3a5d42', textureId: 'overgrown_slate_side', category: 'rock' },
  bunker_concrete: { id: 'bunker_concrete', nameUk: 'Бетон бункера', color: '#6b7075', textureId: 'bunker_concrete', category: 'bunker' },
  mossy_bunker_concrete: { id: 'mossy_bunker_concrete', nameUk: 'Зарослий бетон', color: '#536854', textureId: 'mossy_bunker_concrete', category: 'bunker' },
  overgrown_bunker_panel: { id: 'overgrown_bunker_panel', nameUk: 'Заросла панель бункера', color: '#4c6156', textureId: 'overgrown_bunker_panel', category: 'bunker' },
  mossy_slate_bricks: { id: 'mossy_slate_bricks', nameUk: 'Заросла кладка сланцю', color: '#3e5446', textureId: 'mossy_slate_bricks', category: 'rock' },
  cracked_slate_pillar: { id: 'cracked_slate_pillar', nameUk: 'Тріснута сланцева колона', color: '#47505c', textureId: 'cracked_slate_pillar_side', category: 'rock' },
  corroded_grate: { id: 'corroded_grate', nameUk: 'Корозійна решітка', color: '#7c5338', textureId: 'corroded_grate', heightScale: 0.25, yOffset: 0.75, category: 'bunker' },
  rusty_metal_beam: { id: 'rusty_metal_beam', nameUk: 'Іржава металева балка', color: '#8a5233', textureId: 'rusty_metal_beam', widthScale: 0.65, category: 'bunker' },
  rusty_barrel: { id: 'rusty_barrel', nameUk: 'Іржава бочка', color: '#944a2a', textureId: 'rusty_barrel_side', widthScale: 0.82, category: 'bunker' },
  hanging_cables: { id: 'hanging_cables', nameUk: 'Звисаючі кабелі', color: '#d97706', textureId: 'hanging_cables', widthScale: 0.55, heightScale: 0.85, yOffset: 0.15, category: 'bunker' },
  rubble_pile: { id: 'rubble_pile', nameUk: 'Купа уламків', color: '#555d66', textureId: 'rubble_pile', heightScale: 0.45, category: 'rock' },
  scavenge_crate: { id: 'scavenge_crate', nameUk: 'Ящик припасів (лут)', color: '#eab308', textureId: 'scavenge_crate_front', widthScale: 0.88, heightScale: 0.94, emissive: '#78350f', category: 'loot' },
  containment_barricade: { id: 'containment_barricade', nameUk: 'Захисна барикада', color: '#c2410c', textureId: 'containment_barricade', widthScale: 0.9, heightScale: 0.95, category: 'bunker' },
  lab_emergency_light: { id: 'lab_emergency_light', nameUk: 'Аварійний ліхтар', color: '#ef4444', textureId: 'lab_emergency_glow', widthScale: 0.45, heightScale: 0.45, yOffset: 0.25, emissive: '#dc2626', category: 'portal' },
  geotree_lower: { id: 'geotree_lower', nameUk: 'Гео-дерево (низ)', color: '#22c55e', textureId: 'geotree_bark', widthScale: 0.55, category: 'flora' },
  geotree_upper: { id: 'geotree_upper', nameUk: 'Гео-дерево (крона + плоди)', color: '#34d399', textureId: 'geotree_foliage', widthScale: 0.95, emissive: '#065f46', category: 'flora' },
  glow_plant: { id: 'glow_plant', nameUk: 'Світноцвіт', color: '#bef264', textureId: 'glow_plant', widthScale: 0.6, heightScale: 0.85, emissive: '#4d7c0f', category: 'flora' },
  pale_lichen_cluster: { id: 'pale_lichen_cluster', nameUk: 'Блідий лишайник', color: '#67e8f9', textureId: 'pale_lichen_cap', widthScale: 0.72, heightScale: 0.65, emissive: '#155e75', category: 'flora' },
  cave_spore_bulb: { id: 'cave_spore_bulb', nameUk: 'Печерна спора', color: '#2dd4bf', textureId: 'cave_spore_bulb', widthScale: 0.52, heightScale: 0.82, emissive: '#0f766e', category: 'flora' },
  mineral_crystal_cluster: { id: 'mineral_crystal_cluster', nameUk: 'Мінеральний кристал', color: '#38bdf8', textureId: 'mineral_crystal', widthScale: 0.65, heightScale: 0.82, emissive: '#0369a1', category: 'flora' },
  bear_trap: { id: 'bear_trap', nameUk: 'Капкан', color: '#f43f5e', textureId: 'bear_trap_metal', widthScale: 0.78, heightScale: 0.25, emissive: '#881337', category: 'trap' },
  jump_pad: { id: 'jump_pad', nameUk: 'Джам пад (5–10 бл.)', color: '#06b6d4', textureId: 'jump_pad_top', widthScale: 0.92, heightScale: 0.42, emissive: '#0e7490', category: 'trap' },
  cavern_stalagmite: { id: 'cavern_stalagmite', nameUk: 'Сланцевий сталагміт', color: '#fb7185', textureId: 'cavern_stalagmite', widthScale: 0.55, heightScale: 0.95, category: 'trap' },
  rust_grate_trap: { id: 'rust_grate_trap', nameUk: 'Прогнила решітка-пастка', color: '#ea580c', textureId: 'rust_grate_trap', heightScale: 0.26, yOffset: 0.74, emissive: '#7c2d12', category: 'trap' },
  water: { id: 'water', nameUk: 'Вода', color: '#2563eb', category: 'fluid' },
};

export interface LayerOneStats {
  geotrees: number;
  scavengeCrates: number;
  bearTraps: number;
  jumpPads: number;
  rustGrateTraps: number;
  stalagmites: number;
  crystals: number;
  waterPools: number;
  bunkerRuins: number;
  bedrockPlatforms: number;
  biomeCounts: Record<LayerOneBiomeId, number>;
}

export interface LayerOneSimResult {
  seed: number;
  minX: number;
  minZ: number;
  sizeX: number;
  sizeZ: number;
  minY: number; // -64
  maxY: number; // 319
  height: number; // 384 (Y = -64..319)
  blocks: Uint8Array;
  biomes: Uint8Array; // sizeX * sizeZ
  spawn: {
    x: number;
    y: number;
    z: number;
    biomeId: LayerOneBiomeId;
    usedFallback: boolean;
  };
  bedrockPlatform: {
    x: number;
    y: number;
    z: number;
  };
  stats: LayerOneStats;
}

const SIM_BLOCK_ORDER: SimBlockId[] = [
  'air',
  'bedrock',
  'cavern_slate',
  'cracked_cavern_slate',
  'overgrown_slate',
  'bunker_concrete',
  'mossy_bunker_concrete',
  'overgrown_bunker_panel',
  'mossy_slate_bricks',
  'cracked_slate_pillar',
  'corroded_grate',
  'rusty_metal_beam',
  'rusty_barrel',
  'hanging_cables',
  'rubble_pile',
  'scavenge_crate',
  'containment_barricade',
  'lab_emergency_light',
  'geotree_lower',
  'geotree_upper',
  'glow_plant',
  'pale_lichen_cluster',
  'cave_spore_bulb',
  'mineral_crystal_cluster',
  'bear_trap',
  'jump_pad',
  'cavern_stalagmite',
  'rust_grate_trap',
  'water',
];

const BLOCK_TO_CODE = new Map<SimBlockId, number>(
  SIM_BLOCK_ORDER.map((id, idx) => [id, idx])
);

export function codeToBlockId(code: number): SimBlockId {
  return SIM_BLOCK_ORDER[code] ?? 'air';
}

export const BIOME_ORDER: LayerOneBiomeId[] = [
  'overgrown_cavern',
  'slate_chasm',
  'bunker_ruins',
  'crystal_depths',
];

function createRng(seed: number): () => number {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1597334677) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function valueNoise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const x00 = lerp(c000, c100, fx);
  const x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx);
  const x11 = lerp(c011, c111, fx);

  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

function fbm3D(x: number, y: number, z: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.62;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise3D(x * freq, y * freq, z * freq, seed + i * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

function fbm2D(x: number, z: number, seed: number): number {
  return (
    valueNoise3D(x, 0.5, z, seed) * 0.65 +
    valueNoise3D(x * 2.1, 1.5, z * 2.1, seed + 7919) * 0.35
  );
}

function clampedGradient(y: number, fromY: number, toY: number, fromVal: number, toVal: number): number {
  if (y <= fromY) return fromVal;
  if (y >= toY) return toVal;
  const t = (y - fromY) / (toY - fromY);
  return fromVal + (toVal - fromVal) * t;
}

function sampleBiome(wx: number, wz: number, seed: number): LayerOneBiomeId {
  const temp = fbm2D(wx * 0.022, wz * 0.022, seed + 131);
  const humid = fbm2D(wx * 0.022, wz * 0.022, seed + 557);

  let best: LayerOneBiomeId = 'overgrown_cavern';
  let bestDist = Infinity;

  const targets: Array<[LayerOneBiomeId, number, number]> = [
    ['overgrown_cavern', -0.25, 0.25],
    ['slate_chasm', 0.25, -0.25],
    ['bunker_ruins', -0.25, -0.25],
    ['crystal_depths', 0.25, 0.25],
  ];

  for (const [id, bt, bh] of targets) {
    const dt = temp - bt;
    const dh = humid - bh;
    const d = dt * dt + dh * dh;
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

export function simulateLayerOneRegion(
  seed: number,
  options?: { minX?: number; minZ?: number; sizeX?: number; sizeZ?: number }
): LayerOneSimResult {
  const minX = options?.minX ?? -20;
  const minZ = options?.minZ ?? -20;
  const sizeX = options?.sizeX ?? 52;
  const sizeZ = options?.sizeZ ?? 52;
  const minY = -64;
  const maxY = 319;
  const height = 384;

  const blocks = new Uint8Array(sizeX * height * sizeZ);
  const biomes = new Uint8Array(sizeX * sizeZ);

  const AIR = BLOCK_TO_CODE.get('air')!;
  const BEDROCK = BLOCK_TO_CODE.get('bedrock')!;
  const CAVERN_SLATE = BLOCK_TO_CODE.get('cavern_slate')!;
  const CRACKED_SLATE = BLOCK_TO_CODE.get('cracked_cavern_slate')!;
  const OVERGROWN_SLATE = BLOCK_TO_CODE.get('overgrown_slate')!;
  const BUNKER_CONCRETE = BLOCK_TO_CODE.get('bunker_concrete')!;
  const MOSSY_CONCRETE = BLOCK_TO_CODE.get('mossy_bunker_concrete')!;
  const OVERGROWN_PANEL = BLOCK_TO_CODE.get('overgrown_bunker_panel')!;
  const MOSSY_BRICKS = BLOCK_TO_CODE.get('mossy_slate_bricks')!;
  const SLATE_PILLAR = BLOCK_TO_CODE.get('cracked_slate_pillar')!;
  const CORRODED_GRATE = BLOCK_TO_CODE.get('corroded_grate')!;
  const RUSTY_BEAM = BLOCK_TO_CODE.get('rusty_metal_beam')!;
  const RUSTY_BARREL = BLOCK_TO_CODE.get('rusty_barrel')!;
  const HANGING_CABLES = BLOCK_TO_CODE.get('hanging_cables')!;
  const RUBBLE_PILE = BLOCK_TO_CODE.get('rubble_pile')!;
  const SCAVENGE_CRATE = BLOCK_TO_CODE.get('scavenge_crate')!;
  const BARRICADE = BLOCK_TO_CODE.get('containment_barricade')!;
  const EMERGENCY_LIGHT = BLOCK_TO_CODE.get('lab_emergency_light')!;
  const GEOTREE_LOWER = BLOCK_TO_CODE.get('geotree_lower')!;
  const GEOTREE_UPPER = BLOCK_TO_CODE.get('geotree_upper')!;
  const GLOW_PLANT = BLOCK_TO_CODE.get('glow_plant')!;
  const PALE_LICHEN = BLOCK_TO_CODE.get('pale_lichen_cluster')!;
  const SPORE_BULB = BLOCK_TO_CODE.get('cave_spore_bulb')!;
  const CRYSTAL = BLOCK_TO_CODE.get('mineral_crystal_cluster')!;
  const BEAR_TRAP = BLOCK_TO_CODE.get('bear_trap')!;
  const JUMP_PAD = BLOCK_TO_CODE.get('jump_pad')!;
  const STALAGMITE = BLOCK_TO_CODE.get('cavern_stalagmite')!;
  const RUST_GRATE_TRAP = BLOCK_TO_CODE.get('rust_grate_trap')!;
  const WATER = BLOCK_TO_CODE.get('water')!;

  const inBounds = (wx: number, wy: number, wz: number) =>
    wy >= minY && wy <= maxY && wx >= minX && wx < minX + sizeX && wz >= minZ && wz < minZ + sizeZ;

  const idx = (wx: number, wy: number, wz: number) =>
    (((wy - minY) * sizeZ + (wz - minZ)) * sizeX) + (wx - minX);

  const getB = (wx: number, wy: number, wz: number): number => {
    if (!inBounds(wx, wy, wz)) return CAVERN_SLATE;
    return blocks[idx(wx, wy, wz)];
  };

  const setB = (wx: number, wy: number, wz: number, code: number) => {
    if (!inBounds(wx, wy, wz)) return;
    blocks[idx(wx, wy, wz)] = code;
  };

  const getBiomeAt = (wx: number, wz: number): LayerOneBiomeId => {
    if (wx < minX || wx >= minX + sizeX || wz < minZ || wz >= minZ + sizeZ) {
      return sampleBiome(wx, wz, seed);
    }
    return BIOME_ORDER[biomes[(wz - minZ) * sizeX + (wx - minX)]] ?? 'overgrown_cavern';
  };

  const stats: LayerOneStats = {
    geotrees: 0,
    scavengeCrates: 0,
    bearTraps: 0,
    jumpPads: 0,
    rustGrateTraps: 0,
    stalagmites: 0,
    crystals: 0,
    waterPools: 0,
    bunkerRuins: 0,
    bedrockPlatforms: 0,
    biomeCounts: {
      overgrown_cavern: 0,
      slate_chasm: 0,
      bunker_ruins: 0,
      crystal_depths: 0,
    },
  };

  // 1. Sample 2D Biomes + 3D Noise Terrain matching layer_one_noise.json
  for (let wz = minZ; wz < minZ + sizeZ; wz++) {
    for (let wx = minX; wx < minX + sizeX; wx++) {
      const bId = sampleBiome(wx, wz, seed);
      biomes[(wz - minZ) * sizeX + (wx - minX)] = BIOME_ORDER.indexOf(bId);
      stats.biomeCounts[bId]++;

      for (let wy = minY; wy <= maxY; wy++) {
        // Bedrock floor (-64..-61) and ceiling roof (316..319)
        if (wy <= -63 || wy >= 318) {
          setB(wx, wy, wz, BEDROCK);
          continue;
        }
        if (wy <= -61 && hash3(wx, wy, wz, seed + 17) > (wy - (-62.5)) * 0.4) {
          setB(wx, wy, wz, BEDROCK);
          continue;
        }
        if (wy >= 316 && hash3(wx, wy, wz, seed + 29) > (318 - wy) * 0.4) {
          setB(wx, wy, wz, BEDROCK);
          continue;
        }

        const floorGrad = clampedGradient(wy, -63, -48, 2.5, 0.0);
        const ceilGrad = clampedGradient(wy, 296, 315, 0.0, 2.5);
        const strata = 0.22 * fbm3D(wx * 0.017, wy * 0.088, wz * 0.017, seed + 211, 2);
        const cliffs = 0.18 * fbm3D(wx * 0.013, wy * 0.006, wz * 0.013, seed + 307, 2);
        const chambers = 0.26 + fbm3D(wx * 0.031, wy * 0.045, wz * 0.031, seed + 409, 3);
        const ta = Math.abs(fbm3D(wx * 0.036, wy * 0.034, wz * 0.036, seed + 701, 2));
        const tb = Math.abs(fbm3D(wx * 0.036, wy * 0.034, wz * 0.036, seed + 887, 2));
        const tunnels = -0.14 + 1.6 * Math.max(ta, tb);

        const finalDensity = floorGrad + ceilGrad + strata + cliffs + Math.min(chambers, tunnels);
        if (finalDensity > 0) {
          setB(wx, wy, wz, CAVERN_SLATE);
        } else if (wy <= -46) {
          setB(wx, wy, wz, WATER);
        } else {
          setB(wx, wy, wz, AIR);
        }
      }
    }
  }

  // 2. Surface rules (floor surface per biome)
  for (let wz = minZ; wz < minZ + sizeZ; wz++) {
    for (let wx = minX; wx < minX + sizeX; wx++) {
      const bId = getBiomeAt(wx, wz);
      const floorMat =
        bId === 'overgrown_cavern'
          ? OVERGROWN_SLATE
          : bId === 'bunker_ruins'
            ? BUNKER_CONCRETE
            : bId === 'slate_chasm'
              ? CRACKED_SLATE
              : CAVERN_SLATE;

      for (let wy = minY + 4; wy <= maxY - 4; wy++) {
        if (getB(wx, wy, wz) === CAVERN_SLATE && getB(wx, wy + 1, wz) === AIR) {
          setB(wx, wy, wz, floorMat);
        }
      }
    }
  }

  const isBaseStone = (c: number) =>
    c === CAVERN_SLATE ||
    c === CRACKED_SLATE ||
    c === OVERGROWN_SLATE ||
    c === BUNKER_CONCRETE ||
    c === MOSSY_CONCRETE ||
    c === MOSSY_BRICKS;

  const isProtected = (c: number) =>
    c === BEDROCK ||
    c === BEAR_TRAP ||
    c === JUMP_PAD ||
    c === RUST_GRATE_TRAP ||
    c === STALAGMITE ||
    c === SCAVENGE_CRATE ||
    c === GEOTREE_LOWER ||
    c === GEOTREE_UPPER;

  const findFloorsInColumn = (wx: number, wz: number, yMin: number, yMax: number, airH: number) => {
    const out: number[] = [];
    for (let y = yMin; y <= yMax; y++) {
      if (!isBaseStone(getB(wx, y - 1, wz))) continue;
      let ok = true;
      for (let dy = 0; dy < airH; dy++) {
        if (getB(wx, y + dy, wz) !== AIR) {
          ok = false;
          break;
        }
      }
      if (ok) out.push(y);
    }
    return out;
  };

  // 3. Place Bedrock Layer 2 Transition Platforms on chunk grid (5x5 chunks, starting at chunk 0,0 -> X=8, Z=8)
  const chunkMinX = Math.floor(minX / 16);
  const chunkMaxX = Math.floor((minX + sizeX - 1) / 16);
  const chunkMinZ = Math.floor(minZ / 16);
  const chunkMaxZ = Math.floor((minZ + sizeZ - 1) / 16);

  const platformRng = createRng(seed + 777);
  let mainPlatform = { x: 8, y: -61, z: 8 };

  for (let cx = chunkMinX; cx <= chunkMaxX; cx++) {
    for (let cz = chunkMinZ; cz <= chunkMaxZ; cz++) {
      if (((cx % 5) + 5) % 5 !== 0 || ((cz % 5) + 5) % 5 !== 0) continue;
      const px = cx * 16 + 8;
      const pz = cz * 16 + 8;
      if (cx === 0 && cz === 0) {
        mainPlatform = { x: px, y: -61, z: pz };
      }
      stats.bedrockPlatforms++;

      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          const distSq = dx * dx + dz * dz;
          setB(px + dx, -64, pz + dz, BEDROCK);
          setB(px + dx, -63, pz + dz, BEDROCK);
          if (distSq <= 18) {
            setB(px + dx, -62, pz + dz, BEDROCK);
            for (let y = -61; y <= -55; y++) {
              setB(px + dx, y, pz + dz, AIR);
            }
          }
        }
      }
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          const inPad = Math.abs(dx) <= 2 && Math.abs(dz) <= 2;
          const isCorner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
          if (inPad || (!isCorner && (Math.abs(dx) === 3 || Math.abs(dz) == 3) && (dx === 0 || dz === 0 || platformRng() > 0.3))) {
            setB(px + dx, -61, pz + dz, BEDROCK);
          }
        }
      }
      for (const sx of [-3, 3]) {
        for (const sz of [-3, 3]) {
          for (let dy = -61; dy <= -58; dy++) {
            setB(px + sx, dy, pz + sz, BEDROCK);
          }
          setB(px + sx, -57, pz + sz, CRYSTAL);
        }
      }
      setB(px, -59, pz - 3, BEDROCK);
      setB(px, -59, pz - 2, EMERGENCY_LIGHT);
      setB(px, -59, pz + 3, BEDROCK);
      setB(px, -59, pz + 2, EMERGENCY_LIGHT);

      // Spiral descent shaft up to Y=-24
      const spiralDirs: Array<[number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      for (let y = -60; y <= -24; y++) {
        const [oxDir, ozDir] = spiralDirs[Math.floor((y - (-64)) / 5) % 4];
        const ox = oxDir * 4;
        const oz = ozDir * 4;
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const tx = px + ox + dx;
            const tz = pz + oz + dz;
            if (tx < px - 7 || tx > px + 6 || tz < pz - 7 || tz > pz + 6) continue;
            if (getB(tx, y, tz) !== BEDROCK) {
              setB(tx, y, tz, AIR);
            }
          }
        }
        if (((y % 4) + 4) % 4 === 0) {
          const stepY = y - 1;
          if (stepY >= -60 && getB(px + ox, stepY, pz + oz) === AIR) {
            setB(px + ox, stepY, pz + oz, MOSSY_BRICKS);
          }
        }
      }
    }
  }

  // 4. Populate chunk-by-chunk features (matching LayerOneFeatures.java across 384 blocks Y=-64..319)
  for (let cx = chunkMinX; cx <= chunkMaxX; cx++) {
    for (let cz = chunkMinZ; cz <= chunkMaxZ; cz++) {
      const rng = createRng(seed ^ (cx * 341873128) ^ (cz * 132897987));
      const cMinX = cx * 16;
      const cMinZ = cz * 16;

      const pickCol = () => ({
        wx: cMinX + Math.floor(rng() * 16),
        wz: cMinZ + Math.floor(rng() * 16),
      });

      // Bunker Ruins across upper, middle, and deep tiers
      const centerBx = cMinX + 8;
      const centerBz = cMinZ + 8;
      const centerBiome = getBiomeAt(centerBx, centerBz);
      const ruinChance = centerBiome === 'bunker_ruins' ? 0.65 : 0.25;
      if (rng() < ruinChance && inBounds(centerBx, 0, centerBz)) {
        const floors = findFloorsInColumn(centerBx, centerBz, -40, 288, 4);
        const attempts = Math.min(2, floors.length);
        for (let r = 0; r < attempts; r++) {
          const cy = floors[Math.floor(rng() * floors.length)];
          const variant = Math.floor(rng() * 3);
          stats.bunkerRuins++;
          if (variant === 0) {
            for (let dx = -2; dx <= 2; dx++) {
              for (let dz = -2; dz <= 2; dz++) {
                setB(centerBx + dx, cy - 1, centerBz + dz, rng() < 0.33 ? MOSSY_CONCRETE : BUNKER_CONCRETE);
                for (let dy = 0; dy <= 3; dy++) setB(centerBx + dx, cy + dy, centerBz + dz, AIR);
              }
            }
            for (const sx of [-2, 2]) {
              for (const sz of [-2, 2]) {
                const h = 2 + Math.floor(rng() * 2);
                for (let dy = 0; dy < h; dy++) {
                  setB(centerBx + sx, cy + dy, centerBz + sz, dy === 0 ? OVERGROWN_PANEL : RUSTY_BEAM);
                }
              }
            }
            for (let dx = -1; dx <= 1; dx++) setB(centerBx + dx, cy + 3, centerBz, RUSTY_BEAM);
            setB(centerBx, cy + 2, centerBz, HANGING_CABLES);
            setB(centerBx - 1, cy, centerBz - 1, SCAVENGE_CRATE);
            stats.scavengeCrates++;
            if (rng() < 0.6) {
              setB(centerBx + 1, cy, centerBz - 1, SCAVENGE_CRATE);
              stats.scavengeCrates++;
            } else {
              setB(centerBx + 1, cy, centerBz - 1, RUSTY_BARREL);
            }
            setB(centerBx, cy, centerBz + 2, BARRICADE);
            if (rng() < 0.35) {
              setB(centerBx + 1, cy, centerBz + 1, BEAR_TRAP);
              stats.bearTraps++;
            }
          } else if (variant === 1) {
            for (let dx = -2; dx <= 2; dx++) {
              for (let dz = -2; dz <= 2; dz++) {
                setB(centerBx + dx, cy - 1, centerBz + dz, MOSSY_BRICKS);
                for (let dy = 0; dy <= 3; dy++) setB(centerBx + dx, cy + dy, centerBz + dz, AIR);
              }
            }
            for (let dx = -1; dx <= 1; dx++) setB(centerBx + dx, cy, centerBz, CORRODED_GRATE);
            setB(centerBx + 2, cy, centerBz - 1, SCAVENGE_CRATE);
            stats.scavengeCrates++;
            setB(centerBx - 2, cy, centerBz + 1, RUSTY_BARREL);
            setB(centerBx, cy, centerBz + 2, JUMP_PAD);
            stats.jumpPads++;
          } else {
            for (let dx = -1; dx <= 2; dx++) {
              for (let dz = -1; dz <= 2; dz++) {
                setB(centerBx + dx, cy - 1, centerBz + dz, OVERGROWN_PANEL);
                for (let dy = 0; dy <= 2; dy++) setB(centerBx + dx, cy + dy, centerBz + dz, AIR);
              }
            }
            setB(centerBx, cy, centerBz, SCAVENGE_CRATE);
            stats.scavengeCrates++;
            setB(centerBx + 1, cy, centerBz + 1, SPORE_BULB);
            setB(centerBx + 2, cy, centerBz, RUBBLE_PILE);
          }
        }
      }

      // Water spring pools
      for (let wp = 0; wp < 2; wp++) {
        if (rng() >= 0.25) continue;
        const { wx, wz } = pickCol();
        const floors = findFloorsInColumn(wx, wz, -40, 286, 2);
        if (floors.length > 0) {
          const py = floors[Math.floor(rng() * floors.length)];
          let solid = true;
          for (let dx = -2; dx <= 2 && solid; dx++) {
            for (let dz = -2; dz <= 2 && solid; dz++) {
              if (!isBaseStone(getB(wx + dx, py - 2, wz + dz)) || !isBaseStone(getB(wx + dx, py - 1, wz + dz))) {
                solid = false;
              }
            }
          }
          if (solid) {
            stats.waterPools++;
            for (let dx = -1; dx <= 1; dx++) {
              for (let dz = -1; dz <= 1; dz++) {
                setB(wx + dx, py - 1, wz + dz, WATER);
                setB(wx + dx, py, wz + dz, AIR);
              }
            }
            for (const [dx, dz] of [[0, -2], [2, 0], [0, 2], [-2, 0]]) {
              if (isBaseStone(getB(wx + dx, py - 1, wz + dz))) {
                setB(wx + dx, py - 1, wz + dz, OVERGROWN_SLATE);
              }
            }
            if (getB(wx, py, wz - 2) === AIR) setB(wx, py, wz - 2, GLOW_PLANT);
          }
        }
      }

      // Stalagmites & Pillars
      const stalCount = centerBiome === 'slate_chasm' ? 14 : centerBiome === 'bunker_ruins' ? 2 : 6;
      for (let i = 0; i < stalCount; i++) {
        const { wx, wz } = pickCol();
        const floors = findFloorsInColumn(wx, wz, -52, 296, 3);
        if (floors.length === 0) continue;
        const py = floors[Math.floor(rng() * floors.length)];
        let ceil = -1;
        for (let dy = 3; dy <= 12; dy++) {
          const st = getB(wx, py + dy, wz);
          if (st !== AIR) {
            if (isBaseStone(st)) ceil = dy;
            break;
          }
        }
        if (ceil >= 4 && rng() < 0.25) {
          setB(wx, py - 1, wz, MOSSY_BRICKS);
          for (let dy = 0; dy < ceil; dy++) {
            setB(wx, py + dy, wz, dy === 0 || dy === ceil - 1 ? MOSSY_BRICKS : SLATE_PILLAR);
          }
        } else {
          const spikes = 1 + Math.floor(rng() * 3);
          for (let s = 0; s < spikes; s++) {
            const sx = s === 0 ? wx : wx + Math.floor(rng() * 3) - 1;
            const sz = s === 0 ? wz : wz + Math.floor(rng() * 3) - 1;
            if (getB(sx, py, sz) === AIR && getB(sx, py + 1, sz) === AIR && isBaseStone(getB(sx, py - 1, sz))) {
              setB(sx, py, sz, STALAGMITE);
              stats.stalagmites++;
            }
          }
        }
      }

      // Crystal clusters
      const crystalRolls = centerBiome === 'crystal_depths' ? 10 : centerBiome === 'overgrown_cavern' ? 2 : 0;
      for (let i = 0; i < crystalRolls; i++) {
        const { wx, wz } = pickCol();
        const floors = findFloorsInColumn(wx, wz, -54, 260, 2);
        if (floors.length === 0) continue;
        const py = floors[Math.floor(rng() * floors.length)];
        const n = 3 + Math.floor(rng() * 3);
        for (let k = 0; k < n; k++) {
          const px = k === 0 ? wx : wx + Math.floor(rng() * 5) - 2;
          const py2 = k === 0 ? py : py + Math.floor(rng() * 3) - 1;
          const pz = k === 0 ? wz : wz + Math.floor(rng() * 5) - 2;
          if (py2 >= -56 && py2 <= 296 && getB(px, py2, pz) === AIR && isBaseStone(getB(px, py2 - 1, pz))) {
            setB(px, py2, pz, k === 0 || rng() > 0.25 ? CRYSTAL : SPORE_BULB);
            stats.crystals++;
          }
        }
      }

      // Traps & Jump Pads
      const trapRolls = centerBiome === 'slate_chasm' ? 6 : 2;
      for (let i = 0; i < trapRolls; i++) {
        const { wx, wz } = pickCol();
        const floors = findFloorsInColumn(wx, wz, -46, 294, 3);
        if (floors.length === 0) continue;
        const py = floors[Math.floor(rng() * floors.length)];
        let crowded = false;
        for (let dx = -2; dx <= 2 && !crowded; dx++) {
          for (let dz = -2; dz <= 2 && !crowded; dz++) {
            if (isProtected(getB(wx + dx, py, wz + dz)) || isProtected(getB(wx + dx, py - 1, wz + dz))) {
              crowded = true;
            }
          }
        }
        if (crowded) continue;
        const roll = rng();
        if (roll < 0.44) {
          setB(wx, py, wz, BEAR_TRAP);
          stats.bearTraps++;
          if (rng() < 0.25) {
            const dirs: Array<[number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];
            const [dx, dz] = dirs[Math.floor(rng() * 4)];
            if (getB(wx + dx, py, wz + dz) === AIR && isBaseStone(getB(wx + dx, py - 1, wz + dz))) {
              if (rng() < 0.5) {
                setB(wx + dx, py, wz + dz, SCAVENGE_CRATE);
                stats.scavengeCrates++;
              } else {
                setB(wx + dx, py, wz + dz, RUSTY_BARREL);
              }
            }
          }
        } else if (roll < 0.74) {
          let headOk = true;
          for (let dy = 0; dy <= 9; dy++) {
            if (getB(wx, py + dy, wz) !== AIR) {
              headOk = false;
              break;
            }
          }
          if (headOk) {
            setB(wx, py, wz, JUMP_PAD);
            stats.jumpPads++;
          }
        } else {
          let solid = true;
          for (let d = 1; d <= 4; d++) {
            if (py - d <= -56 || !isBaseStone(getB(wx, py - d, wz))) {
              solid = false;
              break;
            }
          }
          if (solid) {
            const maxDx = rng() < 0.5 ? 1 : 0;
            for (let dx = 0; dx <= maxDx; dx++) {
              for (let dz = 0; dz <= 1; dz++) {
                if (isBaseStone(getB(wx + dx, py - 1, wz + dz)) && getB(wx + dx, py, wz + dz) === AIR) {
                  setB(wx + dx, py - 1, wz + dz, RUST_GRATE_TRAP);
                  stats.rustGrateTraps++;
                  for (let d = 2; d <= 4; d++) setB(wx + dx, py - d, wz + dz, AIR);
                  if (rng() < 0.33) {
                    setB(wx + dx, py - 4, wz + dz, STALAGMITE);
                    stats.stalagmites++;
                  }
                }
              }
            }
          }
        }
      }

      // Geotrees (LOWER + UPPER)
      const treeCount = centerBiome === 'overgrown_cavern' ? 8 : 2;
      for (let i = 0; i < treeCount; i++) {
        const { wx, wz } = pickCol();
        const floors = findFloorsInColumn(wx, wz, -42, 294, 3);
        if (floors.length === 0) continue;
        const py = floors[Math.floor(rng() * floors.length)];
        let nearConflict = false;
        for (let dx = -2; dx <= 2 && !nearConflict; dx++) {
          for (let dz = -2; dz <= 2 && !nearConflict; dz++) {
            if (isProtected(getB(wx + dx, py, wz + dz))) nearConflict = true;
          }
        }
        if (nearConflict) continue;
        setB(wx, py - 1, wz, OVERGROWN_SLATE);
        setB(wx, py, wz, GEOTREE_LOWER);
        setB(wx, py + 1, wz, GEOTREE_UPPER);
        stats.geotrees++;
      }

      // Cavern flora & hanging cables
      const floraCount = centerBiome === 'overgrown_cavern' || centerBiome === 'crystal_depths' ? 20 : 9;
      for (let i = 0; i < floraCount; i++) {
        const { wx, wz } = pickCol();
        const floors = findFloorsInColumn(wx, wz, -48, 300, 2);
        if (floors.length > 0) {
          const py = floors[Math.floor(rng() * floors.length)];
          const roll = rng();
          setB(
            wx,
            py,
            wz,
            roll < 0.36 ? GLOW_PLANT : roll < 0.64 ? PALE_LICHEN : roll < 0.82 ? SPORE_BULB : RUBBLE_PILE
          );
        }
        if (rng() < 0.35) {
          const bandMin = -36 + Math.floor(rng() * 260);
          for (let cy = bandMin; cy <= Math.min(305, bandMin + 40); cy++) {
            if (isBaseStone(getB(wx, cy + 1, wz)) && getB(wx, cy, wz) === AIR && getB(wx, cy - 1, wz) === AIR && getB(wx, cy - 2, wz) === AIR) {
              setB(wx, cy, wz, HANGING_CABLES);
              break;
            }
          }
        }
      }
    }
  }

  // 5. Compute exact Spawn Point using LayerZeroLabBuilder.findSafeLayerOnePos algorithm!
  const isSafeStandPos = (wx: number, wy: number, wz: number) => {
    const floor = getB(wx, wy - 1, wz);
    const feet = getB(wx, wy, wz);
    const head = getB(wx, wy + 1, wz);
    return (
      isBaseStone(floor) &&
      floor !== RUST_GRATE_TRAP &&
      floor !== JUMP_PAD &&
      floor !== BEAR_TRAP &&
      floor !== STALAGMITE &&
      floor !== SCAVENGE_CRATE &&
      feet === AIR &&
      head === AIR
    );
  };

  const finalizeSafeSpawn = (sx: number, sy: number, sz: number, usedFallback: boolean) => {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dy = -1; dy <= 1; dy++) {
          const b = getB(sx + dx, sy + dy, sz + dz);
          if (b === BEAR_TRAP || b === STALAGMITE) {
            setB(sx + dx, sy + dy, sz + dz, AIR);
          } else if (b === RUST_GRATE_TRAP) {
            setB(sx + dx, sy + dy, sz + dz, CAVERN_SLATE);
          }
        }
      }
    }
    return {
      x: sx,
      y: sy,
      z: sz,
      biomeId: getBiomeAt(sx, sz),
      usedFallback,
    };
  };

  let spawnResult: LayerOneSimResult['spawn'] | null = null;
  // Pass 1: chunk (0, 0), x=0..14 step 2, z=0..14 step 2, top-down y=294 down to 220 (almost at the very top!)
  for (let x = 0; x <= 14 && !spawnResult; x += 2) {
    for (let z = 0; z <= 14 && !spawnResult; z += 2) {
      for (let y = 294; y >= 220; y--) {
        if (isSafeStandPos(x, y, z)) {
          spawnResult = finalizeSafeSpawn(x, y, z, false);
          break;
        }
      }
    }
  }

  // Pass 2: spiral around chunk (0, 0), top-down y=296 down to 200
  for (let radius = 4; radius <= 16 && !spawnResult; radius += 4) {
    for (let x = -radius; x <= radius && !spawnResult; x += 4) {
      for (let z = -radius; z <= radius && !spawnResult; z += 4) {
        if (Math.abs(x) < radius && Math.abs(z) < radius) continue;
        for (let y = 296; y >= 200; y--) {
          if (isSafeStandPos(x, y, z)) {
            spawnResult = finalizeSafeSpawn(x, y, z, false);
            break;
          }
        }
      }
    }
  }

  // Pass 3: Fallback upper chamber near ceiling at (0, 276, 0)
  if (!spawnResult) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        setB(dx, 275, dz, BUNKER_CONCRETE);
        for (let dy = 0; dy <= 2; dy++) setB(dx, 276 + dy, dz, AIR);
      }
    }
    spawnResult = finalizeSafeSpawn(0, 276, 0, true);
  }

  return {
    seed,
    minX,
    minZ,
    sizeX,
    sizeZ,
    minY,
    maxY,
    height,
    blocks,
    biomes,
    spawn: spawnResult,
    bedrockPlatform: mainPlatform,
    stats,
  };
}
