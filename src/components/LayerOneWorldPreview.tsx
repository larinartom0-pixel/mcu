import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Compass,
  Crosshair,
  Eye,
  Layers,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { TextureAsset, pixelsToCanvas } from '../mod/textures';
import {
  BIOME_ORDER,
  LAYER_ONE_BIOMES,
  LayerOneBiomeId,
  LayerOneSimResult,
  SIM_BLOCK_VISUALS,
  SimBlockId,
  codeToBlockId,
  simulateLayerOneRegion,
} from '../mod/layerOneSim';

interface LayerOneWorldPreviewProps {
  textures: Record<string, TextureAsset>;
}

type PreviewMode = '2d' | '3d';

interface HoverInfo {
  x: number;
  y: number;
  z: number;
  blockId: SimBlockId;
  biomeId: LayerOneBiomeId;
}

const REGION_MIN_X = -20;
const REGION_MIN_Z = -20;
const REGION_SIZE_X = 52;
const REGION_SIZE_Z = 52;

const HIGHLIGHTED_BLOCKS = new Set<SimBlockId>([
  'bear_trap',
  'jump_pad',
  'rust_grate_trap',
  'cavern_stalagmite',
  'scavenge_crate',
  'geotree_lower',
  'geotree_upper',
  'mineral_crystal_cluster',
  'lab_emergency_light',
]);

function getSimBlock(sim: LayerOneSimResult, wx: number, wy: number, wz: number): SimBlockId {
  if (
    wy < sim.minY ||
    wy > sim.maxY ||
    wx < sim.minX ||
    wx >= sim.minX + sim.sizeX ||
    wz < sim.minZ ||
    wz >= sim.minZ + sim.sizeZ
  ) {
    return 'cavern_slate';
  }
  const idx = (((wy - sim.minY) * sim.sizeZ + (wz - sim.minZ)) * sim.sizeX) + (wx - sim.minX);
  return codeToBlockId(sim.blocks[idx]);
}

function getSimBiome(sim: LayerOneSimResult, wx: number, wz: number): LayerOneBiomeId {
  const cx = Math.max(sim.minX, Math.min(sim.minX + sim.sizeX - 1, wx));
  const cz = Math.max(sim.minZ, Math.min(sim.minZ + sim.sizeZ - 1, wz));
  const bCode = sim.biomes[(cz - sim.minZ) * sim.sizeX + (cx - sim.minX)];
  return BIOME_ORDER[bCode] ?? 'overgrown_cavern';
}

function isOpaqueRockForCaveExposure(id: SimBlockId): boolean {
  return (
    id === 'cavern_slate' ||
    id === 'cracked_cavern_slate' ||
    id === 'overgrown_slate' ||
    id === 'bunker_concrete' ||
    id === 'mossy_bunker_concrete' ||
    id === 'overgrown_bunker_panel' ||
    id === 'mossy_slate_bricks' ||
    id === 'bedrock'
  );
}

export const LayerOneWorldPreview: React.FC<LayerOneWorldPreviewProps> = ({ textures }) => {
  const [seed, setSeed] = useState<number>(202612);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('2d');
  const [highlightFeatures, setHighlightFeatures] = useState<boolean>(true);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const sim = useMemo(
    () =>
      simulateLayerOneRegion(seed, {
        minX: REGION_MIN_X,
        minZ: REGION_MIN_Z,
        sizeX: REGION_SIZE_X,
        sizeZ: REGION_SIZE_Z,
      }),
    [seed]
  );

  const [sliceY, setSliceY] = useState<number>(sim.spawn.y);
  const [sliceZ, setSliceZ] = useState<number>(sim.spawn.z);
  const [cutawayMinY, setCutawayMinY] = useState<number>(Math.max(-64, sim.spawn.y - 48));
  const [cutawayMaxY, setCutawayMaxY] = useState<number>(Math.min(319, sim.spawn.y + 24));
  const [cameraFocusTarget, setCameraFocusTarget] = useState<'spawn' | 'bedrock' | 'overview'>('spawn');
  const [cameraFocusTick, setCameraFocusTick] = useState<number>(0);

  // Sync slice coordinates automatically when regenerating a seed
  useEffect(() => {
    setSliceY(sim.spawn.y);
    setSliceZ(sim.spawn.z);
    setCutawayMinY(Math.max(sim.minY, sim.spawn.y - 48));
    setCutawayMaxY(Math.min(sim.maxY, sim.spawn.y + 24));
    setCameraFocusTarget('spawn');
    setHoverInfo(null);
  }, [sim]);

  const crossSectionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const topDownCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const threeCameraControlsRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    centerX: number;
    centerZ: number;
  } | null>(null);

  // Render 2D Vertical Cross-Section (X x Y at sliceZ, Y=-64..319)
  useEffect(() => {
    const canvas = crossSectionCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cellX = 7;
    const cellY = 1;
    const w = sim.sizeX * cellX;
    const h = sim.height * cellY;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.fillStyle = '#080b0e';
    ctx.fillRect(0, 0, w, h);

    for (let row = 0; row < sim.height; row++) {
      const wy = sim.maxY - row;
      const py = row * cellY;
      for (let i = 0; i < sim.sizeX; i++) {
        const wx = sim.minX + i;
        const px = i * cellX;
        const bId = getSimBlock(sim, wx, wy, sliceZ);
        const biome = getSimBiome(sim, wx, sliceZ);

        if (bId === 'air') {
          ctx.fillStyle = LAYER_ONE_BIOMES[biome].mapTint;
          ctx.globalAlpha = 0.28;
          ctx.fillRect(px, py, cellX, cellY);
          ctx.globalAlpha = 1;
          continue;
        }

        const vis = SIM_BLOCK_VISUALS[bId];
        ctx.fillStyle = vis.color;
        ctx.fillRect(px, py, cellX, cellY);

        if (highlightFeatures && HIGHLIGHTED_BLOCKS.has(bId)) {
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.65;
          ctx.fillRect(px, py, cellX, cellY);
          ctx.globalAlpha = 1;
        }
      }
    }

    // Horizontal guide for sliceY
    const sliceRowY = (sim.maxY - sliceY) * cellY + cellY / 2;
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, sliceRowY);
    ctx.lineTo(w, sliceRowY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Bedrock Platform marker (projected X, Y)
    const padPx = (sim.bedrockPlatform.x - sim.minX) * cellX + cellX / 2;
    const padPy = (sim.maxY - (sim.bedrockPlatform.y + 1)) * cellY + cellY / 2;
    const padAligned = Math.abs(sim.bedrockPlatform.z - sliceZ) <= 3;
    ctx.save();
    ctx.strokeStyle = '#f43f5e';
    ctx.fillStyle = padAligned ? '#f43f5e' : 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 1.8;
    if (!padAligned) ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.arc(padPx, padPy, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(padPx, padPy, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw Spawn Marker (projected X, Y near top)
    const spPx = (sim.spawn.x - sim.minX) * cellX + cellX / 2;
    const spPy = (sim.maxY - sim.spawn.y) * cellY + cellY / 2;
    const spAligned = Math.abs(sim.spawn.z - sliceZ) <= 2;
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.fillStyle = spAligned ? '#22d3ee' : 'rgba(34, 211, 238, 0.45)';
    ctx.lineWidth = 2;
    if (!spAligned) ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(spPx, spPy, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(spPx, spPy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }, [sim, sliceY, sliceZ, highlightFeatures]);

  // Render 2D Horizontal Map (X x Z at sliceY)
  useEffect(() => {
    const canvas = topDownCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cell = 7;
    const w = sim.sizeX * cell;
    const h = sim.sizeZ * cell;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.fillStyle = '#090d11';
    ctx.fillRect(0, 0, w, h);

    for (let iz = 0; iz < sim.sizeZ; iz++) {
      const wz = sim.minZ + iz;
      const pz = iz * cell;
      for (let ix = 0; ix < sim.sizeX; ix++) {
        const wx = sim.minX + ix;
        const px = ix * cell;
        const bId = getSimBlock(sim, wx, sliceY, wz);
        const biome = getSimBiome(sim, wx, wz);

        if (bId === 'air') {
          // Look up to 3 blocks below so open cave floors, traps, crates, and water are visible
          let floorPreview: SimBlockId = 'air';
          let depth = 1;
          for (let d = 1; d <= 4; d++) {
            const below = getSimBlock(sim, wx, sliceY - d, wz);
            if (below !== 'air') {
              floorPreview = below;
              depth = d;
              break;
            }
          }
          if (floorPreview !== 'air') {
            ctx.fillStyle = SIM_BLOCK_VISUALS[floorPreview].color;
            ctx.globalAlpha = Math.max(0.32, 0.92 - (depth - 1) * 0.18);
            ctx.fillRect(px, pz, cell, cell);
            ctx.globalAlpha = 1;

            if (highlightFeatures && HIGHLIGHTED_BLOCKS.has(floorPreview)) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1;
              ctx.strokeRect(px + 0.5, pz + 0.5, cell - 1, cell - 1);
            }
          } else {
            ctx.fillStyle = LAYER_ONE_BIOMES[biome].mapTint;
            ctx.globalAlpha = 0.45;
            ctx.fillRect(px, pz, cell, cell);
            ctx.globalAlpha = 1;
          }
        } else {
          ctx.fillStyle = SIM_BLOCK_VISUALS[bId].color;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(px, pz, cell, cell);
          ctx.globalAlpha = 1;

          // Subtle biome border tint on solid walls
          ctx.fillStyle = LAYER_ONE_BIOMES[biome].accentHex;
          ctx.globalAlpha = 0.08;
          ctx.fillRect(px, pz, cell, cell);
          ctx.globalAlpha = 1;

          if (highlightFeatures && HIGHLIGHTED_BLOCKS.has(bId)) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, pz + 0.5, cell - 1, cell - 1);
          }
        }
      }
    }

    // Cross-section Z guide line
    const sliceRowZ = (sliceZ - sim.minZ) * cell + cell / 2;
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.78)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, sliceRowZ);
    ctx.lineTo(w, sliceRowZ);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bedrock platform marker (8, 3, 8)
    const padPx = (sim.bedrockPlatform.x - sim.minX) * cell + cell / 2;
    const padPz = (sim.bedrockPlatform.z - sim.minZ) * cell + cell / 2;
    const nearPadY = Math.abs(sliceY - (sim.bedrockPlatform.y + 1)) <= 4;
    ctx.save();
    ctx.strokeStyle = '#f43f5e';
    ctx.fillStyle = nearPadY ? '#f43f5e' : 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 1.8;
    if (!nearPadY) ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.arc(padPx, padPz, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(padPx, padPz, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Spawn Point marker
    const spPx = (sim.spawn.x - sim.minX) * cell + cell / 2;
    const spPz = (sim.spawn.z - sim.minZ) * cell + cell / 2;
    const nearSpawnY = Math.abs(sliceY - sim.spawn.y) <= 4;
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.fillStyle = nearSpawnY ? '#22d3ee' : 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 2;
    if (!nearSpawnY) ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(spPx, spPz, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(spPx, spPz, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }, [sim, sliceY, sliceZ, highlightFeatures]);

  // 3D Three.js Interactive Cave Diorama with InstancedMesh + Spawn & Bedrock Beacons
  useEffect(() => {
    if (previewMode !== '3d') return;
    const mount = threeMountRef.current;
    if (!mount) return;

    setWebglError(null);
    const width = Math.max(mount.clientWidth, 300);
    const height = Math.max(mount.clientHeight, 360);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('Не вдалося ініціалізувати 3D WebGL у цьому браузері. Перемкнись на вкладку «2D Карта + Розріз».');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f13);
    scene.fog = new THREE.FogExp2(0x0b0f13, 0.0048);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 560);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxDistance = 320;
    controls.minDistance = 4;

    // 3D diorama window covering Spawn near top and Bedrock Platform at bottom
    const viewMinX = -10;
    const viewMaxX = 25;
    const viewMinZ = -10;
    const viewMaxZ = 25;
    const centerX = (viewMinX + viewMaxX) / 2;
    const centerZ = (viewMinZ + viewMaxZ) / 2;

    threeCameraControlsRef.current = { camera, controls, centerX, centerZ };

    // Lights
    scene.add(new THREE.AmbientLight(0xb8c8d8, 0.95));
    const hemi = new THREE.HemisphereLight(0xd8e8f8, 0x1e293b, 0.85);
    scene.add(hemi);
    const dirLight = new THREE.DirectionalLight(0xfff1d6, 1.15);
    dirLight.position.set(28, 340, 22);
    scene.add(dirLight);
    const fillLight = new THREE.DirectionalLight(0x67e8f9, 0.45);
    fillLight.position.set(-24, 140, -24);
    scene.add(fillLight);

    // Subtle local point lights at Spawn and Bedrock Platform
    const spawnPointLight = new THREE.PointLight(0x22d3ee, 18, 22);
    spawnPointLight.position.set(sim.spawn.x - centerX + 0.5, sim.spawn.y + 2.5, sim.spawn.z - centerZ + 0.5);
    scene.add(spawnPointLight);

    const gatePointLight = new THREE.PointLight(0xf43f5e, 18, 20);
    gatePointLight.position.set(
      sim.bedrockPlatform.x - centerX + 0.5,
      sim.bedrockPlatform.y + 3.0,
      sim.bedrockPlatform.z - centerZ + 0.5
    );
    scene.add(gatePointLight);

    const disposables: Array<{ dispose: () => void }> = [];

    // Group exposed block coordinates by SimBlockId within vertical cutaway window [yStart..yEnd]
    const yStart = Math.max(sim.minY, Math.min(cutawayMinY, cutawayMaxY));
    const yEnd = Math.min(sim.maxY, Math.max(cutawayMinY, cutawayMaxY));
    const buckets = new Map<SimBlockId, Array<[number, number, number]>>();
    const dirs: Array<[number, number, number]> = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];

    for (let wy = yStart; wy <= yEnd; wy++) {
      for (let wz = viewMinZ; wz <= viewMaxZ; wz++) {
        for (let wx = viewMinX; wx <= viewMaxX; wx++) {
          const bId = getSimBlock(sim, wx, wy, wz);
          if (bId === 'air') continue;

          if (bId === 'water') {
            const above = getSimBlock(sim, wx, wy + 1, wz);
            if (above === 'water' && wy < yEnd && wx > viewMinX && wx < viewMaxX && wz > viewMinZ && wz < viewMaxZ) {
              continue;
            }
          } else if (isOpaqueRockForCaveExposure(bId)) {
            let exposed = false;
            if (wy === sim.minY + 2 && bId === 'bedrock') exposed = true;
            for (const [dx, dy, dz] of dirs) {
              if (exposed) break;
              const nId = getSimBlock(sim, wx + dx, wy + dy, wz + dz);
              if (!isOpaqueRockForCaveExposure(nId)) {
                exposed = true;
              }
            }
            if (!exposed) continue;
          }

          let list = buckets.get(bId);
          if (!list) {
            list = [];
            buckets.set(bId, list);
          }
          list.push([wx - centerX + 0.5, wy, wz - centerZ + 0.5]);
        }
      }
    }

    const baseGeo = new THREE.BoxGeometry(1, 1, 1);
    disposables.push(baseGeo);
    const dummy = new THREE.Object3D();

    for (const [bId, coords] of buckets.entries()) {
      if (coords.length === 0) continue;
      const vis = SIM_BLOCK_VISUALS[bId];
      let mat: THREE.MeshStandardMaterial;

      if (vis.textureId && textures[vis.textureId]) {
        const texCanvas = pixelsToCanvas(textures[vis.textureId]);
        const threeTex = new THREE.CanvasTexture(texCanvas);
        threeTex.colorSpace = THREE.SRGBColorSpace;
        threeTex.magFilter = THREE.NearestFilter;
        threeTex.minFilter = THREE.NearestFilter;
        threeTex.generateMipmaps = false;
        disposables.push(threeTex);

        mat = new THREE.MeshStandardMaterial({
          map: threeTex,
          roughness: 0.85,
          metalness: vis.category === 'trap' || vis.category === 'bunker' ? 0.35 : 0.08,
          emissive: vis.emissive ? new THREE.Color(vis.emissive) : new THREE.Color(0x000000),
          emissiveIntensity: vis.emissive ? (highlightFeatures ? 0.55 : 0.25) : 0,
          transparent: bId === 'hanging_cables' || bId === 'glow_plant' || bId === 'pale_lichen_cluster',
          alphaTest: 0.2,
        });
      } else {
        mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(vis.color),
          roughness: bId === 'water' ? 0.2 : 0.9,
          metalness: 0.05,
          transparent: bId === 'water',
          opacity: bId === 'water' ? 0.72 : 1,
        });
      }
      disposables.push(mat);

      const im = new THREE.InstancedMesh(baseGeo, mat, coords.length);
      const sx = vis.widthScale ?? 1;
      const sy = vis.heightScale ?? 1;
      const yOff = vis.yOffset ?? 0;

      for (let i = 0; i < coords.length; i++) {
        const [x, y, z] = coords[i];
        dummy.position.set(x, y + yOff + sy / 2, z);
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      scene.add(im);
    }

    // Glowing Spawn Point Marker (Player figure + cyan beacon column + ring)
    const sx = sim.spawn.x - centerX + 0.5;
    const sy = sim.spawn.y;
    const sz = sim.spawn.z - centerZ + 0.5;

    const spawnRingGeo = new THREE.RingGeometry(0.45, 0.72, 24);
    const spawnRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const spawnRing = new THREE.Mesh(spawnRingGeo, spawnRingMat);
    spawnRing.rotation.x = -Math.PI / 2;
    spawnRing.position.set(sx, sy + 0.06, sz);
    scene.add(spawnRing);

    const beamHeight = Math.max(14, Math.min(318, yEnd + 10) - sy);
    const spawnBeamGeo = new THREE.CylinderGeometry(0.16, 0.16, beamHeight, 12);
    const spawnBeamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const spawnBeam = new THREE.Mesh(spawnBeamGeo, spawnBeamMat);
    spawnBeam.position.set(sx, sy + beamHeight / 2, sz);
    scene.add(spawnBeam);

    const playerBodyGeo = new THREE.BoxGeometry(0.55, 1.3, 0.35);
    const playerHeadGeo = new THREE.BoxGeometry(0.48, 0.48, 0.48);
    const playerMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    const playerBody = new THREE.Mesh(playerBodyGeo, playerMat);
    playerBody.position.set(sx, sy + 0.65, sz);
    const playerHead = new THREE.Mesh(playerHeadGeo, playerMat);
    playerHead.position.set(sx, sy + 1.56, sz);
    scene.add(playerBody, playerHead);

    // Layer 2 Bedrock Transition Platform Beacon at bottom (Y=-61)
    const bx = sim.bedrockPlatform.x - centerX + 0.5;
    const by = sim.bedrockPlatform.y + 1;
    const bz = sim.bedrockPlatform.z - centerZ + 0.5;
    const gateRingGeo = new THREE.RingGeometry(1.1, 1.45, 28);
    const gateRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const gateRing = new THREE.Mesh(gateRingGeo, gateRingMat);
    gateRing.rotation.x = -Math.PI / 2;
    gateRing.position.set(bx, by + 0.08, bz);
    scene.add(gateRing);

    const gateBeamGeo = new THREE.CylinderGeometry(0.22, 0.22, 24, 12);
    const gateBeamMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const gateBeam = new THREE.Mesh(gateBeamGeo, gateBeamMat);
    gateBeam.position.set(bx, by + 12, bz);
    scene.add(gateBeam);

    disposables.push(
      spawnRingGeo,
      spawnRingMat,
      spawnBeamGeo,
      spawnBeamMat,
      playerBodyGeo,
      playerHeadGeo,
      playerMat,
      gateRingGeo,
      gateRingMat,
      gateBeamGeo,
      gateBeamMat
    );

    // Initial Camera Framing based on cameraFocusTarget
    if (cameraFocusTarget === 'bedrock') {
      controls.target.set(bx, by + 1.5, bz);
      camera.position.set(bx + 15, by + 13, bz + 16);
    } else if (cameraFocusTarget === 'overview') {
      controls.target.set(0, 125, 0);
      camera.position.set(82, 165, 86);
    } else {
      controls.target.set(sx, sy + 1, sz);
      camera.position.set(sx + 16, Math.min(314, sy + 13), sz + 18);
    }
    controls.update();

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      spawnRing.scale.setScalar(1 + Math.sin(t * 3.2) * 0.14);
      gateRing.scale.setScalar(1 + Math.sin(t * 2.4 + 1.2) * 0.1);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!mount) return;
      const w2 = Math.max(mount.clientWidth, 300);
      const h2 = Math.max(mount.clientHeight, 360);
      camera.aspect = w2 / h2;
      camera.updateProjectionMatrix();
      renderer.setSize(w2, h2);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(rafId);
      controls.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      threeCameraControlsRef.current = null;
    };
  }, [previewMode, sim, cutawayMinY, cutawayMaxY, highlightFeatures, textures, cameraFocusTarget, cameraFocusTick]);

  const jumpToSpawn = () => {
    setSliceY(sim.spawn.y);
    setSliceZ(sim.spawn.z);
    setCutawayMinY(Math.max(sim.minY, sim.spawn.y - 48));
    setCutawayMaxY(Math.min(sim.maxY, sim.spawn.y + 24));
    setCameraFocusTarget('spawn');
    setCameraFocusTick((n) => n + 1);
  };

  const jumpToBedrockPlatform = () => {
    setSliceY(sim.bedrockPlatform.y + 1);
    setSliceZ(sim.bedrockPlatform.z);
    setCutawayMinY(sim.minY);
    setCutawayMaxY(-10);
    setCameraFocusTarget('bedrock');
    setCameraFocusTick((n) => n + 1);
  };

  const jumpToOverview = () => {
    setCutawayMinY(sim.minY);
    setCutawayMaxY(314);
    setCameraFocusTarget('overview');
    setCameraFocusTick((n) => n + 1);
  };

  const handleCrossSectionPointer = (
    e: React.MouseEvent<HTMLCanvasElement>,
    selectSlice: boolean
  ) => {
    const canvas = crossSectionCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const ix = Math.max(0, Math.min(sim.sizeX - 1, Math.floor(normX * sim.sizeX)));
    const wy = Math.max(sim.minY, Math.min(sim.maxY, sim.maxY - Math.floor(normY * sim.height)));
    const wx = sim.minX + ix;
    const bId = getSimBlock(sim, wx, wy, sliceZ);
    const biomeId = getSimBiome(sim, wx, sliceZ);
    setHoverInfo({ x: wx, y: wy, z: sliceZ, blockId: bId, biomeId });
    if (selectSlice) {
      setSliceY(wy);
    }
  };

  const handleTopDownPointer = (
    e: React.MouseEvent<HTMLCanvasElement>,
    selectSlice: boolean
  ) => {
    const canvas = topDownCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normZ = (e.clientY - rect.top) / rect.height;
    const ix = Math.max(0, Math.min(sim.sizeX - 1, Math.floor(normX * sim.sizeX)));
    const iz = Math.max(0, Math.min(sim.sizeZ - 1, Math.floor(normZ * sim.sizeZ)));
    const wx = sim.minX + ix;
    const wz = sim.minZ + iz;
    const bId = getSimBlock(sim, wx, sliceY, wz);
    const biomeId = getSimBiome(sim, wx, wz);
    setHoverInfo({ x: wx, y: sliceY, z: wz, blockId: bId, biomeId });
    if (selectSlice) {
      setSliceZ(wz);
    }
  };

  const totalColumns = REGION_SIZE_X * REGION_SIZE_Z;

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* Control Strip */}
      <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-3.5 sm:p-4 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm sm:text-base font-semibold text-[#e6edf3]">
              Попередній перегляд генерації Шару 1
            </h1>
              <p className="text-xs text-[#8b949e] mt-0.5">
              Інтерактивна симуляція печер (52×52×384, висота Y=-64..+319), біомів, руїн бункера, верхнього спавна та бедрокової платформи на Шар 2.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#0e1113] border border-[#20272f] flex-1 sm:flex-initial">
              <button
                type="button"
                onClick={() => setPreviewMode('2d')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  previewMode === '2d'
                    ? 'bg-[#222931] text-white'
                    : 'text-[#8b949e] hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-[#d97706]" />
                <span>2D Карта + Розріз</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('3d')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  previewMode === '3d'
                    ? 'bg-[#222931] text-white'
                    : 'text-[#8b949e] hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5 text-[#d97706]" />
                <span>3D Печера</span>
              </button>
            </div>
          </div>
        </div>

        {/* Seed + Quick Jumps + Toggles */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e252c]">
          <div className="flex items-center gap-1.5 bg-[#0e1113] border border-[#242c34] rounded-md px-2.5 py-1.5">
            <span className="text-[11px] text-[#8b949e]">Сід:</span>
            <input
              type="number"
              value={seed}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) setSeed(Math.trunc(v));
              }}
              aria-label="Сід генерації"
              className="w-24 bg-transparent text-xs font-mono text-[#e6edf3] focus:outline-none tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={() => setSeed(Math.floor(100000 + Math.random() * 8999999))}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] hover:bg-[#222a32] px-3 py-1.5 text-xs font-medium text-[#e6edf3] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#d97706]" />
            <span>Новий світ</span>
          </button>

          <button
            type="button"
            onClick={jumpToSpawn}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#164e63] bg-[#083344]/60 hover:bg-[#0e4459] px-3 py-1.5 text-xs font-medium text-[#67e8f9] transition-colors cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Точка спавна ({sim.spawn.x}, {sim.spawn.y}, {sim.spawn.z})</span>
          </button>

          <button
            type="button"
            onClick={jumpToBedrockPlatform}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#881337] bg-[#4c0519]/50 hover:bg-[#6b0c27] px-3 py-1.5 text-xs font-medium text-[#fda4af] transition-colors cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Платформа Шару 2 ({sim.bedrockPlatform.x}, {sim.bedrockPlatform.y}, {sim.bedrockPlatform.z})</span>
          </button>

          {previewMode === '3d' && (
            <button
              type="button"
              onClick={jumpToOverview}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] hover:bg-[#222a32] px-3 py-1.5 text-xs font-medium text-[#c9d1d9] transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#d97706]" />
              <span>Увесь стовп</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setHighlightFeatures((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:ml-auto ${
              highlightFeatures
                ? 'border-[#d97706] bg-[#d97706]/15 text-[#fde68a]'
                : 'border-[#2c353f] bg-[#191f25] text-[#8b949e]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Підсвітка пасток і луту</span>
          </button>
        </div>
      </div>

      {/* Main Preview + Legend Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4 sm:gap-5 items-start">
        {previewMode === '2d' ? (
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
            {/* Vertical Cross-Section X x Y */}
            <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs sm:text-sm font-semibold text-[#e6edf3]">
                    Вертикальний розріз (X × Y)
                  </h2>
                  <p className="text-[11px] text-[#8b949e]">
                    Глибина Y=-64..+319 (384 бл.) на лінії Z={sliceZ}. Клік по розрізу змінює рівень Y карти.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#d97706] tabular-nums">
                  Z={sliceZ}
                </span>
              </div>

              <div className="relative rounded-md border border-[#20272f] bg-[#080b0e] overflow-auto flex justify-center p-2">
                <canvas
                  ref={crossSectionCanvasRef}
                  onMouseMove={(e) => handleCrossSectionPointer(e, false)}
                  onClick={(e) => handleCrossSectionPointer(e, true)}
                  onMouseLeave={() => setHoverInfo(null)}
                  className="w-full max-w-[364px] h-auto pixelated cursor-crosshair"
                  style={{ aspectRatio: `${REGION_SIZE_X * 7} / ${sim.height}` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8b949e]">
                <span>Верх: Y=319 (Спавн ~{sim.spawn.y})</span>
                <span>Вода: Y≤-46 + озерця</span>
                <span>Низ: Y=-61 (Шар 2)</span>
              </div>
            </div>

            {/* Horizontal Map X x Z at sliceY */}
            <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs sm:text-sm font-semibold text-[#e6edf3]">
                    Горизонтальний зріз (X × Z)
                  </h2>
                  <p className="text-[11px] text-[#8b949e]">
                    Висота Y={sliceY}. Клік по карті переносить лінію Z вертикального розрізу.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#d97706] tabular-nums">
                  Y={sliceY}
                </span>
              </div>

              <div className="flex items-center gap-3 px-1">
                <span className="text-[11px] text-[#8b949e] shrink-0">Рівень Y:</span>
                <input
                  type="range"
                  min={sim.minY + 1}
                  max={sim.maxY - 2}
                  value={sliceY}
                  onChange={(e) => setSliceY(Number(e.target.value))}
                  className="flex-1 accent-[#d97706] cursor-pointer"
                />
                <span className="text-xs font-mono text-[#e6edf3] w-10 text-right tabular-nums">
                  {sliceY}
                </span>
              </div>

              <div className="relative rounded-md border border-[#20272f] bg-[#080b0e] overflow-auto flex justify-center p-2">
                <canvas
                  ref={topDownCanvasRef}
                  onMouseMove={(e) => handleTopDownPointer(e, false)}
                  onClick={(e) => handleTopDownPointer(e, true)}
                  onMouseLeave={() => setHoverInfo(null)}
                  className="w-full max-w-[364px] h-auto pixelated cursor-crosshair"
                  style={{ aspectRatio: '1 / 1' }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-md border border-[#1f262e] bg-[#0e1113] px-3 py-2 text-[11px]">
                {hoverInfo ? (
                  <>
                    <span className="font-mono text-[#e6edf3] tabular-nums">
                      ({hoverInfo.x}, {hoverInfo.y}, {hoverInfo.z})
                    </span>
                    <span className="text-[#fde68a] font-medium truncate">
                      {SIM_BLOCK_VISUALS[hoverInfo.blockId].nameUk}
                    </span>
                    <span className="text-[#8b949e] truncate">
                      {LAYER_ONE_BIOMES[hoverInfo.biomeId].nameUk}
                    </span>
                  </>
                ) : (
                  <span className="text-[#8b949e]">
                    Наведи курсор на карту або розріз, щоб побачити блок і біом.
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* 3D Interactive Cave Cutaway */
          <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-3.5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xs sm:text-sm font-semibold text-[#e6edf3]">
                  3D Діорама печер Шару 1 (Y={cutawayMinY}..{cutawayMaxY})
                </h2>
                <p className="text-[11px] text-[#8b949e]">
                  Тягни мишкою або пальцем для обертання. Блакитний маяк — спавн угорі, малиновий — платформа Шару 2 на дні.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <div className="flex items-center gap-2 flex-1 sm:w-44">
                  <span className="text-[11px] text-[#8b949e] whitespace-nowrap">Низ Y≥</span>
                  <input
                    type="range"
                    min={sim.minY}
                    max={sim.maxY - 12}
                    value={cutawayMinY}
                    onChange={(e) => setCutawayMinY(Number(e.target.value))}
                    className="flex-1 accent-[#d97706] cursor-pointer"
                  />
                  <span className="text-xs font-mono text-[#c9d1d9] w-9 text-right tabular-nums">
                    {cutawayMinY}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-1 sm:w-44">
                  <span className="text-[11px] text-[#8b949e] whitespace-nowrap">Верх Y≤</span>
                  <input
                    type="range"
                    min={sim.minY + 12}
                    max={sim.maxY}
                    value={cutawayMaxY}
                    onChange={(e) => setCutawayMaxY(Number(e.target.value))}
                    className="flex-1 accent-[#d97706] cursor-pointer"
                  />
                  <span className="text-xs font-mono text-[#fde68a] w-9 text-right tabular-nums">
                    {cutawayMaxY}
                  </span>
                </div>
              </div>
            </div>

            <div className="relative w-full h-[380px] sm:h-[520px] rounded-md border border-[#20272f] bg-[#0b0f13] overflow-hidden">
              <div ref={threeMountRef} className="w-full h-full" />
              {webglError && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center bg-[#0b0f13]/95">
                  <p className="text-xs text-[#fca5a5] max-w-sm">{webglError}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right Sidebar: Key Markers, Biomes & Legend */}
        <aside className="flex flex-col gap-4">
          {/* Spawn & Layer 2 Portal Coordinates */}
          <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8b949e]">
              Ключові точки сіда #{seed}
            </h3>

            <div className="rounded-md border border-[#164e63] bg-[#083344]/35 p-3 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#67e8f9]">Точка спавна (майже у верху)</span>
                <span className="text-[11px] font-mono text-[#a5f3fc] tabular-nums">
                  {sim.spawn.x}, {sim.spawn.y}, {sim.spawn.z}
                </span>
              </div>
              <div className="text-[11px] text-[#bae6fd]/80">
                Біом: {LAYER_ONE_BIOMES[sim.spawn.biomeId].nameUk}
                {sim.spawn.usedFallback ? ' · Верхня посадкова камера' : ' · Верхній ярус під стелею'}
              </div>
            </div>

            <div className="rounded-md border border-[#881337] bg-[#4c0519]/35 p-3 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#fda4af]">Бедрокова платформа (Шар 2)</span>
                <span className="text-[11px] font-mono text-[#fecdd3] tabular-nums">
                  {sim.bedrockPlatform.x}, {sim.bedrockPlatform.y}, {sim.bedrockPlatform.z}
                </span>
              </div>
              <div className="text-[11px] text-[#fecdd3]/80">
                Саме дно шару (Y=-61) зі спіральним спуском до Y=-24 та 4 пілонами переходу.
              </div>
            </div>
          </div>

          {/* Generated Objects & Biomes Stats */}
          <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8b949e]">
              Згенеровано в області 52×52
            </h3>

            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="flex items-center justify-between rounded bg-[#0e1113] border border-[#1f262e] px-2.5 py-1.5">
                <span className="text-[#aeb7c0]">Ящики (лут)</span>
                <span className="font-mono text-[#fde047]">{sim.stats.scavengeCrates}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#0e1113] border border-[#1f262e] px-2.5 py-1.5">
                <span className="text-[#aeb7c0]">Гео-дерева</span>
                <span className="font-mono text-[#4ade80]">{sim.stats.geotrees}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#0e1113] border border-[#1f262e] px-2.5 py-1.5">
                <span className="text-[#aeb7c0]">Капкани</span>
                <span className="font-mono text-[#fb7185]">{sim.stats.bearTraps}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#0e1113] border border-[#1f262e] px-2.5 py-1.5">
                <span className="text-[#aeb7c0]">Джам пади</span>
                <span className="font-mono text-[#22d3ee]">{sim.stats.jumpPads}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#0e1113] border border-[#1f262e] px-2.5 py-1.5">
                <span className="text-[#aeb7c0]">Решітки-пастки</span>
                <span className="font-mono text-[#fb923c]">{sim.stats.rustGrateTraps}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#0e1113] border border-[#1f262e] px-2.5 py-1.5">
                <span className="text-[#aeb7c0]">Сталагміти</span>
                <span className="font-mono text-[#fca5a5]">{sim.stats.stalagmites}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#0e1113] border border-[#1f262e] px-2.5 py-1.5">
                <span className="text-[#aeb7c0]">Кристали</span>
                <span className="font-mono text-[#38bdf8]">{sim.stats.crystals}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#0e1113] border border-[#1f262e] px-2.5 py-1.5">
                <span className="text-[#aeb7c0]">Руїни / Озерця</span>
                <span className="font-mono text-[#e6edf3]">
                  {sim.stats.bunkerRuins} / {sim.stats.waterPools}
                </span>
              </div>
            </div>

            <div className="border-t border-[#1e252c] pt-3 flex flex-col gap-2">
              <div className="text-[11px] font-medium text-[#8b949e]">Частка біомів:</div>
              {BIOME_ORDER.map((bId) => {
                const meta = LAYER_ONE_BIOMES[bId];
                const pct = Math.round((sim.stats.biomeCounts[bId] / totalColumns) * 100);
                return (
                  <div key={bId} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#d0d7de]">{meta.nameUk}</span>
                      <span className="font-mono text-[#8b949e] tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-sm bg-[#0e1113] overflow-hidden">
                      <div
                        className="h-full"
                        style={{ width: `${pct}%`, backgroundColor: meta.accentHex }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Color Legend */}
          <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8b949e]">
              <ShieldAlert className="w-3.5 h-3.5 text-[#d97706]" />
              <span>Позначення на схемі</span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-[#c9d1d9]">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-[#22d3ee] shrink-0" />
                <span className="truncate">Точка спавна</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-[#f43f5e] shrink-0" />
                <span className="truncate">Платформа Шару 2</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#eab308] shrink-0" />
                <span className="truncate">Ящик припасів</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#22c55e] shrink-0" />
                <span className="truncate">Гео-дерево</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#f43f5e] shrink-0" />
                <span className="truncate">Капкан</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#06b6d4] shrink-0" />
                <span className="truncate">Джам пад</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#ea580c] shrink-0" />
                <span className="truncate">Решітка-пастка</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#38bdf8] shrink-0" />
                <span className="truncate">Кристал / Вода</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
