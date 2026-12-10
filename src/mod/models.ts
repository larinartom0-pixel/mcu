export type FaceDirection = 'north' | 'south' | 'east' | 'west' | 'up' | 'down';

export interface ModelFace {
  uv?: [number, number, number, number];
  texture: string; // e.g. "#leaves"
  cullface?: FaceDirection;
  rotation?: 0 | 90 | 180 | 270;
}

export interface ModelRotation {
  origin: [number, number, number];
  axis: 'x' | 'y' | 'z';
  angle: number;
  rescale?: boolean;
}

export interface ModelElement {
  name?: string;
  from: [number, number, number]; // 0..16
  to: [number, number, number];   // 0..16
  rotation?: ModelRotation;
  faces: Partial<Record<FaceDirection, ModelFace>>;
}

export interface MinecraftBlockModelJson {
  parent?: string;
  textures: Record<string, string>;
  elements: ModelElement[];
}

export interface BlockModelVariant {
  id: string;
  label: string;
  modelName: string;
  json: MinecraftBlockModelJson;
  upperModelName?: string;
  upperJson?: MinecraftBlockModelJson;
}

export interface LayerBlockDef {
  id: string;
  nameUk: string;
  nameEn: string;
  roleUk: string;
  javaClass: string;
  layerGroup: 'layer1' | 'lab0';
  renderLayer: 'solid' | 'cutout' | 'translucent';
  lightLevel: number;
  hardness: string;
  variants: BlockModelVariant[];
}

function allFaces(
  texture: string,
  uv: [number, number, number, number] = [0, 0, 16, 16]
): Partial<Record<FaceDirection, ModelFace>> {
  return {
    north: { uv, texture },
    south: { uv, texture },
    east: { uv, texture },
    west: { uv, texture },
    up: { uv, texture },
    down: { uv, texture },
  };
}

function boxFaces(
  from: [number, number, number],
  to: [number, number, number],
  texture: string
): Partial<Record<FaceDirection, ModelFace>> {
  const [x1, y1, z1] = from;
  const [x2, y2, z2] = to;
  return {
    north: { uv: [16 - x2, 16 - y2, 16 - x1, 16 - y1], texture },
    south: { uv: [x1, 16 - y2, x2, 16 - y1], texture },
    west: { uv: [z1, 16 - y2, z2, 16 - y1], texture },
    east: { uv: [16 - z2, 16 - y2, 16 - z1, 16 - y1], texture },
    up: { uv: [x1, z1, x2, z2], texture },
    down: { uv: [x1, 16 - z2, x2, 16 - z1], texture },
  };
}

function trapdoorElements(
  textureRef: string,
  pose: 'bottom' | 'top' | 'open'
): ModelElement[] {
  if (pose === 'open') {
    return [
      {
        name: 'hatch_open_bottom',
        from: [0, 0, 13],
        to: [16, 2, 16],
        faces: boxFaces([0, 0, 13], [16, 2, 16], textureRef),
      },
      {
        name: 'hatch_open_top',
        from: [0, 14, 13],
        to: [16, 16, 16],
        faces: boxFaces([0, 14, 13], [16, 16, 16], textureRef),
      },
      {
        name: 'hatch_open_west',
        from: [0, 2, 13],
        to: [2, 14, 16],
        faces: boxFaces([0, 2, 13], [2, 14, 16], textureRef),
      },
      {
        name: 'hatch_open_east',
        from: [14, 2, 13],
        to: [16, 14, 16],
        faces: boxFaces([14, 2, 13], [16, 14, 16], textureRef),
      },
      {
        name: 'hatch_open_inner',
        from: [2, 2, 13.8],
        to: [14, 14, 15.2],
        faces: {
          north: { uv: [2, 2, 14, 14], texture: textureRef },
          south: { uv: [2, 2, 14, 14], texture: textureRef },
        },
      },
    ];
  }

  const y1 = pose === 'bottom' ? 0 : 13;
  const y2 = pose === 'bottom' ? 3 : 16;
  const innerY1 = pose === 'bottom' ? 0.8 : 13.8;
  const innerY2 = pose === 'bottom' ? 2.2 : 15.2;

  return [
    {
      name: 'hatch_frame_north',
      from: [0, y1, 0],
      to: [16, y2, 2],
      faces: boxFaces([0, y1, 0], [16, y2, 2], textureRef),
    },
    {
      name: 'hatch_frame_south',
      from: [0, y1, 14],
      to: [16, y2, 16],
      faces: boxFaces([0, y1, 14], [16, y2, 16], textureRef),
    },
    {
      name: 'hatch_frame_west',
      from: [0, y1, 2],
      to: [2, y2, 14],
      faces: boxFaces([0, y1, 2], [2, y2, 14], textureRef),
    },
    {
      name: 'hatch_frame_east',
      from: [14, y1, 2],
      to: [16, y2, 14],
      faces: boxFaces([14, y1, 2], [16, y2, 14], textureRef),
    },
    {
      name: 'hatch_inner_surface',
      from: [2, innerY1, 2],
      to: [14, innerY2, 14],
      faces: {
        up: { uv: [2, 2, 14, 14], texture: textureRef },
        down: { uv: [2, 2, 14, 14], texture: textureRef },
      },
    },
  ];
}

function clampUvVal(v: number): number {
  return Math.max(0, Math.min(16, Math.round(v * 100) / 100));
}

function treeBoxFaces(
  from: [number, number, number],
  to: [number, number, number],
  texture: string
): Partial<Record<FaceDirection, ModelFace>> {
  const dx = Math.min(16, Math.max(1, to[0] - from[0]));
  const dy = Math.min(16, Math.max(1, to[1] - from[1]));
  const dz = Math.min(16, Math.max(1, to[2] - from[2]));
  const ox = ((Math.round(from[0]) % 7) + 7) % 7;
  const oz = ((Math.round(from[2]) % 7) + 7) % 7;
  const oy = ((Math.round(from[1]) % 6) + 6) % 6;
  const ux = ox + dx <= 16 ? ox : 0;
  const uz = oz + dz <= 16 ? oz : 0;
  const vy = oy + dy <= 16 ? oy : 0;

  return {
    north: { uv: [clampUvVal(ux), clampUvVal(vy), clampUvVal(ux + dx), clampUvVal(vy + dy)], texture },
    south: { uv: [clampUvVal(ux), clampUvVal(vy), clampUvVal(ux + dx), clampUvVal(vy + dy)], texture },
    west: { uv: [clampUvVal(uz), clampUvVal(vy), clampUvVal(uz + dz), clampUvVal(vy + dy)], texture },
    east: { uv: [clampUvVal(uz), clampUvVal(vy), clampUvVal(uz + dz), clampUvVal(vy + dy)], texture },
    up: { uv: [clampUvVal(ux), clampUvVal(uz), clampUvVal(ux + dx), clampUvVal(uz + dz)], texture },
    down: { uv: [clampUvVal(ux), clampUvVal(uz), clampUvVal(ux + dx), clampUvVal(uz + dz)], texture },
  };
}

// Lower block (Y: 0..16) of 2.5-block-tall Geotree — splayed roots & thick gnarled trunk
const GEOTREE_LOWER_ELEMENTS: ModelElement[] = [
  {
    name: 'root_flare_west',
    from: [1.5, 1.8, 6.4],
    to: [6.5, 4.4, 9.6],
    rotation: { origin: [6.5, 3.6, 8], axis: 'z', angle: 22.5 },
    faces: treeBoxFaces([1.5, 1.8, 6.4], [6.5, 4.4, 9.6], '#bark'),
  },
  {
    name: 'root_flare_east',
    from: [9.5, 1.8, 5.8],
    to: [14.5, 4.4, 9.0],
    rotation: { origin: [9.5, 3.6, 7.4], axis: 'z', angle: -22.5 },
    faces: treeBoxFaces([9.5, 1.8, 5.8], [14.5, 4.4, 9.0], '#bark'),
  },
  {
    name: 'root_flare_north',
    from: [6.2, 1.8, 1.5],
    to: [9.4, 4.4, 6.5],
    rotation: { origin: [7.8, 3.6, 6.5], axis: 'x', angle: -22.5 },
    faces: treeBoxFaces([6.2, 1.8, 1.5], [9.4, 4.4, 6.5], '#bark'),
  },
  {
    name: 'root_flare_south',
    from: [6.6, 1.8, 9.5],
    to: [9.8, 4.4, 14.5],
    rotation: { origin: [8.2, 3.6, 9.5], axis: 'x', angle: 22.5 },
    faces: treeBoxFaces([6.6, 1.8, 9.5], [9.8, 4.4, 14.5], '#bark'),
  },
  {
    name: 'trunk_root_collar',
    from: [4.6, 0, 4.6],
    to: [11.4, 5.5, 11.4],
    faces: treeBoxFaces([4.6, 0, 4.6], [11.4, 5.5, 11.4], '#bark'),
  },
  {
    name: 'trunk_lower_body',
    from: [5.2, 5.0, 5.2],
    to: [10.8, 11.2, 10.8],
    faces: treeBoxFaces([5.2, 5.0, 5.2], [10.8, 11.2, 10.8], '#bark'),
  },
  {
    name: 'trunk_lower_bend',
    from: [5.6, 10.6, 5.4],
    to: [10.6, 16.0, 10.4],
    faces: treeBoxFaces([5.6, 10.6, 5.4], [10.6, 16.0, 10.4], '#bark'),
  },
  {
    name: 'bark_knot_low',
    from: [4.7, 7.2, 6.5],
    to: [5.8, 10.0, 9.3],
    faces: treeBoxFaces([4.7, 7.2, 6.5], [5.8, 10.0, 9.3], '#bark'),
  },
];

// Upper block (Y: 0..24 local = 16..40 world -> 2.5 blocks total height) — exposed limbs & wide layered tree canopy
const GEOTREE_UPPER_BASE_ELEMENTS: ModelElement[] = [
  {
    name: 'trunk_upper_core',
    from: [5.7, 0, 5.5],
    to: [10.3, 8.6, 10.1],
    faces: treeBoxFaces([5.7, 0, 5.5], [10.3, 8.6, 10.1], '#bark'),
  },
  {
    name: 'trunk_upper_fork',
    from: [6.0, 7.8, 5.9],
    to: [9.8, 14.8, 9.7],
    rotation: { origin: [8, 8, 8], axis: 'z', angle: -22.5 },
    faces: treeBoxFaces([6.0, 7.8, 5.9], [9.8, 14.8, 9.7], '#bark'),
  },
  // Visible spreading tree branches extending outward under the canopy
  {
    name: 'branch_west',
    from: [0.0, 9.2, 6.8],
    to: [6.6, 11.5, 9.2],
    rotation: { origin: [6.6, 10.3, 8.0], axis: 'z', angle: -22.5 },
    faces: treeBoxFaces([0.0, 9.2, 6.8], [6.6, 11.5, 9.2], '#bark'),
  },
  {
    name: 'branch_east',
    from: [9.4, 10.2, 6.6],
    to: [16.0, 12.5, 9.0],
    rotation: { origin: [9.4, 11.3, 7.8], axis: 'z', angle: 22.5 },
    faces: treeBoxFaces([9.4, 10.2, 6.6], [16.0, 12.5, 9.0], '#bark'),
  },
  {
    name: 'branch_north',
    from: [6.8, 9.5, 0.4],
    to: [9.2, 11.7, 6.6],
    rotation: { origin: [8.0, 10.6, 6.6], axis: 'x', angle: 22.5 },
    faces: treeBoxFaces([6.8, 9.5, 0.4], [9.2, 11.7, 6.6], '#bark'),
  },
  {
    name: 'branch_south',
    from: [6.8, 8.6, 9.4],
    to: [9.2, 10.8, 15.4],
    rotation: { origin: [8.0, 9.7, 9.4], axis: 'x', angle: -22.5 },
    faces: treeBoxFaces([6.8, 8.6, 9.4], [9.2, 10.8, 15.4], '#bark'),
  },
  // Wide layered leaf boughs (wider than tall — unmistakable tree canopy silhouette)
  {
    name: 'canopy_center_lower',
    from: [2.5, 13.5, 2.5],
    to: [13.5, 17.8, 13.5],
    faces: treeBoxFaces([2.5, 13.5, 2.5], [13.5, 17.8, 13.5], '#foliage'),
  },
  {
    name: 'canopy_bough_west',
    from: [-4.2, 12.0, 3.0],
    to: [4.8, 16.4, 12.6],
    faces: treeBoxFaces([-4.2, 12.0, 3.0], [4.8, 16.4, 12.6], '#foliage'),
  },
  {
    name: 'canopy_bough_west_tip',
    from: [-5.5, 10.8, 4.8],
    to: [-0.8, 14.5, 10.8],
    faces: treeBoxFaces([-5.5, 10.8, 4.8], [-0.8, 14.5, 10.8], '#foliage'),
  },
  {
    name: 'canopy_bough_east',
    from: [11.2, 13.0, 3.4],
    to: [20.2, 17.6, 12.8],
    faces: treeBoxFaces([11.2, 13.0, 3.4], [20.2, 17.6, 12.8], '#foliage'),
  },
  {
    name: 'canopy_bough_east_tip',
    from: [16.6, 11.8, 5.2],
    to: [21.4, 15.4, 11.2],
    faces: treeBoxFaces([16.6, 11.8, 5.2], [21.4, 15.4, 11.2], '#foliage'),
  },
  {
    name: 'canopy_bough_north',
    from: [3.2, 12.4, -3.8],
    to: [12.4, 16.8, 4.8],
    faces: treeBoxFaces([3.2, 12.4, -3.8], [12.4, 16.8, 4.8], '#foliage'),
  },
  {
    name: 'canopy_bough_north_tip',
    from: [5.0, 11.2, -5.0],
    to: [10.6, 14.8, -1.0],
    faces: treeBoxFaces([5.0, 11.2, -5.0], [10.6, 14.8, -1.0], '#foliage'),
  },
  {
    name: 'canopy_bough_south',
    from: [3.6, 11.4, 11.2],
    to: [12.8, 15.8, 19.8],
    faces: treeBoxFaces([3.6, 11.4, 11.2], [12.8, 15.8, 19.8], '#foliage'),
  },
  {
    name: 'canopy_bough_south_tip',
    from: [5.4, 10.2, 16.2],
    to: [11.0, 13.8, 20.8],
    faces: treeBoxFaces([5.4, 10.2, 16.2], [11.0, 13.8, 20.8], '#foliage'),
  },
  {
    name: 'canopy_mid_tier',
    from: [0.5, 16.8, 1.0],
    to: [15.5, 20.4, 15.0],
    faces: treeBoxFaces([0.5, 16.8, 1.0], [15.5, 20.4, 15.0], '#foliage'),
  },
  {
    name: 'canopy_crown_west',
    from: [2.2, 19.5, 3.8],
    to: [10.2, 22.6, 12.2],
    faces: treeBoxFaces([2.2, 19.5, 3.8], [10.2, 22.6, 12.2], '#foliage'),
  },
  {
    name: 'canopy_crown_east',
    from: [6.4, 19.2, 4.6],
    to: [14.0, 22.2, 12.8],
    faces: treeBoxFaces([6.4, 19.2, 4.6], [14.0, 22.2, 12.8], '#foliage'),
  },
  {
    name: 'canopy_apex_cap',
    from: [4.8, 21.6, 5.0],
    to: [11.4, 24.0, 11.4],
    faces: treeBoxFaces([4.8, 21.6, 5.0], [11.4, 24.0, 11.4], '#foliage'),
  },
  {
    name: 'canopy_leaf_tendril_west',
    from: [-2.8, 9.6, 5.8],
    to: [-0.8, 12.4, 7.8],
    faces: treeBoxFaces([-2.8, 9.6, 5.8], [-0.8, 12.4, 7.8], '#foliage'),
  },
  {
    name: 'canopy_leaf_tendril_east',
    from: [17.2, 10.6, 8.2],
    to: [19.2, 13.4, 10.2],
    faces: treeBoxFaces([17.2, 10.6, 8.2], [19.2, 13.4, 10.2], '#foliage'),
  },
];

// Hanging Geofruits suspended naturally from outer leaf boughs
const GEOTREE_FRUIT_PODS: ModelElement[] = [
  {
    name: 'geofruit_stem_west',
    from: [-2.0, 11.0, 7.6],
    to: [-1.4, 12.2, 8.2],
    faces: treeBoxFaces([-2.0, 11.0, 7.6], [-1.4, 12.2, 8.2], '#bark'),
  },
  {
    name: 'geofruit_pod_west',
    from: [-2.8, 8.4, 6.8],
    to: [-0.6, 11.2, 9.0],
    faces: allFaces('#fruit', [4, 4, 12, 14]),
  },
  {
    name: 'geofruit_stem_east',
    from: [17.2, 12.1, 7.4],
    to: [17.8, 13.2, 8.0],
    faces: treeBoxFaces([17.2, 12.1, 7.4], [17.8, 13.2, 8.0], '#bark'),
  },
  {
    name: 'geofruit_pod_east',
    from: [16.4, 9.5, 6.6],
    to: [18.6, 12.3, 8.8],
    faces: allFaces('#fruit', [4, 4, 12, 14]),
  },
  {
    name: 'geofruit_stem_south',
    from: [7.8, 10.3, 16.6],
    to: [8.4, 11.6, 17.2],
    faces: treeBoxFaces([7.8, 10.3, 16.6], [8.4, 11.6, 17.2], '#bark'),
  },
  {
    name: 'geofruit_pod_south',
    from: [7.0, 7.7, 15.8],
    to: [9.2, 10.5, 18.0],
    faces: allFaces('#fruit', [4, 4, 12, 14]),
  },
  {
    name: 'geofruit_stem_north',
    from: [7.4, 11.3, -2.4],
    to: [8.0, 12.6, -1.8],
    faces: treeBoxFaces([7.4, 11.3, -2.4], [8.0, 12.6, -1.8], '#bark'),
  },
  {
    name: 'geofruit_pod_north',
    from: [6.6, 8.7, -3.2],
    to: [8.8, 11.5, -1.0],
    faces: allFaces('#fruit', [4, 4, 12, 14]),
  },
];

const GEOTREE_LOWER_JSON: MinecraftBlockModelJson = {
  parent: 'minecraft:block/block',
  textures: {
    bark: 'mine_cu:block/geotree_bark',
    particle: 'mine_cu:block/geotree_bark',
  },
  elements: GEOTREE_LOWER_ELEMENTS,
};

export const LAYER_ONE_BLOCKS: LayerBlockDef[] = [
  {
    id: 'geotree',
    nameUk: 'Гео-дерево (2.5 бл.)',
    nameEn: 'Geotree',
    roleUk: 'Підземна рослина Першого шару висотою 2.5 блоки — ламається ~4 с рукою для збору Гео-фрукта.',
    javaClass: 'GeotreeBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 3,
    hardness: '2.65f (~4s)',
    variants: [
      {
        id: 'fruited',
        label: 'Із плодами (fruits=true)',
        modelName: 'geotree_lower',
        json: GEOTREE_LOWER_JSON,
        upperModelName: 'geotree_upper_fruited',
        upperJson: {
          parent: 'minecraft:block/block',
          textures: {
            foliage: 'mine_cu:block/geotree_foliage',
            bark: 'mine_cu:block/geotree_bark',
            fruit: 'mine_cu:block/geotree_fruit',
            particle: 'mine_cu:block/geotree_foliage',
          },
          elements: [...GEOTREE_UPPER_BASE_ELEMENTS, ...GEOTREE_FRUIT_PODS],
        },
      },
      {
        id: 'empty',
        label: 'Без плодів (fruits=false)',
        modelName: 'geotree_lower',
        json: GEOTREE_LOWER_JSON,
        upperModelName: 'geotree_upper_empty',
        upperJson: {
          parent: 'minecraft:block/block',
          textures: {
            foliage: 'mine_cu:block/geotree_foliage',
            bark: 'mine_cu:block/geotree_bark',
            particle: 'mine_cu:block/geotree_foliage',
          },
          elements: GEOTREE_UPPER_BASE_ELEMENTS,
        },
      },
    ],
  },
  {
    id: 'pale_lichen_cluster',
    nameUk: 'Кластер блідого лишайника',
    nameEn: 'Pale Lichen Cluster',
    roleUk: 'Слабосвітні підземні гриби Першого шару (рівень світла 5), орієнтир у темряві.',
    javaClass: 'PaleLichenBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 5,
    hardness: '0.3f',
    variants: [
      {
        id: 'default',
        label: 'Стандартна форма',
        modelName: 'pale_lichen_cluster',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            cap: 'mine_cu:block/pale_lichen_cap',
            stem: 'mine_cu:block/pale_lichen_stem',
            particle: 'mine_cu:block/pale_lichen_cap',
          },
          elements: [
            {
              name: 'main_stalk',
              from: [6.5, 0, 6.5],
              to: [9.5, 7, 9.5],
              faces: boxFaces([6.5, 0, 6.5], [9.5, 7, 9.5], '#stem'),
            },
            {
              name: 'main_cap_lower',
              from: [4, 7, 4],
              to: [12, 9.5, 12],
              faces: boxFaces([4, 7, 4], [12, 9.5, 12], '#cap'),
            },
            {
              name: 'main_cap_dome',
              from: [5, 9.5, 5],
              to: [11, 11.5, 11],
              faces: boxFaces([5, 9.5, 5], [11, 11.5, 11], '#cap'),
            },
            {
              name: 'side_stalk_left',
              from: [2.5, 0, 8],
              to: [4.5, 4.5, 10],
              rotation: { origin: [3.5, 0, 9], axis: 'z', angle: 22.5 },
              faces: boxFaces([2.5, 0, 8], [4.5, 4.5, 10], '#stem'),
            },
            {
              name: 'side_cap_left',
              from: [1, 4, 6.5],
              to: [5.5, 6, 11],
              rotation: { origin: [3.5, 4, 9], axis: 'z', angle: 22.5 },
              faces: boxFaces([1, 4, 6.5], [5.5, 6, 11], '#cap'),
            },
            {
              name: 'side_stalk_right',
              from: [10.5, 0, 4],
              to: [12.5, 3.5, 6],
              faces: boxFaces([10.5, 0, 4], [12.5, 3.5, 6], '#stem'),
            },
            {
              name: 'side_cap_right',
              from: [9.5, 3.5, 3],
              to: [13.5, 5.2, 7],
              faces: boxFaces([9.5, 3.5, 3], [13.5, 5.2, 7], '#cap'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'scavenge_crate',
    nameUk: 'Ящик припасів',
    nameEn: 'Scavenge Crate',
    roleUk: 'Індустріальний контейнер із рельєфними стінками й засувкою для структур Першого шару.',
    javaClass: 'ScavengeCrateBlock',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.2f',
    variants: [
      {
        id: 'default',
        label: 'Орієнтація (facing=north)',
        modelName: 'scavenge_crate',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            side: 'mine_cu:block/scavenge_crate_side',
            front: 'mine_cu:block/scavenge_crate_front',
            top: 'mine_cu:block/scavenge_crate_top',
            particle: 'mine_cu:block/scavenge_crate_side',
          },
          elements: [
            {
              name: 'crate_inner_body',
              from: [1.5, 1, 1.5],
              to: [14.5, 13.5, 14.5],
              faces: {
                north: { uv: [1.5, 2.5, 14.5, 15], texture: '#front' },
                south: { uv: [1.5, 2.5, 14.5, 15], texture: '#side' },
                east: { uv: [1.5, 2.5, 14.5, 15], texture: '#side' },
                west: { uv: [1.5, 2.5, 14.5, 15], texture: '#side' },
                up: { uv: [1.5, 1.5, 14.5, 14.5], texture: '#top' },
                down: { uv: [1.5, 1.5, 14.5, 14.5], texture: '#side' },
              },
            },
            {
              name: 'bottom_rim',
              from: [1, 0, 1],
              to: [15, 2, 15],
              faces: boxFaces([1, 0, 1], [15, 2, 15], '#side'),
            },
            {
              name: 'top_lid',
              from: [1, 13, 1],
              to: [15, 15, 15],
              faces: {
                ...boxFaces([1, 13, 1], [15, 15, 15], '#side'),
                up: { uv: [1, 1, 15, 15], texture: '#top' },
              },
            },
            {
              name: 'front_latch_plate',
              from: [6, 6, 0.8],
              to: [10, 10, 1.6],
              faces: {
                north: { uv: [6, 6, 10, 10], texture: '#front' },
                south: { uv: [6, 6, 10, 10], texture: '#front' },
                east: { uv: [6, 6, 7, 10], texture: '#front' },
                west: { uv: [6, 6, 7, 10], texture: '#front' },
                up: { uv: [6, 6, 10, 7], texture: '#front' },
                down: { uv: [6, 6, 10, 7], texture: '#front' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'corroded_grate',
    nameUk: 'Проржавіла решітка (люк)',
    nameEn: 'Corroded Grate',
    roleUk: 'Металевий люк для бункерів і шахт — ставиться знизу/зверху та відкривається ПКМ або редстоуном.',
    javaClass: 'CorrodedGrateBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '3.0f',
    variants: [
      {
        id: 'bottom',
        label: 'Нижній люк (half=bottom)',
        modelName: 'corroded_grate_bottom',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            grate: 'mine_cu:block/corroded_grate',
            particle: 'mine_cu:block/corroded_grate',
          },
          elements: trapdoorElements('#grate', 'bottom'),
        },
      },
      {
        id: 'top',
        label: 'Верхній люк (half=top)',
        modelName: 'corroded_grate_top',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            grate: 'mine_cu:block/corroded_grate',
            particle: 'mine_cu:block/corroded_grate',
          },
          elements: trapdoorElements('#grate', 'top'),
        },
      },
      {
        id: 'open',
        label: 'Відкритий (open=true)',
        modelName: 'corroded_grate_open',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            grate: 'mine_cu:block/corroded_grate',
            particle: 'mine_cu:block/corroded_grate',
          },
          elements: trapdoorElements('#grate', 'open'),
        },
      },
    ],
  },
  {
    id: 'overgrown_slate',
    nameUk: 'Зарослий сланець',
    nameEn: 'Overgrown Slate',
    roleUk: 'Основний покрівельний блок підлоги Першого шару — вологий темний сланець із мохом.',
    javaClass: 'Block',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.0f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок (top/side/bottom)',
        modelName: 'overgrown_slate',
        json: {
          parent: 'minecraft:block/cube_bottom_top',
          textures: {
            top: 'mine_cu:block/overgrown_slate_top',
            bottom: 'mine_cu:block/overgrown_slate_bottom',
            side: 'mine_cu:block/overgrown_slate_side',
            particle: 'mine_cu:block/overgrown_slate_side',
          },
          elements: [
            {
              name: 'slate_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#top', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#bottom', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'bunker_concrete',
    nameUk: 'Бункерний бетон',
    nameEn: 'Bunker Concrete',
    roleUk: 'Основний будівельний блок для руїн, опор і перекриттів у структурах Першого шару.',
    javaClass: 'Block',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.8f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок',
        modelName: 'bunker_concrete',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/bunker_concrete',
            particle: 'mine_cu:block/bunker_concrete',
          },
          elements: [
            {
              name: 'concrete_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'cavern_slate',
    nameUk: 'Печерний сланець',
    nameEn: 'Cavern Slate',
    roleUk: 'Звичайний камінь Першого шару без моху зверху — для стін, стель і генерації товщі породи.',
    javaClass: 'Block',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.0f',
    variants: [
      {
        id: 'default',
        label: 'Цільний камінь (без моху)',
        modelName: 'cavern_slate',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/cavern_slate',
            particle: 'mine_cu:block/cavern_slate',
          },
          elements: [
            {
              name: 'cavern_slate_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_tile',
    nameUk: 'Лабораторна плитка',
    nameEn: 'Laboratory Tile',
    roleUk: 'Стерильна плитка для стін і підлоги Нульового шару (лабораторії навчання).',
    javaClass: 'Block',
    layerGroup: 'lab0',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '1.8f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок',
        modelName: 'lab_tile',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/lab_tile',
            particle: 'mine_cu:block/lab_tile',
          },
          elements: [
            {
              name: 'lab_tile_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_hazard_trim',
    nameUk: 'Лабораторна панель із розміткою',
    nameEn: 'Lab Hazard Trim',
    roleUk: 'Індустріальний сталевий блок із попереджувальною смугою для шлюзів і меж небезпечних зон.',
    javaClass: 'Block',
    layerGroup: 'lab0',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.5f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок',
        modelName: 'lab_hazard_trim',
        json: {
          parent: 'minecraft:block/cube_column',
          textures: {
            end: 'mine_cu:block/lab_hazard_trim_top',
            side: 'mine_cu:block/lab_hazard_trim',
            particle: 'mine_cu:block/lab_hazard_trim',
          },
          elements: [
            {
              name: 'hazard_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#end', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#end', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_glass',
    nameUk: 'Лабораторне скло',
    nameEn: 'Reinforced Lab Glass',
    roleUk: 'Армоване напівпрозоре скло для оглядових камер та ізоляторів лабораторії.',
    javaClass: 'TransparentBlock',
    layerGroup: 'lab0',
    renderLayer: 'translucent',
    lightLevel: 0,
    hardness: '0.6f',
    variants: [
      {
        id: 'default',
        label: 'Цільне армоване скло',
        modelName: 'lab_glass',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/lab_glass',
            particle: 'mine_cu:block/lab_glass',
          },
          elements: [
            {
              name: 'lab_glass_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'cracked_lab_glass',
    nameUk: 'Потріскане лабораторне скло',
    nameEn: 'Cracked Lab Glass',
    roleUk: 'Пошкоджене скло з тріщинами для занедбаних секторів лабораторії або аварійних зон.',
    javaClass: 'TransparentBlock',
    layerGroup: 'lab0',
    renderLayer: 'translucent',
    lightLevel: 0,
    hardness: '0.4f',
    variants: [
      {
        id: 'default',
        label: 'Скло з тріщинами',
        modelName: 'cracked_lab_glass',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/cracked_lab_glass',
            particle: 'mine_cu:block/cracked_lab_glass',
          },
          elements: [
            {
              name: 'cracked_glass_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_console',
    nameUk: 'Лабораторний термінал',
    nameEn: 'Lab Terminal Console',
    roleUk: 'Декоративний 3D-термінал із монітором для пунктів керування та навчання на Нульовому шарі.',
    javaClass: 'LabConsoleBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 4,
    hardness: '2.0f',
    variants: [
      {
        id: 'default',
        label: 'Направлений термінал',
        modelName: 'lab_console',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            front: 'mine_cu:block/lab_console_front',
            side: 'mine_cu:block/lab_console_side',
            particle: 'mine_cu:block/lab_console_side',
          },
          elements: [
            {
              name: 'console_pedestal',
              from: [2, 0, 3],
              to: [14, 7, 14],
              faces: boxFaces([2, 0, 3], [14, 7, 14], '#side'),
            },
            {
              name: 'keyboard_desk',
              from: [1.5, 6.5, 1.5],
              to: [14.5, 8.5, 14.5],
              faces: boxFaces([1.5, 6.5, 1.5], [14.5, 8.5, 14.5], '#side'),
            },
            {
              name: 'monitor_housing',
              from: [2.5, 8.5, 6],
              to: [13.5, 16, 14],
              faces: {
                ...boxFaces([2.5, 8.5, 6], [13.5, 16, 14], '#side'),
                north: { uv: [0, 0, 16, 16], texture: '#front' },
              },
            },
            {
              name: 'side_cable_pod',
              from: [13.5, 1, 8],
              to: [15, 6, 12],
              faces: boxFaces([13.5, 1, 8], [15, 6, 12], '#side'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_ceiling_lamp',
    nameUk: 'Лабораторний світильник',
    nameEn: 'Lab Ceiling Lamp',
    roleUk: 'Стельова люмінесцентна лампа (світло 13) для коридорів і кімнат Нульового шару.',
    javaClass: 'LabCeilingLampBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 13,
    hardness: '1.0f',
    variants: [
      {
        id: 'default',
        label: 'Стельове кріплення',
        modelName: 'lab_ceiling_lamp',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            frame: 'mine_cu:block/lab_lamp_frame',
            glow: 'mine_cu:block/lab_lamp_glow',
            particle: 'mine_cu:block/lab_lamp_frame',
          },
          elements: [
            {
              name: 'lamp_mount_plate',
              from: [1, 14, 3],
              to: [15, 16, 13],
              faces: boxFaces([1, 14, 3], [15, 16, 13], '#frame'),
            },
            {
              name: 'lamp_diffuser_core',
              from: [2, 12.2, 4.5],
              to: [14, 14, 11.5],
              faces: {
                north: { uv: [2, 6, 14, 10], texture: '#glow' },
                south: { uv: [2, 6, 14, 10], texture: '#glow' },
                east: { uv: [4, 6, 11, 10], texture: '#glow' },
                west: { uv: [4, 6, 11, 10], texture: '#glow' },
                down: { uv: [1, 2, 15, 14], texture: '#glow' },
              },
            },
            {
              name: 'lamp_guard_left',
              from: [1.5, 12, 3.5],
              to: [2.5, 14, 12.5],
              faces: boxFaces([1.5, 12, 3.5], [2.5, 14, 12.5], '#frame'),
            },
            {
              name: 'lamp_guard_right',
              from: [13.5, 12, 3.5],
              to: [14.5, 14, 12.5],
              faces: boxFaces([13.5, 12, 3.5], [14.5, 14, 12.5], '#frame'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'vent_duct',
    nameUk: 'Вентиляційний люк',
    nameEn: 'Ventilation Hatch',
    roleUk: 'Редстоун-люк вентиляції — не відкривається рукою, спрацьовує лише від сигналу редстоуна.',
    javaClass: 'VentDuctBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '2.5f',
    variants: [
      {
        id: 'bottom',
        label: 'Нижній люк (half=bottom)',
        modelName: 'vent_duct_bottom',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            vent: 'mine_cu:block/vent_duct',
            particle: 'mine_cu:block/vent_duct',
          },
          elements: trapdoorElements('#vent', 'bottom'),
        },
      },
      {
        id: 'top',
        label: 'Верхній люк (half=top)',
        modelName: 'vent_duct_top',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            vent: 'mine_cu:block/vent_duct',
            particle: 'mine_cu:block/vent_duct',
          },
          elements: trapdoorElements('#vent', 'top'),
        },
      },
      {
        id: 'open',
        label: 'Відкритий редстоуном (open=true)',
        modelName: 'vent_duct_open',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            vent: 'mine_cu:block/vent_duct',
            particle: 'mine_cu:block/vent_duct',
          },
          elements: trapdoorElements('#vent', 'open'),
        },
      },
    ],
  },
  // === 5 нових блоків для Нульового шару (Лабораторія) ===
  {
    id: 'lab_wall_panel',
    nameUk: 'Лабораторна стінова панель',
    nameEn: 'Lab Wall Panel',
    roleUk: 'Рельєфні стінові панелі з болтами для облицювання коридорів та камер Шару 0.',
    javaClass: 'Block',
    layerGroup: 'lab0',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.2f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок',
        modelName: 'lab_wall_panel',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/lab_wall_panel',
            particle: 'mine_cu:block/lab_wall_panel',
          },
          elements: [
            {
              name: 'lab_wall_panel_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_dark_floor',
    nameUk: 'Темна техпідлога',
    nameEn: 'Dark Tech Floor',
    roleUk: 'Антиковзне темне покриття для серверних, шлюзів і технічних відсіків лабораторії.',
    javaClass: 'Block',
    layerGroup: 'lab0',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.4f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок',
        modelName: 'lab_dark_floor',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/lab_dark_floor',
            particle: 'mine_cu:block/lab_dark_floor',
          },
          elements: [
            {
              name: 'lab_dark_floor_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_pipe',
    nameUk: 'Лабораторна труба',
    nameEn: 'Lab Coolant Pipe',
    roleUk: 'Направлена 3D-труба комунікацій із фланцями — ставиться по осях X, Y або Z.',
    javaClass: 'AxisShapedPillarBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '2.0f',
    variants: [
      {
        id: 'default',
        label: 'Вертикальна / осьова (axis=y)',
        modelName: 'lab_pipe',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            side: 'mine_cu:block/lab_pipe_side',
            end: 'mine_cu:block/lab_pipe_end',
            particle: 'mine_cu:block/lab_pipe_side',
          },
          elements: [
            {
              name: 'pipe_core',
              from: [5, 0, 5],
              to: [11, 16, 11],
              faces: {
                north: { uv: [5, 0, 11, 16], texture: '#side' },
                south: { uv: [5, 0, 11, 16], texture: '#side' },
                east: { uv: [5, 0, 11, 16], texture: '#side' },
                west: { uv: [5, 0, 11, 16], texture: '#side' },
                up: { uv: [5, 5, 11, 11], texture: '#end' },
                down: { uv: [5, 5, 11, 11], texture: '#end' },
              },
            },
            {
              name: 'pipe_flange_bottom',
              from: [4, 0, 4],
              to: [12, 2, 12],
              faces: {
                ...boxFaces([4, 0, 4], [12, 2, 12], '#side'),
                down: { uv: [4, 4, 12, 12], texture: '#end' },
                up: { uv: [4, 4, 12, 12], texture: '#end' },
              },
            },
            {
              name: 'pipe_flange_top',
              from: [4, 14, 4],
              to: [12, 16, 12],
              faces: {
                ...boxFaces([4, 14, 4], [12, 16, 12], '#side'),
                up: { uv: [4, 4, 12, 12], texture: '#end' },
                down: { uv: [4, 4, 12, 12], texture: '#end' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_emergency_light',
    nameUk: 'Аварійна лампа',
    nameEn: 'Emergency Beacon Light',
    roleUk: 'Настінний аварійний маячок у захисній клітці (світло 9) для тривожних коридорів.',
    javaClass: 'LabEmergencyLightBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 9,
    hardness: '1.2f',
    variants: [
      {
        id: 'default',
        label: 'Настінне кріплення',
        modelName: 'lab_emergency_light',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            frame: 'mine_cu:block/lab_emergency_frame',
            glow: 'mine_cu:block/lab_emergency_glow',
            particle: 'mine_cu:block/lab_emergency_frame',
          },
          elements: [
            {
              name: 'beacon_mount_plate',
              from: [4.5, 3.5, 14],
              to: [11.5, 12.5, 16],
              faces: boxFaces([4.5, 3.5, 14], [11.5, 12.5, 16], '#frame'),
            },
            {
              name: 'beacon_glow_dome',
              from: [5.8, 5.2, 11],
              to: [10.2, 10.8, 14],
              faces: boxFaces([5.8, 5.2, 11], [10.2, 10.8, 14], '#glow'),
            },
            {
              name: 'beacon_cage_top',
              from: [5.2, 10.8, 10.2],
              to: [10.8, 12, 14.2],
              faces: boxFaces([5.2, 10.8, 10.2], [10.8, 12, 14.2], '#frame'),
            },
            {
              name: 'beacon_cage_bottom',
              from: [5.2, 4, 10.2],
              to: [10.8, 5.2, 14.2],
              faces: boxFaces([5.2, 4, 10.2], [10.8, 5.2, 14.2], '#frame'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'containment_barricade',
    nameUk: 'Загородження ізолятора',
    nameEn: 'Containment Barricade',
    roleUk: 'Сталева секція огорожі з попереджувальною смугою для зон утримання й містків.',
    javaClass: 'ContainmentBarricadeBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '2.8f',
    variants: [
      {
        id: 'default',
        label: 'Направлена огорожа',
        modelName: 'containment_barricade',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            barricade: 'mine_cu:block/containment_barricade',
            particle: 'mine_cu:block/containment_barricade',
          },
          elements: [
            {
              name: 'barricade_top_rail',
              from: [0, 13, 6],
              to: [16, 16, 10],
              faces: {
                north: { uv: [0, 0, 16, 3], texture: '#barricade' },
                south: { uv: [0, 0, 16, 3], texture: '#barricade' },
                east: { uv: [0, 0, 4, 3], texture: '#barricade' },
                west: { uv: [0, 0, 4, 3], texture: '#barricade' },
                up: { uv: [0, 0, 16, 3], texture: '#barricade' },
                down: { uv: [0, 13, 16, 16], texture: '#barricade' },
              },
            },
            {
              name: 'barricade_bottom_rail',
              from: [0, 0, 6.5],
              to: [16, 2, 9.5],
              faces: boxFaces([0, 0, 6.5], [16, 2, 9.5], '#barricade'),
            },
            {
              name: 'barricade_bars_plane',
              from: [0, 2, 7.2],
              to: [16, 13, 8.8],
              faces: {
                north: { uv: [0, 3, 16, 14], texture: '#barricade' },
                south: { uv: [0, 3, 16, 14], texture: '#barricade' },
                east: { uv: [14, 3, 16, 14], texture: '#barricade' },
                west: { uv: [0, 3, 2, 14], texture: '#barricade' },
              },
            },
          ],
        },
      },
    ],
  },
  // === 5 нових блоків для Першого шару (Зарослі печери) ===
  {
    id: 'cracked_cavern_slate',
    nameUk: 'Потрісканий печерний сланець',
    nameEn: 'Cracked Cavern Slate',
    roleUk: 'Розтріскана порода для урізноманітнення печерних стін, обвалів і давніх руїн.',
    javaClass: 'Block',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '1.8f',
    variants: [
      {
        id: 'default',
        label: 'Цільний камінь із тріщинами',
        modelName: 'cracked_cavern_slate',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/cracked_cavern_slate',
            particle: 'mine_cu:block/cracked_cavern_slate',
          },
          elements: [
            {
              name: 'cracked_slate_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'mossy_bunker_concrete',
    nameUk: 'Замшілий бункерний бетон',
    nameEn: 'Mossy Bunker Concrete',
    roleUk: 'Старий бетон бункерів Першого шару, порослий вологим печерним мохом.',
    javaClass: 'Block',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.6f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок із мохом',
        modelName: 'mossy_bunker_concrete',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/mossy_bunker_concrete',
            particle: 'mine_cu:block/mossy_bunker_concrete',
          },
          elements: [
            {
              name: 'mossy_concrete_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'rusty_metal_beam',
    nameUk: 'Іржава металева балка',
    nameEn: 'Rusty Structural Beam',
    roleUk: '3D-двотаврова сталева балка для опор бункерів і перекриттів (ставиться по осях X/Y/Z).',
    javaClass: 'AxisShapedPillarBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '3.2f',
    variants: [
      {
        id: 'default',
        label: 'Структурна балка (axis=y)',
        modelName: 'rusty_metal_beam',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            beam: 'mine_cu:block/rusty_metal_beam',
            particle: 'mine_cu:block/rusty_metal_beam',
          },
          elements: [
            {
              name: 'beam_flange_west',
              from: [3, 0, 3],
              to: [5, 16, 13],
              faces: boxFaces([3, 0, 3], [5, 16, 13], '#beam'),
            },
            {
              name: 'beam_flange_east',
              from: [11, 0, 3],
              to: [13, 16, 13],
              faces: boxFaces([11, 0, 3], [13, 16, 13], '#beam'),
            },
            {
              name: 'beam_center_web',
              from: [5, 0, 6.5],
              to: [11, 16, 9.5],
              faces: boxFaces([5, 0, 6.5], [11, 16, 9.5], '#beam'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'cave_spore_bulb',
    nameUk: 'Спорова цибулина',
    nameEn: 'Cave Spore Bulb',
    roleUk: 'Біолюмінесцентна підземна рослина Першого шару (світло 8) для природного освітлення печер.',
    javaClass: 'CaveSporeBulbBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 8,
    hardness: '0.4f',
    variants: [
      {
        id: 'default',
        label: '3D-капсула',
        modelName: 'cave_spore_bulb',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            bulb: 'mine_cu:block/cave_spore_bulb',
            stem: 'mine_cu:block/cave_spore_stem',
            particle: 'mine_cu:block/cave_spore_bulb',
          },
          elements: [
            {
              name: 'spore_base_root',
              from: [5.5, 0, 5.5],
              to: [10.5, 2, 10.5],
              faces: boxFaces([5.5, 0, 5.5], [10.5, 2, 10.5], '#stem'),
            },
            {
              name: 'spore_stalk',
              from: [6.8, 2, 6.8],
              to: [9.2, 5.5, 9.2],
              faces: boxFaces([6.8, 2, 6.8], [9.2, 5.5, 9.2], '#stem'),
            },
            {
              name: 'spore_glow_pod',
              from: [4.2, 5, 4.2],
              to: [11.8, 12.2, 11.8],
              faces: boxFaces([4.2, 5, 4.2], [11.8, 12.2, 11.8], '#bulb'),
            },
            {
              name: 'spore_crown_tip',
              from: [6, 12.2, 6],
              to: [10, 14, 10],
              faces: boxFaces([6, 12.2, 6], [10, 14, 10], '#stem'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'rusty_barrel',
    nameUk: 'Іржава бочка',
    nameEn: 'Rusty Drum',
    roleUk: 'Кородована металева бочка з ребрами жорсткості для закинутих таборів і сховищ.',
    javaClass: 'RustyBarrelBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '2.5f',
    variants: [
      {
        id: 'default',
        label: '3D-бочка',
        modelName: 'rusty_barrel',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            side: 'mine_cu:block/rusty_barrel_side',
            top: 'mine_cu:block/rusty_barrel_top',
            particle: 'mine_cu:block/rusty_barrel_side',
          },
          elements: [
            {
              name: 'barrel_core',
              from: [2, 0, 2],
              to: [14, 16, 14],
              faces: {
                ...boxFaces([2, 0, 2], [14, 16, 14], '#side'),
                up: { uv: [2, 2, 14, 14], texture: '#top' },
                down: { uv: [2, 2, 14, 14], texture: '#top' },
              },
            },
            {
              name: 'barrel_hoop_lower',
              from: [1.5, 4, 1.5],
              to: [14.5, 5.5, 14.5],
              faces: boxFaces([1.5, 4, 1.5], [14.5, 5.5, 14.5], '#side'),
            },
            {
              name: 'barrel_hoop_upper',
              from: [1.5, 10.5, 1.5],
              to: [14.5, 12, 14.5],
              faces: boxFaces([1.5, 10.5, 1.5], [14.5, 12, 14.5], '#side'),
            },
          ],
        },
      },
    ],
  },
  // === Нові декоративні блоки для Лабораторії (Шар 0) ===
  {
    id: 'lab_server_rack',
    nameUk: 'Серверна стійка',
    nameEn: 'Lab Server Rack',
    roleUk: 'Направлена обчислювальна стійка з індикаторами стану (слабке світіння 3) для серверних Лабораторії.',
    javaClass: 'LabServerRackBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 3,
    hardness: '2.6f',
    variants: [
      {
        id: 'default',
        label: '3D-стійка (направлена)',
        modelName: 'lab_server_rack',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            front: 'mine_cu:block/lab_server_rack_front',
            side: 'mine_cu:block/lab_server_rack_side',
            particle: 'mine_cu:block/lab_server_rack_side',
          },
          elements: [
            {
              name: 'rack_chassis',
              from: [1.5, 0, 2],
              to: [14.5, 16, 15],
              faces: {
                ...boxFaces([1.5, 0, 2], [14.5, 16, 15], '#side'),
                north: { uv: [1.5, 0, 14.5, 16], texture: '#front' },
              },
            },
            {
              name: 'rack_front_rail_left',
              from: [1.2, 0, 1],
              to: [2.5, 16, 2],
              faces: boxFaces([1.2, 0, 1], [2.5, 16, 2], '#side'),
            },
            {
              name: 'rack_front_rail_right',
              from: [13.5, 0, 1],
              to: [14.8, 16, 2],
              faces: boxFaces([13.5, 0, 1], [14.8, 16, 2], '#side'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_bio_tube',
    nameUk: 'Біокапсула',
    nameEn: 'Bio-Containment Tube',
    roleUk: 'Напівпрозора дослідницька колба з підсвіткою рідини (світло 6) для біолабораторій Шару 0.',
    javaClass: 'LabBioTubeBlock',
    layerGroup: 'lab0',
    renderLayer: 'translucent',
    lightLevel: 6,
    hardness: '1.8f',
    variants: [
      {
        id: 'default',
        label: 'Скляна капсула зі зразком',
        modelName: 'lab_bio_tube',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            cap: 'mine_cu:block/lab_bio_tube_cap',
            glass: 'mine_cu:block/lab_bio_tube_glass',
            core: 'mine_cu:block/cave_spore_bulb',
            particle: 'mine_cu:block/lab_bio_tube_cap',
          },
          elements: [
            {
              name: 'tube_base',
              from: [2, 0, 2],
              to: [14, 2.5, 14],
              faces: boxFaces([2, 0, 2], [14, 2.5, 14], '#cap'),
            },
            {
              name: 'tube_top',
              from: [2, 13.5, 2],
              to: [14, 16, 14],
              faces: boxFaces([2, 13.5, 2], [14, 16, 14], '#cap'),
            },
            {
              name: 'tube_pillar_nw',
              from: [2.2, 2.5, 2.2],
              to: [3.4, 13.5, 3.4],
              faces: boxFaces([2.2, 2.5, 2.2], [3.4, 13.5, 3.4], '#cap'),
            },
            {
              name: 'tube_pillar_ne',
              from: [12.6, 2.5, 2.2],
              to: [13.8, 13.5, 3.4],
              faces: boxFaces([12.6, 2.5, 2.2], [13.8, 13.5, 3.4], '#cap'),
            },
            {
              name: 'tube_pillar_sw',
              from: [2.2, 2.5, 12.6],
              to: [3.4, 13.5, 13.8],
              faces: boxFaces([2.2, 2.5, 12.6], [3.4, 13.5, 13.8], '#cap'),
            },
            {
              name: 'tube_pillar_se',
              from: [12.6, 2.5, 12.6],
              to: [13.8, 13.5, 13.8],
              faces: boxFaces([12.6, 2.5, 12.6], [13.8, 13.5, 13.8], '#cap'),
            },
            {
              name: 'tube_specimen_core',
              from: [6, 5, 6],
              to: [10, 11, 10],
              faces: boxFaces([6, 5, 6], [10, 11, 10], '#core'),
            },
            {
              name: 'tube_glass_tank',
              from: [3.2, 2.5, 3.2],
              to: [12.8, 13.5, 12.8],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#glass' },
                south: { uv: [0, 0, 16, 16], texture: '#glass' },
                east: { uv: [0, 0, 16, 16], texture: '#glass' },
                west: { uv: [0, 0, 16, 16], texture: '#glass' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_wall_monitor',
    nameUk: 'Настінний монітор',
    nameEn: 'Wall Monitor',
    roleUk: 'Широкоформатний екран телеметрії (світло 4), що кріпиться на стіни відсіків Лабораторії.',
    javaClass: 'LabWallMonitorBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 4,
    hardness: '1.5f',
    variants: [
      {
        id: 'default',
        label: 'Настінне кріплення',
        modelName: 'lab_wall_monitor',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            front: 'mine_cu:block/lab_wall_monitor_front',
            side: 'mine_cu:block/lab_wall_monitor_side',
            particle: 'mine_cu:block/lab_wall_monitor_side',
          },
          elements: [
            {
              name: 'monitor_bracket',
              from: [5, 5.5, 14.2],
              to: [11, 10.5, 16],
              faces: boxFaces([5, 5.5, 14.2], [11, 10.5, 16], '#side'),
            },
            {
              name: 'monitor_chassis',
              from: [1, 3.5, 12],
              to: [15, 12.5, 14.2],
              faces: {
                ...boxFaces([1, 3.5, 12], [15, 12.5, 14.2], '#side'),
                north: { uv: [0, 0, 16, 16], texture: '#front' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'lab_steel_table',
    nameUk: 'Лабораторний стіл',
    nameEn: 'Lab Steel Table',
    roleUk: 'Стальний медично-дослідницький стіл із тонкими ніжками для обладнання й предметів.',
    javaClass: 'LabSteelTableBlock',
    layerGroup: 'lab0',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '2.4f',
    variants: [
      {
        id: 'default',
        label: '3D-стіл',
        modelName: 'lab_steel_table',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            top: 'mine_cu:block/lab_steel_table_top',
            side: 'mine_cu:block/lab_steel_table_side',
            particle: 'mine_cu:block/lab_steel_table_top',
          },
          elements: [
            {
              name: 'table_top_slab',
              from: [0, 12.5, 0],
              to: [16, 16, 16],
              faces: {
                ...boxFaces([0, 12.5, 0], [16, 16, 16], '#side'),
                up: { uv: [0, 0, 16, 16], texture: '#top' },
              },
            },
            {
              name: 'table_leg_nw',
              from: [1, 0, 1],
              to: [3, 12.5, 3],
              faces: boxFaces([1, 0, 1], [3, 12.5, 3], '#side'),
            },
            {
              name: 'table_leg_ne',
              from: [13, 0, 1],
              to: [15, 12.5, 3],
              faces: boxFaces([13, 0, 1], [15, 12.5, 3], '#side'),
            },
            {
              name: 'table_leg_sw',
              from: [1, 0, 13],
              to: [3, 12.5, 15],
              faces: boxFaces([1, 0, 13], [3, 12.5, 15], '#side'),
            },
            {
              name: 'table_leg_se',
              from: [13, 0, 13],
              to: [15, 12.5, 15],
              faces: boxFaces([13, 0, 13], [15, 12.5, 15], '#side'),
            },
          ],
        },
      },
    ],
  },
  // === Нові декоративні блоки для Першого шару (Печери та Бункери) ===
  {
    id: 'mineral_crystal_cluster',
    nameUk: 'Мінеральний кристал',
    nameEn: 'Mineral Crystal Cluster',
    roleUk: 'Сяючий друз підземних кристалів Першого шару (світло 6) для освітлення печер і жил.',
    javaClass: 'MineralCrystalClusterBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 6,
    hardness: '1.6f',
    variants: [
      {
        id: 'default',
        label: 'Друза кристалів',
        modelName: 'mineral_crystal_cluster',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            crystal: 'mine_cu:block/mineral_crystal',
            base: 'mine_cu:block/cavern_slate',
            particle: 'mine_cu:block/mineral_crystal',
          },
          elements: [
            {
              name: 'crystal_slate_base',
              from: [3, 0, 3],
              to: [13, 2, 13],
              faces: boxFaces([3, 0, 3], [13, 2, 13], '#base'),
            },
            {
              name: 'crystal_main_spire',
              from: [6.2, 1.5, 6.2],
              to: [9.8, 13, 9.8],
              rotation: { origin: [8, 2, 8], axis: 'z', angle: 0 },
              faces: boxFaces([6.2, 1.5, 6.2], [9.8, 13, 9.8], '#crystal'),
            },
            {
              name: 'crystal_side_east',
              from: [8.5, 1, 5.5],
              to: [11.5, 9.5, 8.5],
              rotation: { origin: [9, 2, 7], axis: 'z', angle: -22.5 },
              faces: boxFaces([8.5, 1, 5.5], [11.5, 9.5, 8.5], '#crystal'),
            },
            {
              name: 'crystal_side_west',
              from: [4.2, 1, 7],
              to: [7.2, 8.5, 10],
              rotation: { origin: [6, 2, 8.5], axis: 'z', angle: 22.5 },
              faces: boxFaces([4.2, 1, 7], [7.2, 8.5, 10], '#crystal'),
            },
            {
              name: 'crystal_side_south',
              from: [6.5, 1, 8.8],
              to: [9.2, 7.5, 11.5],
              rotation: { origin: [7.8, 2, 9.5], axis: 'x', angle: 22.5 },
              faces: boxFaces([6.5, 1, 8.8], [9.2, 7.5, 11.5], '#crystal'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'overgrown_bunker_panel',
    nameUk: 'Заросла панель бункера',
    nameEn: 'Overgrown Bunker Panel',
    roleUk: 'Іржава технічна плита підземного бункера, оповита густим печерним мохом Першого шару.',
    javaClass: 'Block',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.8f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок',
        modelName: 'overgrown_bunker_panel',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/overgrown_bunker_panel',
            particle: 'mine_cu:block/overgrown_bunker_panel',
          },
          elements: [
            {
              name: 'overgrown_bunker_panel_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'hanging_cables',
    nameUk: 'Звисаючі кабелі',
    nameEn: 'Hanging Cables',
    roleUk: 'Обірвані силові проводи під стелею (без колізії — можна вільно проходити крізь них).',
    javaClass: 'HangingCablesBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '0.6f',
    variants: [
      {
        id: 'default',
        label: 'Підвісний жмут',
        modelName: 'hanging_cables',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            cables: 'mine_cu:block/hanging_cables',
            box: 'mine_cu:block/lab_server_rack_side',
            particle: 'mine_cu:block/hanging_cables',
          },
          elements: [
            {
              name: 'cable_ceiling_box',
              from: [5, 14, 5],
              to: [11, 16, 11],
              faces: boxFaces([5, 14, 5], [11, 16, 11], '#box'),
            },
            {
              name: 'cable_cross_a',
              from: [1, 2, 7.9],
              to: [15, 14.5, 8.1],
              rotation: { origin: [8, 8, 8], axis: 'y', angle: 45 },
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#cables' },
                south: { uv: [0, 0, 16, 16], texture: '#cables' },
              },
            },
            {
              name: 'cable_cross_b',
              from: [1, 2, 7.9],
              to: [15, 14.5, 8.1],
              rotation: { origin: [8, 8, 8], axis: 'y', angle: -45 },
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#cables' },
                south: { uv: [0, 0, 16, 16], texture: '#cables' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'rubble_pile',
    nameUk: 'Купа уламків',
    nameEn: 'Cavern Rubble Pile',
    roleUk: 'Низький навал каменю, битого бетону й арматури на підлозі після обвалів Першого шару.',
    javaClass: 'RubblePileBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '1.4f',
    variants: [
      {
        id: 'default',
        label: 'Обвал на підлозі',
        modelName: 'rubble_pile',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            rubble: 'mine_cu:block/rubble_pile',
            concrete: 'mine_cu:block/bunker_concrete',
            particle: 'mine_cu:block/rubble_pile',
          },
          elements: [
            {
              name: 'rubble_mound_base',
              from: [1, 0, 1],
              to: [15, 3, 15],
              faces: boxFaces([1, 0, 1], [15, 3, 15], '#rubble'),
            },
            {
              name: 'rubble_concrete_chunk',
              from: [2.5, 3, 3],
              to: [9.5, 6.2, 9.5],
              rotation: { origin: [6, 4.5, 6], axis: 'y', angle: 22.5 },
              faces: boxFaces([2.5, 3, 3], [9.5, 6.2, 9.5], '#concrete'),
            },
            {
              name: 'rubble_slate_chunk',
              from: [7.5, 3, 7],
              to: [13.5, 5.4, 13.5],
              faces: boxFaces([7.5, 3, 7], [13.5, 5.4, 13.5], '#rubble'),
            },
            {
              name: 'rubble_peak_stone',
              from: [5, 5.2, 5.5],
              to: [9.5, 7.6, 10],
              faces: boxFaces([5, 5.2, 5.5], [9.5, 7.6, 10], '#rubble'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'glow_plant',
    nameUk: 'Світноцвіт',
    nameEn: 'Glow Plant',
    roleUk: 'Світна 3D-квітка Першого шару (світло 10) — при зламі випадає 1–3 світних фруктів.',
    javaClass: 'GlowPlantBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 10,
    hardness: '0.1f',
    variants: [
      {
        id: 'default',
        label: '3D-рослина',
        modelName: 'glow_plant',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            stem: 'mine_cu:block/glow_plant_stem',
            blossom: 'mine_cu:block/glow_plant_blossom',
            particle: 'mine_cu:block/glow_plant_stem',
          },
          elements: [
            // Mossy root tuft anchored on the floor
            {
              name: 'moss_base_main',
              from: [5.2, 0, 5.2],
              to: [11.0, 2.0, 10.8],
              faces: boxFaces([5.2, 0, 5.2], [11.0, 2.0, 10.8], '#stem'),
            },
            {
              name: 'moss_base_crown',
              from: [6.2, 1.8, 6.0],
              to: [10.0, 3.2, 10.0],
              faces: boxFaces([6.2, 1.8, 6.0], [10.0, 3.2, 10.0], '#stem'),
            },
            {
              name: 'moss_root_west',
              from: [4.5, 0.2, 6.4],
              to: [6.6, 2.0, 9.6],
              rotation: { origin: [6, 1.0, 8], axis: 'z', angle: 22.5 },
              faces: boxFaces([4.5, 0.2, 6.4], [6.6, 2.0, 9.6], '#stem'),
            },
            {
              name: 'moss_root_east',
              from: [9.6, 0.1, 6.2],
              to: [11.7, 1.8, 9.4],
              rotation: { origin: [10, 0.9, 8], axis: 'z', angle: -22.5 },
              faces: boxFaces([9.6, 0.1, 6.2], [11.7, 1.8, 9.4], '#stem'),
            },
            {
              name: 'moss_tuft_north',
              from: [6.8, 0.2, 4.6],
              to: [9.2, 1.7, 6.6],
              rotation: { origin: [8, 0.9, 6], axis: 'x', angle: 22.5 },
              faces: boxFaces([6.8, 0.2, 4.6], [9.2, 1.7, 6.6], '#stem'),
            },
            {
              name: 'moss_tuft_south',
              from: [6.8, 0.2, 9.4],
              to: [9.2, 1.7, 11.4],
              rotation: { origin: [8, 0.9, 10], axis: 'x', angle: -22.5 },
              faces: boxFaces([6.8, 0.2, 9.4], [9.2, 1.7, 11.4], '#stem'),
            },
            // Main arching stem rising upward and curving left (-X)
            {
              name: 'stem_main_lower',
              from: [7.2, 2.6, 7.2],
              to: [8.8, 8.6, 8.8],
              faces: boxFaces([7.2, 2.6, 7.2], [8.8, 8.6, 8.8], '#stem'),
            },
            {
              name: 'stem_leaf_sprout',
              from: [7.4, 4.6, 5.4],
              to: [8.6, 5.5, 7.5],
              rotation: { origin: [8.0, 5.0, 7.4], axis: 'x', angle: 22.5 },
              faces: boxFaces([7.4, 4.6, 5.4], [8.6, 5.5, 7.5], '#stem'),
            },
            {
              name: 'stem_main_mid',
              from: [7.3, 8.1, 7.3],
              to: [8.7, 12.6, 8.7],
              rotation: { origin: [8.0, 8.4, 8.0], axis: 'z', angle: 22.5 },
              faces: boxFaces([7.3, 8.1, 7.3], [8.7, 12.6, 8.7], '#stem'),
            },
            {
              name: 'stem_main_top',
              from: [5.9, 11.6, 7.35],
              to: [7.1, 14.3, 8.65],
              rotation: { origin: [6.5, 11.9, 8.0], axis: 'z', angle: 45 },
              faces: boxFaces([5.9, 11.6, 7.35], [7.1, 14.3, 8.65], '#stem'),
            },
            // Primary drooping calyx cup and glowing cream blossom (-X crown)
            {
              name: 'calyx_main_cup',
              from: [3.5, 12.2, 6.7],
              to: [5.3, 14.6, 9.3],
              rotation: { origin: [5.0, 13.4, 8.0], axis: 'z', angle: 22.5 },
              faces: boxFaces([3.5, 12.2, 6.7], [5.3, 14.6, 9.3], '#stem'),
            },
            {
              name: 'calyx_main_brim',
              from: [3.2, 12.0, 6.4],
              to: [4.0, 14.8, 9.6],
              rotation: { origin: [5.0, 13.4, 8.0], axis: 'z', angle: 22.5 },
              faces: boxFaces([3.2, 12.0, 6.4], [4.0, 14.8, 9.6], '#stem'),
            },
            {
              name: 'blossom_main_core',
              from: [1.4, 11.9, 6.5],
              to: [3.8, 14.7, 9.5],
              rotation: { origin: [5.0, 13.4, 8.0], axis: 'z', angle: 22.5 },
              faces: allFaces('#blossom', [0, 0, 16, 16]),
            },
            {
              name: 'blossom_main_tip',
              from: [0.7, 12.3, 7.0],
              to: [1.8, 14.1, 9.0],
              rotation: { origin: [5.0, 13.4, 8.0], axis: 'z', angle: 22.5 },
              faces: allFaces('#blossom', [2, 2, 14, 14]),
            },
            {
              name: 'blossom_main_petal_n',
              from: [1.6, 12.2, 6.0],
              to: [3.6, 14.2, 6.7],
              rotation: { origin: [5.0, 13.4, 8.0], axis: 'z', angle: 22.5 },
              faces: allFaces('#blossom', [1, 1, 15, 15]),
            },
            {
              name: 'blossom_main_petal_s',
              from: [1.6, 12.2, 9.3],
              to: [3.6, 14.2, 10.0],
              rotation: { origin: [5.0, 13.4, 8.0], axis: 'z', angle: 22.5 },
              faces: allFaces('#blossom', [1, 1, 15, 15]),
            },
            {
              name: 'blossom_main_droop',
              from: [1.2, 11.2, 7.1],
              to: [3.2, 12.2, 8.9],
              rotation: { origin: [5.0, 13.4, 8.0], axis: 'z', angle: 22.5 },
              faces: allFaces('#blossom', [2, 2, 14, 14]),
            },
            // Secondary right branch (+X) with smaller glowing blossom
            {
              name: 'stem_branch_lower',
              from: [7.5, 6.4, 7.4],
              to: [8.7, 10.5, 8.6],
              rotation: { origin: [8.1, 6.8, 8.0], axis: 'z', angle: -45 },
              faces: boxFaces([7.5, 6.4, 7.4], [8.7, 10.5, 8.6], '#stem'),
            },
            {
              name: 'stem_branch_tip',
              from: [10.3, 8.75, 7.45],
              to: [12.3, 9.85, 8.55],
              rotation: { origin: [10.6, 9.3, 8.0], axis: 'z', angle: -22.5 },
              faces: boxFaces([10.3, 8.75, 7.45], [12.3, 9.85, 8.55], '#stem'),
            },
            {
              name: 'calyx_side_cup',
              from: [11.6, 7.8, 6.95],
              to: [13.0, 9.7, 9.05],
              rotation: { origin: [11.9, 8.75, 8.0], axis: 'z', angle: -22.5 },
              faces: boxFaces([11.6, 7.8, 6.95], [13.0, 9.7, 9.05], '#stem'),
            },
            {
              name: 'blossom_side_core',
              from: [12.7, 7.7, 6.8],
              to: [14.7, 9.8, 9.2],
              rotation: { origin: [11.9, 8.75, 8.0], axis: 'z', angle: -22.5 },
              faces: allFaces('#blossom', [0, 0, 16, 16]),
            },
            {
              name: 'blossom_side_tip',
              from: [14.4, 8.1, 7.25],
              to: [15.3, 9.4, 8.75],
              rotation: { origin: [11.9, 8.75, 8.0], axis: 'z', angle: -22.5 },
              faces: allFaces('#blossom', [2, 2, 14, 14]),
            },
            {
              name: 'blossom_side_droop',
              from: [12.9, 7.2, 7.25],
              to: [14.3, 7.9, 8.75],
              rotation: { origin: [11.9, 8.75, 8.0], axis: 'z', angle: -22.5 },
              faces: allFaces('#blossom', [2, 2, 14, 14]),
            },
          ],
        },
      },
    ],
  },
  // === Нові блоки та пастки Першого шару для генерації світу ===
  {
    id: 'bear_trap',
    nameUk: 'Капкан',
    nameEn: 'Bear Trap',
    roleUk: 'Стальна пастка Першого шару: спрацьовує на гравців, мобів і навіть предмети. Наносить 8 од. шкоди, гарантований перелом і сильну кровотечу; щоб відкрити та забрати, треба навестись, натиснути ПКМ і спамити ЛКМ.',
    javaClass: 'BearTrapBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '3.2f',
    variants: [
      {
        id: 'open',
        label: 'Зведений (відкритий)',
        modelName: 'bear_trap_open',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            metal: 'mine_cu:block/bear_trap_metal',
            plate: 'mine_cu:block/bear_trap_plate',
            particle: 'mine_cu:block/bear_trap_metal',
          },
          elements: [
            // Base crossbar frame
            {
              name: 'trap_cross_bar',
              from: [1.5, 0, 6.5],
              to: [14.5, 1.0, 9.5],
              faces: boxFaces([1.5, 0, 6.5], [14.5, 1.0, 9.5], '#metal'),
            },
            {
              name: 'trap_spine_bar',
              from: [6.8, 0, 2],
              to: [9.2, 0.9, 14],
              faces: boxFaces([6.8, 0, 2], [9.2, 0.9, 14], '#metal'),
            },
            // Spring loops at ends
            {
              name: 'trap_spring_west',
              from: [0.6, 0.4, 6.0],
              to: [2.4, 2.1, 10.0],
              faces: boxFaces([0.6, 0.4, 6.0], [2.4, 2.1, 10.0], '#metal'),
            },
            {
              name: 'trap_spring_east',
              from: [13.6, 0.4, 6.0],
              to: [15.4, 2.1, 10.0],
              faces: boxFaces([13.6, 0.4, 6.0], [15.4, 2.1, 10.0], '#metal'),
            },
            // Central red trigger pressure plate
            {
              name: 'trap_trigger_pan',
              from: [5.5, 1.0, 5.5],
              to: [10.5, 1.8, 10.5],
              faces: {
                ...boxFaces([5.5, 1.0, 5.5], [10.5, 1.8, 10.5], '#plate'),
                up: { uv: [0, 0, 16, 16], texture: '#plate' },
              },
            },
            // North open serrated jaw + spikes
            {
              name: 'jaw_north_rail',
              from: [2.5, 0.6, 2.0],
              to: [13.5, 1.8, 3.3],
              faces: boxFaces([2.5, 0.6, 2.0], [13.5, 1.8, 3.3], '#metal'),
            },
            {
              name: 'jaw_north_tooth_1',
              from: [3.2, 1.8, 2.2],
              to: [4.4, 3.2, 3.1],
              faces: boxFaces([3.2, 1.8, 2.2], [4.4, 3.2, 3.1], '#metal'),
            },
            {
              name: 'jaw_north_tooth_2',
              from: [6.0, 1.8, 2.2],
              to: [7.2, 3.4, 3.1],
              faces: boxFaces([6.0, 1.8, 2.2], [7.2, 3.4, 3.1], '#metal'),
            },
            {
              name: 'jaw_north_tooth_3',
              from: [8.8, 1.8, 2.2],
              to: [10.0, 3.4, 3.1],
              faces: boxFaces([8.8, 1.8, 2.2], [10.0, 3.4, 3.1], '#metal'),
            },
            {
              name: 'jaw_north_tooth_4',
              from: [11.6, 1.8, 2.2],
              to: [12.8, 3.2, 3.1],
              faces: boxFaces([11.6, 1.8, 2.2], [12.8, 3.2, 3.1], '#metal'),
            },
            // South open serrated jaw + spikes
            {
              name: 'jaw_south_rail',
              from: [2.5, 0.6, 12.7],
              to: [13.5, 1.8, 14.0],
              faces: boxFaces([2.5, 0.6, 12.7], [13.5, 1.8, 14.0], '#metal'),
            },
            {
              name: 'jaw_south_tooth_1',
              from: [3.2, 1.8, 12.9],
              to: [4.4, 3.2, 13.8],
              faces: boxFaces([3.2, 1.8, 12.9], [4.4, 3.2, 13.8], '#metal'),
            },
            {
              name: 'jaw_south_tooth_2',
              from: [6.0, 1.8, 12.9],
              to: [7.2, 3.4, 13.8],
              faces: boxFaces([6.0, 1.8, 12.9], [7.2, 3.4, 13.8], '#metal'),
            },
            {
              name: 'jaw_south_tooth_3',
              from: [8.8, 1.8, 12.9],
              to: [10.0, 3.4, 13.8],
              faces: boxFaces([8.8, 1.8, 12.9], [10.0, 3.4, 13.8], '#metal'),
            },
            {
              name: 'jaw_south_tooth_4',
              from: [11.6, 1.8, 12.9],
              to: [12.8, 3.2, 13.8],
              faces: boxFaces([11.6, 1.8, 12.9], [12.8, 3.2, 13.8], '#metal'),
            },
          ],
        },
      },
      {
        id: 'closed',
        label: 'Спрацьований (закритий)',
        modelName: 'bear_trap_closed',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            metal: 'mine_cu:block/bear_trap_metal',
            plate: 'mine_cu:block/bear_trap_plate',
            particle: 'mine_cu:block/bear_trap_metal',
          },
          elements: [
            {
              name: 'trap_cross_bar',
              from: [1.5, 0, 6.5],
              to: [14.5, 1.0, 9.5],
              faces: boxFaces([1.5, 0, 6.5], [14.5, 1.0, 9.5], '#metal'),
            },
            {
              name: 'trap_spring_west',
              from: [0.8, 0.4, 6.2],
              to: [2.6, 2.2, 9.8],
              faces: boxFaces([0.8, 0.4, 6.2], [2.6, 2.2, 9.8], '#metal'),
            },
            {
              name: 'trap_spring_east',
              from: [13.4, 0.4, 6.2],
              to: [15.2, 2.2, 9.8],
              faces: boxFaces([13.4, 0.4, 6.2], [15.2, 2.2, 9.8], '#metal'),
            },
            {
              name: 'trap_trigger_depressed',
              from: [5.5, 0.6, 5.5],
              to: [10.5, 1.2, 10.5],
              faces: {
                ...boxFaces([5.5, 0.6, 5.5], [10.5, 1.2, 10.5], '#plate'),
                up: { uv: [0, 0, 16, 16], texture: '#plate' },
              },
            },
            // Snapped vertical north & south jaws clamped together
            {
              name: 'closed_jaw_north',
              from: [2.5, 1.2, 5.2],
              to: [13.5, 7.2, 6.5],
              rotation: { origin: [8, 1.2, 7.2], axis: 'x', angle: 22.5 },
              faces: boxFaces([2.5, 1.2, 5.2], [13.5, 7.2, 6.5], '#metal'),
            },
            {
              name: 'closed_jaw_south',
              from: [2.5, 1.2, 9.5],
              to: [13.5, 7.2, 10.8],
              rotation: { origin: [8, 1.2, 8.8], axis: 'x', angle: -22.5 },
              faces: boxFaces([2.5, 1.2, 9.5], [13.5, 7.2, 10.8], '#metal'),
            },
            {
              name: 'closed_teeth_ridge',
              from: [3.4, 6.2, 7.1],
              to: [12.6, 8.1, 8.9],
              faces: boxFaces([3.4, 6.2, 7.1], [12.6, 8.1, 8.9], '#plate'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'jump_pad',
    nameUk: 'Джам пад',
    nameEn: 'Pneumatic Jump Pad',
    roleUk: 'Механічний пружинний майданчик без шкоди: підкидає гравця та мобів на 5–10 блоків угору й гасить падіння. При зламі випадає металолом, шестерні та пластина сталі.',
    javaClass: 'JumpPadBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 3,
    hardness: '2.0f',
    variants: [
      {
        id: 'default',
        label: '3D-платформа',
        modelName: 'jump_pad',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            top: 'mine_cu:block/jump_pad_top',
            side: 'mine_cu:block/jump_pad_side',
            particle: 'mine_cu:block/jump_pad_top',
          },
          elements: [
            {
              name: 'pad_base_plate',
              from: [0.5, 0, 0.5],
              to: [15.5, 2.2, 15.5],
              faces: boxFaces([0.5, 0, 0.5], [15.5, 2.2, 15.5], '#side'),
            },
            {
              name: 'pad_piston_core',
              from: [4.5, 2.2, 4.5],
              to: [11.5, 4.8, 11.5],
              faces: boxFaces([4.5, 2.2, 4.5], [11.5, 4.8, 11.5], '#side'),
            },
            {
              name: 'pad_spring_nw',
              from: [2.0, 2.2, 2.0],
              to: [4.0, 4.8, 4.0],
              faces: boxFaces([2.0, 2.2, 2.0], [4.0, 4.8, 4.0], '#side'),
            },
            {
              name: 'pad_spring_ne',
              from: [12.0, 2.2, 2.0],
              to: [14.0, 4.8, 4.0],
              faces: boxFaces([12.0, 2.2, 2.0], [14.0, 4.8, 4.0], '#side'),
            },
            {
              name: 'pad_spring_sw',
              from: [2.0, 2.2, 12.0],
              to: [4.0, 4.8, 14.0],
              faces: boxFaces([2.0, 2.2, 12.0], [4.0, 4.8, 14.0], '#side'),
            },
            {
              name: 'pad_spring_se',
              from: [12.0, 2.2, 12.0],
              to: [14.0, 4.8, 14.0],
              faces: boxFaces([12.0, 2.2, 12.0], [14.0, 4.8, 14.0], '#side'),
            },
            {
              name: 'pad_launch_deck',
              from: [1.0, 4.8, 1.0],
              to: [15.0, 6.4, 15.0],
              faces: {
                ...boxFaces([1.0, 4.8, 1.0], [15.0, 6.4, 15.0], '#side'),
                up: { uv: [0, 0, 16, 16], texture: '#top' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'cavern_stalagmite',
    nameUk: 'Сланцевий сталагміт',
    nameEn: 'Cavern Stalagmite',
    roleUk: 'Гострий кам’яний шип Першого шару для підземних печер. Падіння зверху наносить колючу шкоду й може викликати кровотечу; при добуванні дає 1–2 уламки сланцю.',
    javaClass: 'CavernStalagmiteBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '1.8f',
    variants: [
      {
        id: 'default',
        label: '3D-шип',
        modelName: 'cavern_stalagmite',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            stone: 'mine_cu:block/cavern_stalagmite',
            particle: 'mine_cu:block/cavern_stalagmite',
          },
          elements: [
            {
              name: 'spire_base',
              from: [3.0, 0, 3.0],
              to: [13.0, 4.0, 13.0],
              faces: boxFaces([3.0, 0, 3.0], [13.0, 4.0, 13.0], '#stone'),
            },
            {
              name: 'spire_mid',
              from: [4.8, 4.0, 4.8],
              to: [11.2, 9.5, 11.2],
              faces: boxFaces([4.8, 4.0, 4.8], [11.2, 9.5, 11.2], '#stone'),
            },
            {
              name: 'spire_upper',
              from: [6.2, 9.5, 6.2],
              to: [9.8, 13.5, 9.8],
              faces: boxFaces([6.2, 9.5, 6.2], [9.8, 13.5, 9.8], '#stone'),
            },
            {
              name: 'spire_tip',
              from: [7.2, 13.5, 7.2],
              to: [8.8, 15.8, 8.8],
              faces: boxFaces([7.2, 13.5, 7.2], [8.8, 15.8, 8.8], '#stone'),
            },
            {
              name: 'spire_sub_east',
              from: [10.0, 0, 6.5],
              to: [13.5, 6.2, 10.0],
              faces: boxFaces([10.0, 0, 6.5], [13.5, 6.2, 10.0], '#stone'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'rust_grate_trap',
    nameUk: 'Прогнила решітка-пастка',
    nameEn: 'Collapsing Rust Grate',
    roleUk: 'Підступна кородована решітка над проваллями Першого шару: тріскає й провалюється через 0.35с після наступання гравця або моба.',
    javaClass: 'RustGrateTrapBlock',
    layerGroup: 'layer1',
    renderLayer: 'cutout',
    lightLevel: 0,
    hardness: '1.2f',
    variants: [
      {
        id: 'default',
        label: 'Хитка плита',
        modelName: 'rust_grate_trap',
        json: {
          parent: 'minecraft:block/block',
          textures: {
            grate: 'mine_cu:block/rust_grate_trap',
            particle: 'mine_cu:block/rust_grate_trap',
          },
          elements: [
            {
              name: 'grate_top_slab',
              from: [0, 13, 0],
              to: [16, 16, 16],
              faces: boxFaces([0, 13, 0], [16, 16, 16], '#grate'),
            },
            {
              name: 'grate_support_rim_n',
              from: [0, 11.5, 0],
              to: [16, 13, 1.5],
              faces: boxFaces([0, 11.5, 0], [16, 13, 1.5], '#grate'),
            },
            {
              name: 'grate_support_rim_s',
              from: [0, 11.5, 14.5],
              to: [16, 13, 16],
              faces: boxFaces([0, 11.5, 14.5], [16, 13, 16], '#grate'),
            },
          ],
        },
      },
    ],
  },
  {
    id: 'mossy_slate_bricks',
    nameUk: 'Заросла сланцева цегла',
    nameEn: 'Mossy Slate Bricks',
    roleUk: 'Давня кладка підземних руїн Першого шару, поросла печерним мохом для варіативної генерації залів.',
    javaClass: 'Block',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.8f',
    variants: [
      {
        id: 'default',
        label: 'Цільний блок',
        modelName: 'mossy_slate_bricks',
        json: {
          parent: 'minecraft:block/cube_all',
          textures: {
            all: 'mine_cu:block/mossy_slate_bricks',
            particle: 'mine_cu:block/mossy_slate_bricks',
          },
          elements: [
            {
              name: 'mossy_slate_bricks_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#all', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'cracked_slate_pillar',
    nameUk: 'Тріснута сланцева колона',
    nameEn: 'Cracked Slate Pillar',
    roleUk: 'Різьблена опорна колона зі сланцю (ставиться по осях X/Y/Z) для шахт та бункерних коридорів Першого шару.',
    javaClass: 'PillarBlock',
    layerGroup: 'layer1',
    renderLayer: 'solid',
    lightLevel: 0,
    hardness: '2.8f',
    variants: [
      {
        id: 'default',
        label: 'Колона (осі X/Y/Z)',
        modelName: 'cracked_slate_pillar',
        json: {
          parent: 'minecraft:block/cube_column',
          textures: {
            end: 'mine_cu:block/cracked_slate_pillar_top',
            side: 'mine_cu:block/cracked_slate_pillar_side',
            particle: 'mine_cu:block/cracked_slate_pillar_side',
          },
          elements: [
            {
              name: 'cracked_slate_pillar_cube',
              from: [0, 0, 0],
              to: [16, 16, 16],
              faces: {
                north: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'north' },
                south: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'south' },
                east: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'east' },
                west: { uv: [0, 0, 16, 16], texture: '#side', cullface: 'west' },
                up: { uv: [0, 0, 16, 16], texture: '#end', cullface: 'up' },
                down: { uv: [0, 0, 16, 16], texture: '#end', cullface: 'down' },
              },
            },
          ],
        },
      },
    ],
  },
];
