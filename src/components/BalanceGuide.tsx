import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ShieldAlert, Droplets, Backpack, User, Blocks, Terminal, Activity } from 'lucide-react';
import { LAYER_ONE_BLOCKS } from '../mod/models';
import { TextureAsset, pixelsToDataUrl } from '../mod/textures';
import { CHARACTER_SKINS } from '../mod/characterSkins';
import {
  MOD_COMMANDS_LIST,
  MOD_ITEMS_BALANCE,
  MOD_STATUS_EFFECTS,
  SURVIVAL_MECHANICS_BALANCE,
} from '../mod/balanceData';

interface BalanceGuideProps {
  textures: Record<string, TextureAsset>;
}

type GuideSection = 'all' | 'items' | 'characters' | 'effects' | 'mechanics' | 'blocks';

function applyMinecraftBoxUVs(
  geometry: THREE.BoxGeometry,
  u: number,
  v: number,
  w: number,
  h: number,
  d: number
) {
  const uvAttr = geometry.attributes.uv as THREE.BufferAttribute;
  // Three.js BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
  // Character faces +Z; +X = char left, -X = char right
  const rects: Array<[number, number, number, number]> = [
    [u + d + w, v + d, d, h],       // +X (char left)
    [u, v + d, d, h],               // -X (char right)
    [u + d, v, w, d],               // +Y (top)
    [u + d + w, v, w, d],           // -Y (bottom)
    [u + d, v + d, w, h],           // +Z (front)
    [u + d + w + d, v + d, w, h],   // -Z (back)
  ];

  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const [px, py, pw, ph] = rects[faceIdx];
    const u0 = px / 64;
    const u1 = (px + pw) / 64;
    const v1 = 1 - py / 64;
    const v0 = 1 - (py + ph) / 64;
    const base = faceIdx * 4;
    uvAttr.setXY(base + 0, u0, v1);
    uvAttr.setXY(base + 1, u1, v1);
    uvAttr.setXY(base + 2, u0, v0);
    uvAttr.setXY(base + 3, u1, v0);
  }
  uvAttr.needsUpdate = true;
}

function buildMinecraftSkinGroup(
  texture: THREE.Texture,
  slimArms: boolean
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const baseMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.9,
    metalness: 0.0,
    alphaTest: 0.1,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const outerMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.9,
    metalness: 0.0,
    alphaTest: 0.1,
    transparent: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(baseMat, outerMat);

  const armW = slimArms ? 3 : 4;
  const armCenterX = 4 + armW / 2;

  const addBox = (
    size: [number, number, number],
    pos: [number, number, number],
    uv: [number, number, number, number, number],
    isOuter: boolean
  ) => {
    const geom = new THREE.BoxGeometry(size[0], size[1], size[2]);
    applyMinecraftBoxUVs(geom, uv[0], uv[1], uv[2], uv[3], uv[4]);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, isOuter ? outerMat : baseMat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    group.add(mesh);
  };

  // Base layers (1 unit = 1 skin pixel; total Y: -16 .. +16)
  addBox([8, 8, 8], [0, 12, 0], [0, 0, 8, 8, 8], false);             // Head
  addBox([8, 12, 4], [0, 2, 0], [16, 16, 8, 12, 4], false);          // Body
  addBox([armW, 12, 4], [-armCenterX, 2, 0], [40, 16, armW, 12, 4], false); // Right Arm
  addBox([armW, 12, 4], [armCenterX, 2, 0], [32, 48, armW, 12, 4], false);  // Left Arm
  addBox([4, 12, 4], [-2, -10, 0], [0, 16, 4, 12, 4], false);        // Right Leg
  addBox([4, 12, 4], [2, -10, 0], [16, 48, 4, 12, 4], false);        // Left Leg

  // Outer layers (Hat +0.5 dilation, Jacket/Sleeves/Pants +0.25 dilation)
  addBox([9, 9, 9], [0, 12, 0], [32, 0, 8, 8, 8], true);                             // Hat
  addBox([8.5, 12.5, 4.5], [0, 2, 0], [16, 32, 8, 12, 4], true);                     // Jacket
  addBox([armW + 0.5, 12.5, 4.5], [-armCenterX, 2, 0], [40, 32, armW, 12, 4], true); // Right Sleeve
  addBox([armW + 0.5, 12.5, 4.5], [armCenterX, 2, 0], [48, 48, armW, 12, 4], true);  // Left Sleeve
  addBox([4.5, 12.5, 4.5], [-2, -10, 0], [0, 32, 4, 12, 4], true);                   // Right Pants
  addBox([4.5, 12.5, 4.5], [2, -10, 0], [0, 48, 4, 12, 4], true);                    // Left Pants

  return { group, disposables };
}

const Skin3DCanvas: React.FC<{ dataUrl: string; slimArms: boolean; name: string }> = ({
  dataUrl,
  slimArms,
  name,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;

    const width = 112;
    const height = 160;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 200);
    camera.position.set(0, 3, 62);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 1.85));
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
    keyLight.position.set(22, 32, 36);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xcbe8e4, 0.35);
    rimLight.position.set(-24, -10, -24);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [];
    let modelGroup: THREE.Group | null = null;
    let yaw = -0.42;
    let pitch = 0.12;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let autoPhase = 0;

    const img = new Image();
    img.onload = () => {
      if (disposed) return;
      const threeTex = new THREE.Texture(img);
      threeTex.colorSpace = THREE.SRGBColorSpace;
      threeTex.magFilter = THREE.NearestFilter;
      threeTex.minFilter = THREE.NearestFilter;
      threeTex.generateMipmaps = false;
      threeTex.needsUpdate = true;
      disposables.push(threeTex);

      const built = buildMinecraftSkinGroup(threeTex, slimArms);
      modelGroup = built.group;
      disposables.push(...built.disposables);
      scene.add(modelGroup);
    };
    img.src = dataUrl;

    const dom = renderer.domElement;
    dom.style.width = `${width}px`;
    dom.style.height = `${height}px`;
    dom.style.cursor = 'grab';
    dom.style.touchAction = 'none';

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.015;
      pitch = Math.max(-0.55, Math.min(0.55, pitch + (e.clientY - lastY) * 0.012));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    const animate = () => {
      if (disposed) return;
      if (modelGroup) {
        if (!dragging) {
          autoPhase += 0.014;
        }
        modelGroup.rotation.y = yaw + Math.sin(autoPhase) * 0.28;
        modelGroup.rotation.x = pitch;
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
    };
  }, [dataUrl, slimArms]);

  return (
    <div
      ref={containerRef}
      aria-label={`3D модель скіна ${name}`}
      title="Потягни мишкою, щоб повернути скін"
      className="w-[112px] h-[160px] flex items-center justify-center select-none"
    />
  );
};

export const BalanceGuide: React.FC<BalanceGuideProps> = ({ textures }) => {
  const [section, setSection] = useState<GuideSection>('all');

  const showItems = section === 'all' || section === 'items';
  const showChars = section === 'all' || section === 'characters';
  const showEffects = section === 'all' || section === 'effects';
  const showMechanics = section === 'all' || section === 'mechanics';
  const showBlocks = section === 'all' || section === 'blocks';

  return (
    <div className="flex flex-col gap-5">
      {/* Section filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-[#e6edf3]">
            Довідник балансу, предметів і механік
          </h1>
          <p className="text-xs text-[#8b949e] mt-0.5">
            Актуальні цифри прямо з коду мода для точного налаштування виживання.
          </p>
        </div>

        <div className="w-full sm:w-auto flex items-center gap-1 p-1 rounded-md bg-[#14181c] border border-[#242c34] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'Усе' },
              { id: 'items', label: 'Предмети' },
              { id: 'effects', label: 'Ефекти' },
              { id: 'characters', label: 'Персонажі' },
              { id: 'mechanics', label: 'Механіки' },
              { id: 'blocks', label: 'Блоки' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === item.id
                  ? 'bg-[#222931] text-white'
                  : 'text-[#8b949e] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Characters section */}
      {showChars && (
        <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
              <User className="w-4 h-4 text-[#d97706]" />
              <span>Персонажі при спавні ({CHARACTER_SKINS.length})</span>
            </div>
            <span className="text-xs font-mono text-[#8b949e]">/minecu character · крути 3D</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {CHARACTER_SKINS.map((char) => (
              <div
                key={char.id}
                className="rounded-md border border-[#20272f] bg-[#0e1114] p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5 sm:gap-4 items-center"
              >
                <div className="shrink-0 rounded border border-[#1c2229] bg-[#090b0d] px-1 py-1">
                  <Skin3DCanvas
                    dataUrl={char.dataUrl}
                    slimArms={char.slimArms}
                    name={char.name}
                  />
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#e6edf3]">{char.name}</span>
                    <span className="text-[11px] font-mono text-[#d97706]">{char.codename}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[#7d8792]">
                    ID: {char.id} · Руки: {char.slimArms ? 'Slim (3px)' : 'Wide (4px)'}
                  </div>
                  <p className="text-xs text-[#9aa5b1] leading-relaxed">{char.descriptionUk}</p>
                  <p className="text-[11px] text-[#8b949e] border-t border-[#1c2229] pt-1.5 mt-0.5">
                    {char.statsNoteUk}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Items & Backpacks Stats */}
      {showItems && (
        <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
              <Backpack className="w-4 h-4 text-[#d97706]" />
              <span>Предмети, рюкзаки та витратники ({MOD_ITEMS_BALANCE.length})</span>
            </div>
            <span className="text-xs text-[#8b949e]">Усі не-блокові предмети мода не стакаються (max: 1)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#242c34] text-[#8b949e]">
                  <th className="py-2 pr-3 font-medium">Предмет</th>
                  <th className="py-2 px-3 font-medium">Категорія</th>
                  <th className="py-2 px-3 font-medium">Стак</th>
                  <th className="py-2 px-3 font-medium">HP</th>
                  <th className="py-2 px-3 font-medium">Голод</th>
                  <th className="py-2 px-3 font-medium">Спрага</th>
                  <th className="py-2 px-3 font-medium">Кулдаун</th>
                  <th className="py-2 pl-3 font-medium">Особливості та джерело</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1d232b]">
                {MOD_ITEMS_BALANCE.map((item) => {
                  const tex = item.textureId ? textures[item.textureId] : undefined;
                  return (
                    <tr key={item.id} className="hover:bg-[#191f25]">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          {tex ? (
                            <img
                              src={pixelsToDataUrl(tex)}
                              alt={item.nameUk}
                              className="w-7 h-7 rounded-sm border border-[#2c353f] bg-[#0e1113] pixelated shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-sm border border-[#2c353f] bg-[#0e1113] flex items-center justify-center shrink-0">
                              <Droplets className="w-3.5 h-3.5 text-[#32aee0]" />
                            </div>
                          )}
                          <div>
                            <div className="font-medium text-[#e6edf3]">{item.nameUk}</div>
                            <div className="font-mono text-[11px] text-[#7d8792]">{item.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#c9d1d9] whitespace-nowrap">{item.categoryUk}</td>
                      <td className="py-2.5 px-3 font-mono text-[#d97706] tabular-nums">{item.maxStack}</td>
                      <td className="py-2.5 px-3 font-mono text-[#e6edf3] whitespace-nowrap">{item.hpRestore}</td>
                      <td className="py-2.5 px-3 font-mono text-[#e6edf3] whitespace-nowrap">{item.hungerRestore}</td>
                      <td className="py-2.5 px-3 font-mono text-[#5cc8f5]">{item.thirstRestore}</td>
                      <td className="py-2.5 px-3 font-mono text-[#9aa5b1] whitespace-nowrap">{item.cooldown}</td>
                      <td className="py-2.5 pl-3 text-[#9aa5b1] max-w-xs">
                        <div>{item.extraStatsUk}</div>
                        <div className="text-[11px] text-[#7d8792] mt-0.5">{item.sourceUk}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Status Effects section */}
      {showEffects && (
        <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
              <Activity className="w-4 h-4 text-[#d97706]" />
              <span>Ефекти стану та травм ({MOD_STATUS_EFFECTS.length})</span>
            </div>
            <span className="text-xs text-[#8b949e]">Кровотеча, біль, переломи та медичні стани</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {MOD_STATUS_EFFECTS.map((eff) => (
              <div
                key={eff.id}
                className="rounded-md border border-[#20272f] bg-[#0e1114] p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#e6edf3]">{eff.nameUk}</span>
                    <span className="text-[11px] font-mono text-[#d97706] tabular-nums">
                      {eff.durationUk}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#7d8792] font-mono">
                    {eff.id} · {eff.levelsUk}
                  </div>
                  <p className="text-xs text-[#c9d1d9] leading-relaxed">{eff.effectUk}</p>
                </div>
                <div className="border-t border-[#1c2229] pt-2 text-[11px] text-[#8b949e] flex flex-col gap-1">
                  <div>Тригер: {eff.triggerUk}</div>
                  <div className="text-[#5cc8f5]">Зняття: {eff.cureUk}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mechanics & Commands */}
      {showMechanics && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5">
          <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
              <ShieldAlert className="w-4 h-4 text-[#d97706]" />
              <span>Механіки виживання та точні числа</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SURVIVAL_MECHANICS_BALANCE.map((rule) => (
                <div
                  key={rule.titleUk}
                  className="rounded-md border border-[#20272f] bg-[#0e1114] p-3.5 flex flex-col gap-1"
                >
                  <div className="text-xs font-semibold text-[#e6edf3]">{rule.titleUk}</div>
                  <div className="text-xs font-mono text-[#d97706] tabular-nums">{rule.valueUk}</div>
                  <p className="text-[11px] text-[#9aa5b1] leading-relaxed mt-0.5">{rule.detailsUk}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
              <Terminal className="w-4 h-4 text-[#d97706]" />
              <span>Команди тестування</span>
            </div>
            <div className="flex flex-col gap-2">
              {MOD_COMMANDS_LIST.map((cmd) => (
                <div
                  key={cmd.command}
                  className="rounded-md border border-[#20272f] bg-[#0e1114] px-3 py-2.5 flex flex-col gap-1"
                >
                  <code className="text-xs font-mono text-[#e6edf3]">{cmd.command}</code>
                  <span className="text-[11px] text-[#8b949e]">{cmd.descriptionUk}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Blocks stats */}
      {showBlocks && (
        <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
            <Blocks className="w-4 h-4 text-[#d97706]" />
            <span>Блоки мода ({LAYER_ONE_BLOCKS.length}) — стак 64</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#242c34] text-[#8b949e]">
                  <th className="py-2 pr-3 font-medium">Блок</th>
                  <th className="py-2 px-3 font-medium">Шар</th>
                  <th className="py-2 px-3 font-medium">Міцність</th>
                  <th className="py-2 px-3 font-medium">Світло</th>
                  <th className="py-2 px-3 font-medium">Рендер</th>
                  <th className="py-2 pl-3 font-medium">Призначення і лут</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1d232b]">
                {LAYER_ONE_BLOCKS.map((block) => (
                  <tr key={block.id} className="hover:bg-[#191f25]">
                    <td className="py-2 pr-3">
                      <div className="font-medium text-[#e6edf3]">{block.nameUk}</div>
                      <div className="font-mono text-[11px] text-[#7d8792]">mine_cu:{block.id}</div>
                    </td>
                    <td className="py-2 px-3 font-mono text-[#c9d1d9] whitespace-nowrap">
                      {block.layerGroup === 'lab0' ? 'Шар 0 (Лаб.)' : 'Шар 1'}
                    </td>
                    <td className="py-2 px-3 font-mono text-[#d97706] tabular-nums">{block.hardness}</td>
                    <td className="py-2 px-3 font-mono text-[#c9d1d9] tabular-nums">{block.lightLevel} / 15</td>
                    <td className="py-2 px-3 font-mono text-[#9aa5b1]">{block.renderLayer}</td>
                    <td className="py-2 pl-3 text-[#9aa5b1]">{block.roleUk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
