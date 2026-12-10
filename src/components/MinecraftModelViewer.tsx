import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Grid3X3, RotateCw, Box, Compass } from 'lucide-react';
import { FaceDirection, LayerBlockDef, MinecraftBlockModelJson } from '../mod/models';
import { TextureAsset, pixelsToCanvas } from '../mod/textures';

interface MinecraftModelViewerProps {
  block: LayerBlockDef;
  variantId: string;
  onVariantChange: (variantId: string) => void;
  textures: Record<string, TextureAsset>;
}

type CameraPreset = 'iso' | 'front' | 'top';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [1.65, 1.35, 1.85], target: [0, 0.45, 0] },
  front: { pos: [0, 0.65, 2.25], target: [0, 0.45, 0] },
  top: { pos: [0.01, 2.35, 0.45], target: [0, 0.4, 0] },
};

function getCameraForPreset(preset: CameraPreset, heightScale: number): { pos: [number, number, number]; target: [number, number, number] } {
  const base = CAMERA_PRESETS[preset];
  if (heightScale <= 1.35) return base;
  const factor = heightScale / 1.05;
  return {
    pos: [base.pos[0] * factor * 0.88, base.pos[1] * factor * 0.92, base.pos[2] * factor * 0.88],
    target: [0, heightScale * 0.48, 0],
  };
}

const FACE_ORDER: FaceDirection[] = ['east', 'west', 'up', 'down', 'south', 'north'];

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function resolveTextureKey(
  rawRef: string,
  modelTextures: Record<string, string>
): string | null {
  let ref = rawRef.trim();
  for (let depth = 0; depth < 4; depth++) {
    if (ref.startsWith('#')) {
      const next = modelTextures[ref.slice(1)];
      if (!next) return null;
      ref = next;
    } else {
      break;
    }
  }
  // e.g. "mine_cu:block/thorny_bush_leaves" -> "thorny_bush_leaves"
  const parts = ref.split('/');
  return parts[parts.length - 1] || null;
}

function buildModelGroup(
  model: MinecraftBlockModelJson,
  textures: Record<string, TextureAsset>,
  renderLayer: 'solid' | 'cutout' | 'translucent',
  wireframe: boolean
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const textureCache = new Map<string, THREE.CanvasTexture>();
  const materialCache = new Map<string, THREE.MeshStandardMaterial>();

  const hiddenMaterial = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(hiddenMaterial);

  const isCutout = renderLayer === 'cutout';
  const isTranslucent = renderLayer === 'translucent';

  const getMaterial = (textureKey: string | null): THREE.Material => {
    if (!textureKey || !textures[textureKey]) {
      return hiddenMaterial;
    }
    const cacheKey = `${textureKey}:${renderLayer}:${wireframe ? 'wf' : 'solid'}`;
    const existing = materialCache.get(cacheKey);
    if (existing) return existing;

    let threeTex = textureCache.get(textureKey);
    if (!threeTex) {
      const canvas = pixelsToCanvas(textures[textureKey]);
      threeTex = new THREE.CanvasTexture(canvas);
      threeTex.colorSpace = THREE.SRGBColorSpace;
      threeTex.magFilter = THREE.NearestFilter;
      threeTex.minFilter = THREE.NearestFilter;
      threeTex.generateMipmaps = false;
      threeTex.needsUpdate = true;
      textureCache.set(textureKey, threeTex);
      disposables.push(threeTex);
    }

    const isCrateOrMetal =
      textureKey.includes('grate') ||
      textureKey.includes('crate') ||
      textureKey.includes('console') ||
      textureKey.includes('vent') ||
      textureKey.includes('hazard');
    const isLampGlow = textureKey.includes('lamp_glow');
    const isBlossomGlow = textureKey.includes('glow_plant_blossom');

    const mat = new THREE.MeshStandardMaterial({
      map: threeTex,
      roughness: isTranslucent ? 0.14 : isCrateOrMetal ? 0.55 : 0.88,
      metalness: isTranslucent ? 0.1 : textureKey.includes('grate') || textureKey.includes('vent') ? 0.55 : 0.06,
      alphaTest: isCutout ? 0.35 : 0,
      transparent: isTranslucent,
      side: isCutout || isTranslucent ? THREE.DoubleSide : THREE.FrontSide,
      emissive: isBlossomGlow
        ? new THREE.Color('#e8f4a6')
        : isLampGlow
          ? new THREE.Color('#cbe8e4')
          : new THREE.Color('#000000'),
      emissiveIntensity: isBlossomGlow ? 0.7 : isLampGlow ? 0.65 : 0,
      wireframe,
    });
    materialCache.set(cacheKey, mat);
    disposables.push(mat);
    return mat;
  };

  for (const el of model.elements) {
    const [x1, y1, z1] = el.from;
    const [x2, y2, z2] = el.to;
    const w = Math.max(0.002, (x2 - x1) / 16);
    const h = Math.max(0.002, (y2 - y1) / 16);
    const d = Math.max(0.002, (z2 - z1) / 16);

    const cx = (x1 + x2) / 32 - 0.5;
    const cy = (y1 + y2) / 32;
    const cz = (z1 + z2) / 32 - 0.5;

    const geom = new THREE.BoxGeometry(w, h, d);
    const uvAttr = geom.attributes.uv as THREE.BufferAttribute;
    const materials: THREE.Material[] = [];

    for (let faceIdx = 0; faceIdx < FACE_ORDER.length; faceIdx++) {
      const dir = FACE_ORDER[faceIdx];
      const faceDef = el.faces[dir];
      if (!faceDef) {
        materials.push(hiddenMaterial);
        continue;
      }

      const resolvedKey = resolveTextureKey(faceDef.texture, model.textures);
      materials.push(getMaterial(resolvedKey));

      const uv = faceDef.uv ?? [0, 0, 16, 16];
      const u1 = uv[0] / 16;
      const v1 = 1 - uv[1] / 16;
      const u2 = uv[2] / 16;
      const v2 = 1 - uv[3] / 16;

      const base = faceIdx * 4;
      uvAttr.setXY(base + 0, u1, v1);
      uvAttr.setXY(base + 1, u2, v1);
      uvAttr.setXY(base + 2, u1, v2);
      uvAttr.setXY(base + 3, u2, v2);
    }
    uvAttr.needsUpdate = true;

    const mesh = new THREE.Mesh(geom, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    disposables.push(geom);

    if (el.rotation) {
      const ox = el.rotation.origin[0] / 16 - 0.5;
      const oy = el.rotation.origin[1] / 16;
      const oz = el.rotation.origin[2] / 16 - 0.5;
      const pivot = new THREE.Group();
      pivot.position.set(ox, oy, oz);
      const rad = THREE.MathUtils.degToRad(el.rotation.angle);
      if (el.rotation.axis === 'x') pivot.rotation.x = rad;
      if (el.rotation.axis === 'y') pivot.rotation.y = rad;
      if (el.rotation.axis === 'z') pivot.rotation.z = rad;
      mesh.position.set(cx - ox, cy - oy, cz - oz);
      pivot.add(mesh);
      group.add(pivot);
    } else {
      mesh.position.set(cx, cy, cz);
      group.add(mesh);
    }
  }

  return { group, disposables };
}

export const MinecraftModelViewer: React.FC<MinecraftModelViewerProps> = ({
  block,
  variantId,
  onVariantChange,
  textures,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    modelHolder: THREE.Group;
    gridHelper: THREE.GridHelper;
    disposables: Array<{ dispose: () => void }>;
    requestRender: () => void;
    cameraTargetGoal: THREE.Vector3 | null;
    cameraPosGoal: THREE.Vector3 | null;
    autoRotate: boolean;
  } | null>(null);

  const currentVariant =
    block.variants.find((v) => v.id === variantId) ?? block.variants[0];

  // Initialize Three.js once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101417');
    scene.fog = new THREE.FogExp2('#101417', 0.08);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(...CAMERA_PRESETS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.iso.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.05;
    controls.maxDistance = 9.0;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();

    // 3-point lighting rig
    const hemi = new THREE.HemisphereLight('#9db4c8', '#1f2621', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffecd2', 2.0);
    keyLight.position.set(2.8, 5.2, 2.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.4;
    keyLight.shadow.camera.right = 2.4;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -1.6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#5da79c', 0.8);
    rimLight.position.set(-2.5, 1.8, -2.5);
    scene.add(rimLight);

    // Pedestal ground & 16x16 voxel grid
    const pedestalGeo = new THREE.BoxGeometry(1.06, 0.06, 1.06);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#181e23',
      roughness: 0.9,
      metalness: 0.1,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.032;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const gridHelper = new THREE.GridHelper(2.0, 16, '#384652', '#202830');
    gridHelper.position.y = -0.001;
    scene.add(gridHelper);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(clock.getDelta(), 0.05);
        const state = sceneRefs.current;
        let keepMoving = false;

        if (state?.cameraPosGoal && state.cameraTargetGoal) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, state.cameraPosGoal.x, 8, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, state.cameraPosGoal.y, 8, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, state.cameraPosGoal.z, 8, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, state.cameraTargetGoal.x, 8, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, state.cameraTargetGoal.y, 8, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, state.cameraTargetGoal.z, 8, dt);
          const dist =
            camera.position.distanceTo(state.cameraPosGoal) +
            controls.target.distanceTo(state.cameraTargetGoal);
          if (dist < 0.01) {
            camera.position.copy(state.cameraPosGoal);
            controls.target.copy(state.cameraTargetGoal);
            state.cameraPosGoal = null;
            state.cameraTargetGoal = null;
          } else {
            keepMoving = true;
          }
        }

        if (state?.autoRotate && !isSoftwareGl) {
          modelHolder.rotation.y += dt * 0.55;
          keepMoving = true;
        }

        const dampingChanged = controls.update();
        if (dampingChanged && controls.enableDamping) {
          keepMoving = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || keepMoving) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const onControlStart = () => {
      if (sceneRefs.current) {
        sceneRefs.current.cameraPosGoal = null;
        sceneRefs.current.cameraTargetGoal = null;
      }
    };
    const onControlChange = () => requestRender();
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneRefs.current = {
      scene,
      camera,
      controls,
      modelHolder,
      gridHelper,
      disposables: [],
      requestRender,
      cameraPosGoal: null,
      cameraTargetGoal: null,
      autoRotate: false,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (sceneRefs.current) {
        sceneRefs.current.disposables.forEach((d) => d.dispose());
      }
      pedestalGeo.dispose();
      pedestalMat.dispose();
      gridHelper.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Rebuild Minecraft block model geometry whenever block, variant, textures, or wireframe change
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    while (refs.modelHolder.children.length > 0) {
      refs.modelHolder.remove(refs.modelHolder.children[0]);
    }
    refs.disposables.forEach((d) => d.dispose());
    refs.disposables = [];

    const lower = buildModelGroup(
      currentVariant.json,
      textures,
      block.renderLayer,
      wireframe
    );
    refs.modelHolder.add(lower.group);
    const allDisposables = [...lower.disposables];

    let totalHeight = 1.0;
    if (currentVariant.upperJson) {
      const upper = buildModelGroup(
        currentVariant.upperJson,
        textures,
        block.renderLayer,
        wireframe
      );
      upper.group.position.y = 1.0;
      refs.modelHolder.add(upper.group);
      allDisposables.push(...upper.disposables);
      totalHeight = 2.5;
    }

    const framed = getCameraForPreset('iso', totalHeight);
    refs.cameraPosGoal = new THREE.Vector3(...framed.pos);
    refs.cameraTargetGoal = new THREE.Vector3(...framed.target);

    refs.disposables = allDisposables;
    refs.requestRender();
  }, [block, currentVariant, textures, wireframe]);

  // Sync grid & autoRotate toggles
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.gridHelper.visible = showGrid;
    refs.autoRotate = autoRotate;
    refs.requestRender();
  }, [showGrid, autoRotate]);

  const applyPreset = (preset: CameraPreset) => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const heightScale = currentVariant.upperJson ? 2.5 : 1.0;
    const framed = getCameraForPreset(preset, heightScale);
    refs.cameraPosGoal = new THREE.Vector3(...framed.pos);
    refs.cameraTargetGoal = new THREE.Vector3(...framed.target);
    refs.requestRender();
  };

  const totalElementCount =
    currentVariant.json.elements.length +
    (currentVariant.upperJson ? currentVariant.upperJson.elements.length : 0);

  return (
    <div className="relative w-full h-full min-h-[340px] sm:min-h-[460px] bg-[#101417] overflow-hidden rounded-lg border border-[#242c34]">
      {/* Dedicated Three.js mount container */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Top-left subtle model spec header */}
      <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 z-10 flex flex-col gap-0.5 max-w-[calc(100%-24px)]">
        <div className="text-xs sm:text-sm font-semibold text-[#e6edf3] tracking-tight truncate">
          {block.nameUk}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#8b949e] font-mono tabular-nums">
          <span>mine_cu:{block.id}</span>
          <span aria-hidden="true">·</span>
          <span>{totalElementCount} елементів</span>
          {block.lightLevel > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#5da79c]">Світло {block.lightLevel}</span>
            </>
          )}
        </div>
      </div>

      {/* WebGL Context Lost fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#101417] text-center p-6">
          <p className="text-sm font-medium text-[#e6edf3]">
            Контекст WebGL тимчасово втрачено
          </p>
          <p className="mt-1 text-xs text-[#8b949e]">
            Оновіть сторінку, якщо 3D-перегляд не відновиться автоматично.
          </p>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (no backdrop-filter over WebGL) */}
      <div className="absolute bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center w-[calc(100%-16px)] sm:w-auto max-w-[96%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#161b20] px-2.5 py-1 text-xs font-medium text-[#c9d1d9] hover:bg-[#1f262e] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Показати панель' : 'Сховати панель'}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-lg border border-[#2c353f] bg-[#151a1f]/95 px-2 sm:px-3 py-1.5 sm:py-2 shadow-lg">
            {/* Variant selector when block has multiple states (e.g. berries true/false) */}
            {block.variants.length > 1 && (
              <div className="flex items-center gap-1 sm:pr-2 sm:border-r sm:border-[#2a323b]">
                {block.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onVariantChange(v.id)}
                    className={`px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      currentVariant.id === v.id
                        ? 'bg-[#d97706] text-[#0e1113]'
                        : 'text-[#9aa5b1] hover:text-white hover:bg-[#222a32]'
                    }`}
                  >
                    {v.id === 'fruited' ? 'Із плодами' : 'Без плодів'}
                  </button>
                ))}
              </div>
            )}

            {/* Camera presets */}
            <div className="flex items-center gap-1 sm:pr-2 sm:border-r sm:border-[#2a323b]">
              <Compass className="w-3.5 h-3.5 text-[#7d8792] mr-1 shrink-0" />
              <button
                type="button"
                onClick={() => applyPreset('iso')}
                className="px-2 py-1 text-xs text-[#c9d1d9] hover:text-white hover:bg-[#222a32] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ізометрія
              </button>
              <button
                type="button"
                onClick={() => applyPreset('front')}
                className="px-2 py-1 text-xs text-[#c9d1d9] hover:text-white hover:bg-[#222a32] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Спереду
              </button>
              <button
                type="button"
                onClick={() => applyPreset('top')}
                className="px-2 py-1 text-xs text-[#c9d1d9] hover:text-white hover:bg-[#222a32] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Зверху
              </button>
            </div>

            {/* Toggles */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showGrid
                    ? 'bg-[#26303a] text-[#e6edf3]'
                    : 'text-[#8b949e] hover:text-white hover:bg-[#222a32]'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                <span>Сітка</span>
              </button>
              <button
                type="button"
                onClick={() => setWireframe((w) => !w)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  wireframe
                    ? 'bg-[#26303a] text-[#e6edf3]'
                    : 'text-[#8b949e] hover:text-white hover:bg-[#222a32]'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>Каркас</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoRotate
                    ? 'bg-[#d97706] text-[#0e1113] font-medium'
                    : 'text-[#8b949e] hover:text-white hover:bg-[#222a32]'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Обертання</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
