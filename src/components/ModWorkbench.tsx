import React, { useMemo, useState } from 'react';
import {
  Hammer,
  HeartPulse,
  Layers,
  Search,
  RotateCcw,
  ArrowRight,
  Pickaxe,
  Activity,
} from 'lucide-react';
import { TextureAsset, pixelsToDataUrl } from '../mod/textures';
import { MOD_STATUS_EFFECTS } from '../mod/balanceData';
import {
  CraftingSlotItem,
  LAB_ZERO_SEQUENCE,
  MOD_BLOCK_DROPS,
  MOD_CRAFTING_RECIPES,
} from '../mod/recipesData';

interface ModWorkbenchProps {
  textures: Record<string, TextureAsset>;
}

type WorkbenchSection = 'recipes' | 'simulator' | 'effects' | 'layers';
type BodyPartKey = 'head' | 'torso' | 'left_arm' | 'right_arm' | 'left_leg' | 'right_leg';
type LegTraumaType = 'none' | 'displacement' | 'fracture';

const BODY_PARTS: Array<{
  key: BodyPartKey;
  nameUk: string;
  shortUk: string;
}> = [
  { key: 'head', nameUk: 'Голова', shortUk: 'Голова' },
  { key: 'torso', nameUk: 'Торс', shortUk: 'Торс' },
  { key: 'left_arm', nameUk: 'Ліва рука', shortUk: 'Л. рука' },
  { key: 'right_arm', nameUk: 'Права рука', shortUk: 'П. рука' },
  { key: 'left_leg', nameUk: 'Ліва нога', shortUk: 'Л. нога' },
  { key: 'right_leg', nameUk: 'Права нога', shortUk: 'П. нога' },
];

const BLEED_RATES_HP_PER_SEC = [
  0, 0.25, 0.45, 0.70, 1.00, 1.35, 1.75, 2.25, 2.85, 3.55, 4.40,
];

function VanillaSlotArt({ kind }: { kind: 'stick' | 'leather' }) {
  if (kind === 'stick') {
    return (
      <svg viewBox="0 0 16 16" className="w-7 h-7 pixelated" aria-hidden="true">
        <path d="M12 2h2v2h-2zM10 4h2v2h-2zM8 6h2v2H8zM6 8h2v2H6zM4 10h2v2H4zM2 12h2v2H2z" fill="#8b5a2b" />
        <path d="M11 3h1v1h-1zM9 5h1v1H9zM7 7h1v1H7zM5 9h1v1H5zM3 11h1v1H3z" fill="#b97a45" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="w-7 h-7 pixelated" aria-hidden="true">
      <path d="M4 3h8v2h2v6h-2v2H4v-2H2V5h2z" fill="#9a5630" />
      <path d="M5 5h6v6H5z" fill="#b86b3e" />
      <path d="M6 6h4v2H6z" fill="#cc7d4d" />
    </svg>
  );
}

function renderIngredientVisual(
  slot: CraftingSlotItem | null,
  textures: Record<string, TextureAsset>
) {
  if (!slot) return null;
  if (slot.textureId && textures[slot.textureId]) {
    return (
      <img
        src={pixelsToDataUrl(textures[slot.textureId])}
        alt={slot.labelUk}
        className="w-7 h-7 pixelated"
      />
    );
  }
  if (slot.vanillaKind) {
    return <VanillaSlotArt kind={slot.vanillaKind} />;
  }
  return null;
}

function toRoman(num: number): string {
  const romans = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  return romans[num] ?? '';
}

export const ModWorkbench: React.FC<ModWorkbenchProps> = ({ textures }) => {
  const [section, setSection] = useState<WorkbenchSection>('recipes');
  const [recipeQuery, setRecipeQuery] = useState('');
  const [selectedRecipeId, setSelectedRecipeId] = useState(MOD_CRAFTING_RECIPES[0].id);

  // Body Simulator state
  const [selectedPart, setSelectedPart] = useState<BodyPartKey>('left_arm');
  const [hpByPart, setHpByPart] = useState<Record<BodyPartKey, number>>({
    head: 100,
    torso: 100,
    left_arm: 72,
    right_arm: 100,
    left_leg: 100,
    right_leg: 100,
  });
  const [bleedByPart, setBleedByPart] = useState<Record<BodyPartKey, number>>({
    head: 0,
    torso: 0,
    left_arm: 5,
    right_arm: 0,
    left_leg: 0,
    right_leg: 0,
  });
  const [legTrauma, setLegTrauma] = useState<{
    left_leg: { type: LegTraumaType; minutes: number };
    right_leg: { type: LegTraumaType; minutes: number };
  }>({
    left_leg: { type: 'none', minutes: 0 },
    right_leg: { type: 'none', minutes: 0 },
  });
  const [thirst, setThirst] = useState(18);
  const [hunger, setHunger] = useState(17);
  const [painkillerActive, setPainkillerActive] = useState(false);
  const [adrenalineActive, setAdrenalineActive] = useState(false);
  const [actionLog, setActionLog] = useState<string>(
    'Оберіть кінцівку на силуеті, щоб перевірити шкоду, кровотечу або дію медикаментів.'
  );

  // Lab 0 sequence inspector state
  const [selectedStepCode, setSelectedStepCode] = useState(LAB_ZERO_SEQUENCE[2].code);
  const [effectFilter, setEffectFilter] = useState<'all' | 'harmful' | 'helpful'>('all');

  const filteredEffects = useMemo(() => {
    if (effectFilter === 'harmful') {
      return MOD_STATUS_EFFECTS.filter((e) => e.categoryUk === 'Шкідливий');
    }
    if (effectFilter === 'helpful') {
      return MOD_STATUS_EFFECTS.filter((e) => e.categoryUk !== 'Шкідливий');
    }
    return MOD_STATUS_EFFECTS;
  }, [effectFilter]);

  const filteredRecipes = useMemo(() => {
    const q = recipeQuery.trim().toLowerCase();
    if (!q) return MOD_CRAFTING_RECIPES;
    return MOD_CRAFTING_RECIPES.filter(
      (r) =>
        r.titleUk.toLowerCase().includes(q) ||
        r.outputId.toLowerCase().includes(q) ||
        r.grid.some((g) => g?.labelUk.toLowerCase().includes(q))
    );
  }, [recipeQuery]);

  const activeRecipe =
    MOD_CRAFTING_RECIPES.find((r) => r.id === selectedRecipeId) ?? MOD_CRAFTING_RECIPES[0];

  // Calculate exact body condition & stats matching BodyHealthManager
  const simStats = useMemo(() => {
    const avgHp =
      (hpByPart.head +
        hpByPart.torso +
        hpByPart.left_arm +
        hpByPart.right_arm +
        hpByPart.left_leg +
        hpByPart.right_leg) /
      6;

    let rawBleedPerSec = 0;
    let bleedPenalty = 0;
    for (const part of BODY_PARTS) {
      const lvl = bleedByPart[part.key];
      if (lvl > 0) {
        rawBleedPerSec += BLEED_RATES_HP_PER_SEC[lvl] ?? 0;
        bleedPenalty += lvl * 2.2;
      }
    }
    const effectiveBleedPerSec = painkillerActive ? rawBleedPerSec * 0.5 : rawBleedPerSec;

    let traumaPenalty = 0;
    for (const leg of ['left_leg', 'right_leg'] as const) {
      if (legTrauma[leg].type === 'displacement') traumaPenalty += 8;
      if (legTrauma[leg].type === 'fracture') traumaPenalty += 15;
    }

    const thirstPenalty = thirst < 6 ? (6 - thirst) * 1.8 : 0;
    const hungerPenalty = hunger < 6 ? (6 - hunger) * 1.5 : 0;
    const condition = Math.max(
      0,
      Math.min(100, Math.round(avgHp - bleedPenalty - traumaPenalty - thirstPenalty - hungerPenalty))
    );

    let painLevel = 0;
    if (condition <= 90) {
      painLevel = Math.min(10, Math.floor((99 - condition) / 10) + 1);
    }

    const debuffChanceFor = (hp: number) => {
      if (hp <= 10) return 40;
      if (hp <= 30) return 20;
      if (hp <= 50) return 10;
      return 0;
    };

    const surplus = Math.max(0, thirst - 20) + Math.max(0, hunger - 20);
    const vomitChance = Number((surplus * 0.8).toFixed(1));

    const activeDebuffs: Array<{ nameUk: string; chance: number; sourceUk: string }> = [];
    const headCh = debuffChanceFor(hpByPart.head);
    if (headCh > 0) {
      activeDebuffs.push(
        { nameUk: 'Контузія зору (Lobotomy.ogg)', chance: headCh, sourceUk: 'Голова' },
        { nameUk: 'Дезорієнтація / Сліпота', chance: headCh, sourceUk: 'Голова' }
      );
    }
    const armCh = Math.max(debuffChanceFor(hpByPart.left_arm), debuffChanceFor(hpByPart.right_arm));
    if (armCh > 0) {
      activeDebuffs.push({ nameUk: 'Слабкість / Втома копання', chance: armCh, sourceUk: 'Руки' });
    }
    const legCh = Math.max(debuffChanceFor(hpByPart.left_leg), debuffChanceFor(hpByPart.right_leg));
    if (legCh > 0) {
      activeDebuffs.push({ nameUk: 'Сповільнення / Спотикання', chance: legCh, sourceUk: 'Ноги' });
    }

    return {
      condition,
      painLevel,
      effectiveBleedPerSec,
      vomitChance,
      sprintLocked: thirst < 5 || legTrauma.left_leg.type === 'fracture' || legTrauma.right_leg.type === 'fracture',
      activeDebuffs,
    };
  }, [hpByPart, bleedByPart, legTrauma, thirst, hunger, painkillerActive]);

  const applyDamage = (amount: number) => {
    setHpByPart((prev) => ({
      ...prev,
      [selectedPart]: Math.max(0, prev[selectedPart] - amount),
    }));
    setActionLog(
      `Нанесено -${amount} HP по частині «${BODY_PARTS.find((p) => p.key === selectedPart)?.nameUk}».`
    );
  };

  const applyBandage = (kind: 'crude' | 'leather') => {
    const bleed = bleedByPart[selectedPart];
    if (bleed <= 0) {
      setActionLog('На вибраній частині тіла немає кровотечі — бинт не витрачено.');
      return;
    }
    setBleedByPart((prev) => ({ ...prev, [selectedPart]: 0 }));
    setActionLog(
      kind === 'crude'
        ? `Грубий бинт зупинив кровотечу рівня ${bleed} (-${Math.min(46, 8 + bleed * 3)} міцності).`
        : `Шкіряний бинт зупинив кровотечу рівня ${bleed} (міцність падає на 25% швидше).`
    );
  };

  const applyAntiseptic = () => {
    const zeroParts = BODY_PARTS.filter((p) => hpByPart[p.key] === 0);
    if (zeroParts.length === 0) {
      setActionLog('Жодна кінцівка не вибита в 0 HP — доза антисептика не витрачена.');
      return;
    }
    setHpByPart((prev) => {
      const next = { ...prev };
      for (const p of zeroParts) next[p.key] = 15;
      return next;
    });
    setActionLog(
      `Антисептик підняв ${zeroParts.length} вибитих кінцівок до 15 HP й увімкнув реген +3 HP / 5с на 30с.`
    );
  };

  const applyRationBar = () => {
    setHunger((h) => Math.min(30, Number((h + 7).toFixed(1))));
    setThirst((t) => Math.min(30, Number((t + 1.5).toFixed(1))));
    let healed = 0;
    setHpByPart((prev) => {
      const next = { ...prev };
      for (const p of BODY_PARTS) {
        const hasBleed = bleedByPart[p.key] > 0;
        const hasLegTrauma =
          (p.key === 'left_leg' && legTrauma.left_leg.type !== 'none') ||
          (p.key === 'right_leg' && legTrauma.right_leg.type !== 'none');
        if (next[p.key] > 0 && next[p.key] < 100 && !hasBleed && !hasLegTrauma) {
          next[p.key] = Math.min(100, next[p.key] + 4);
          healed++;
        }
      }
      return next;
    });
    setActionLog(
      `Енергетичний сухпайок: +7 голоду, +1.5 спраги, +4 HP по ${healed} чистих кінцівках.`
    );
  };

  const applyAdrenaline = () => {
    setThirst((t) => Math.max(0, Number((t - 6).toFixed(1))));
    setAdrenalineActive(true);
    setActionLog(
      'Автоінжектор адреналіну: знято Сповільнення, Швидкість I + Сила II на 20с, -6.0 спраги (відкат через 60с).'
    );
  };

  const applySplint = (medical: boolean) => {
    const legKey: 'left_leg' | 'right_leg' =
      selectedPart === 'right_leg' ? 'right_leg' : 'left_leg';
    const current = legTrauma[legKey];
    if (current.type === 'none') {
      setActionLog('Оберіть ногу з активним зміщенням або переломом для накладання шини.');
      return;
    }
    const instantThreshold = medical ? 6 : 3;
    const divisor = medical ? 6 : 4;
    if (current.minutes <= instantThreshold) {
      setLegTrauma((prev) => ({ ...prev, [legKey]: { type: 'none', minutes: 0 } }));
      setActionLog(
        `${medical ? 'Медична' : 'Саморобна'} шина миттєво зняла травму (було ≤ ${instantThreshold} хв).`
      );
    } else {
      const nextMin = Number((current.minutes / divisor).toFixed(1));
      setLegTrauma((prev) => ({ ...prev, [legKey]: { ...current, minutes: nextMin } }));
      setActionLog(
        `${medical ? 'Медична' : 'Саморобна'} шина скоротила час травми в ${divisor}× — залишилось ${nextMin} хв.`
      );
    }
  };

  const resetSimulator = () => {
    setHpByPart({
      head: 100,
      torso: 100,
      left_arm: 100,
      right_arm: 100,
      left_leg: 100,
      right_leg: 100,
    });
    setBleedByPart({
      head: 0,
      torso: 0,
      left_arm: 0,
      right_arm: 0,
      left_leg: 0,
      right_leg: 0,
    });
    setLegTrauma({
      left_leg: { type: 'none', minutes: 0 },
      right_leg: { type: 'none', minutes: 0 },
    });
    setThirst(20);
    setHunger(20);
    setPainkillerActive(false);
    setAdrenalineActive(false);
    setActionLog('Стан тіла відновлено до 100%.');
  };

  const partColor = (hp: number) => {
    if (hp <= 0) return '#52525b';
    if (hp <= 25) return '#ef4444';
    if (hp <= 55) return '#f59e0b';
    return '#22c55e';
  };

  const activeLabStep =
    LAB_ZERO_SEQUENCE.find((s) => s.code === selectedStepCode) ?? LAB_ZERO_SEQUENCE[0];

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Segmented Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-[#e6edf3]">
            Інтерактивна майстерня Mine:CU
          </h1>
          <p className="text-xs text-[#8b949e] mt-0.5">
            Рецепти крафту, тестування медицини на 6 кінцівок та карта сценарію Лабораторії 0.
          </p>
        </div>

        <div className="w-full sm:w-auto flex items-center gap-1 p-1 rounded-md bg-[#14181c] border border-[#242c34] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'recipes', label: 'Крафти й дроп', icon: Hammer },
              { id: 'simulator', label: 'Симулятор тіла', icon: HeartPulse },
              { id: 'effects', label: 'Ефекти', icon: Activity },
              { id: 'layers', label: 'Карта шарів', icon: Layers },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === item.id
                    ? 'bg-[#222931] text-white'
                    : 'text-[#8b949e] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[#d97706]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: Crafting Recipes & Block Drops */}
      {section === 'recipes' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-stretch">
            {/* Left: Recipe List */}
            <aside className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 flex flex-col gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7d8792] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={recipeQuery}
                  onChange={(e) => setRecipeQuery(e.target.value)}
                  placeholder="Пошук рецепту або інгредієнта..."
                  className="w-full rounded-md border border-[#2c353f] bg-[#0e1113] pl-8 pr-3 py-2 text-xs text-[#e6edf3] placeholder:text-[#6e7681] focus:outline-none focus:border-[#d97706]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                {filteredRecipes.map((recipe) => {
                  const selected = recipe.id === activeRecipe.id;
                  const outTex = textures[recipe.outputTextureId];
                  return (
                    <button
                      key={recipe.id}
                      type="button"
                      onClick={() => setSelectedRecipeId(recipe.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#212830] text-white'
                          : 'text-[#aeb7c0] hover:bg-[#191f25] hover:text-white'
                      }`}
                    >
                      {outTex && (
                        <img
                          src={pixelsToDataUrl(outTex)}
                          alt={recipe.outputNameUk}
                          className="w-8 h-8 rounded-sm border border-[#2c353f] bg-[#0e1113] pixelated shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate">{recipe.titleUk}</div>
                        <div className="text-[11px] font-mono text-[#7d8792] truncate">
                          {recipe.outputId}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {filteredRecipes.length === 0 && (
                  <div className="py-6 text-center text-xs text-[#8b949e]">
                    Нічого не знайдено за цим запитом.
                  </div>
                )}
              </div>
            </aside>

            {/* Right: 3x3 Interactive Crafting Bench Display */}
            <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 sm:p-5 flex flex-col justify-between gap-4 sm:gap-5">
              <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
                <div>
                  <div className="text-xs text-[#8b949e]">{activeRecipe.typeUk}</div>
                  <h2 className="text-base sm:text-lg font-semibold text-[#e6edf3] mt-0.5">
                    {activeRecipe.titleUk}
                  </h2>
                  <p className="text-xs text-[#9aa5b1] mt-1 max-w-xl leading-relaxed">
                    {activeRecipe.descriptionUk}
                  </p>
                </div>
                <span className="text-xs font-mono text-[#d97706] tabular-nums">
                  {activeRecipe.statsSummaryUk}
                </span>
              </div>

              {/* 3x3 Grid + Result */}
              <div className="rounded-md border border-[#20272f] bg-[#0e1113] p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6">
                <div className="grid grid-cols-3 gap-1.5 bg-[#191f25] p-2 sm:p-2.5 rounded border border-[#2c353f]">
                  {activeRecipe.grid.map((slot, i) => (
                    <div
                      key={i}
                      title={slot ? `${slot.labelUk} (${slot.id})` : 'Порожній слот'}
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-sm border border-[#2c353f] bg-[#0b0e11] flex items-center justify-center"
                    >
                      {renderIngredientVisual(slot, textures)}
                    </div>
                  ))}
                </div>

                <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6 text-[#d97706] shrink-0 rotate-90 sm:rotate-0" />

                <div className="flex items-center gap-3.5 bg-[#191f25] px-4 py-3 rounded border border-[#2c353f]">
                  <div className="w-14 h-14 rounded-sm border border-[#d97706]/60 bg-[#0b0e11] flex items-center justify-center relative">
                    {textures[activeRecipe.outputTextureId] && (
                      <img
                        src={pixelsToDataUrl(textures[activeRecipe.outputTextureId])}
                        alt={activeRecipe.outputNameUk}
                        className="w-9 h-9 pixelated"
                      />
                    )}
                    <span className="absolute bottom-1 right-1.5 text-[11px] font-mono font-bold text-[#e6edf3] tabular-nums">
                      ×{activeRecipe.outputCount}
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#e6edf3]">
                      {activeRecipe.outputNameUk}
                    </div>
                    <div className="text-[11px] font-mono text-[#8b949e]">
                      {activeRecipe.outputId}
                    </div>
                  </div>
                </div>
              </div>

              {/* Ingredient legend */}
              <div className="border-t border-[#20272f] pt-3 flex flex-wrap items-center gap-4 text-xs text-[#9aa5b1]">
                <span className="text-[#8b949e]">Необхідні компоненти:</span>
                {Array.from(
                  new Map(
                    activeRecipe.grid
                      .filter((s): s is CraftingSlotItem => s !== null)
                      .map((s) => [
                        s.id,
                        {
                          item: s,
                          count: activeRecipe.grid.filter((g) => g?.id === s.id).length,
                        },
                      ])
                  ).values()
                ).map(({ item, count }) => (
                  <span key={item.id} className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="font-mono text-[#d97706]">{count}×</span>
                    <span className="text-[#e6edf3]">{item.labelUk}</span>
                    <span className="font-mono text-[11px] text-[#7d8792]">({item.id})</span>
                  </span>
                ))}
              </div>
            </section>
          </div>

          {/* Block Drops Section */}
          <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
                <Pickaxe className="w-4 h-4 text-[#d97706]" />
                <span>Видобуток і дроп із блоків ({MOD_BLOCK_DROPS.length})</span>
              </div>
              <span className="text-xs text-[#8b949e]">Актуальні лут-таблиці Шару 1</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MOD_BLOCK_DROPS.map((drop) => (
                <div
                  key={`${drop.blockId}-${drop.dropId}`}
                  className="rounded-md border border-[#20272f] bg-[#0e1113] p-3.5 flex items-center gap-3.5"
                >
                  <div className="flex items-center gap-2 shrink-0">
                    {textures[drop.blockTextureId] && (
                      <img
                        src={pixelsToDataUrl(textures[drop.blockTextureId])}
                        alt={drop.blockNameUk}
                        className="w-9 h-9 rounded-sm border border-[#2c353f] pixelated"
                      />
                    )}
                    <ArrowRight className="w-3.5 h-3.5 text-[#7d8792]" />
                    {textures[drop.dropTextureId] && (
                      <img
                        src={pixelsToDataUrl(textures[drop.dropTextureId])}
                        alt={drop.dropNameUk}
                        className="w-9 h-9 rounded-sm border border-[#2c353f] pixelated"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#e6edf3] truncate">
                        {drop.blockNameUk} → {drop.dropNameUk}
                      </span>
                      <span className="text-xs font-mono text-[#d97706] shrink-0 tabular-nums">
                        {drop.countRangeUk}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5cc8f5] mt-0.5">{drop.methodUk}</div>
                    <p className="text-[11px] text-[#8b949e] mt-0.5 leading-snug">
                      {drop.notesUk}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: Interactive 6-Part Body Health & Medicine Simulator */}
      {section === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-stretch">
          {/* Left: Clickable 6-part Silhouette */}
          <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#e6edf3]">Силует 6 частин тіла</h2>
              <button
                type="button"
                onClick={resetSimulator}
                className="inline-flex items-center gap-1 rounded border border-[#2c353f] bg-[#191f25] px-2.5 py-1 text-xs text-[#c9d1d9] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>100%</span>
              </button>
            </div>

            {/* Interactive SVG Anatomy */}
            <div className="rounded-md border border-[#20272f] bg-[#0e1113] p-4 flex flex-col items-center gap-4">
              <svg viewBox="0 0 180 220" className="w-44 h-52 select-none">
                {/* Head */}
                <g
                  onClick={() => setSelectedPart('head')}
                  className="cursor-pointer"
                >
                  <rect
                    x="68"
                    y="12"
                    width="44"
                    height="42"
                    rx="4"
                    fill={partColor(hpByPart.head)}
                    fillOpacity={selectedPart === 'head' ? 0.95 : 0.65}
                    stroke={selectedPart === 'head' ? '#ffffff' : '#111518'}
                    strokeWidth={selectedPart === 'head' ? 2.5 : 1.5}
                  />
                  <text x="90" y="37" textAnchor="middle" fill="#0b0e11" fontSize="11" fontWeight="700">
                    {hpByPart.head}
                  </text>
                </g>

                {/* Torso */}
                <g
                  onClick={() => setSelectedPart('torso')}
                  className="cursor-pointer"
                >
                  <rect
                    x="60"
                    y="60"
                    width="60"
                    height="68"
                    rx="4"
                    fill={partColor(hpByPart.torso)}
                    fillOpacity={selectedPart === 'torso' ? 0.95 : 0.65}
                    stroke={selectedPart === 'torso' ? '#ffffff' : '#111518'}
                    strokeWidth={selectedPart === 'torso' ? 2.5 : 1.5}
                  />
                  <text x="90" y="98" textAnchor="middle" fill="#0b0e11" fontSize="12" fontWeight="700">
                    {hpByPart.torso}
                  </text>
                </g>

                {/* Right Arm (viewer's left) */}
                <g
                  onClick={() => setSelectedPart('right_arm')}
                  className="cursor-pointer"
                >
                  <rect
                    x="26"
                    y="60"
                    width="28"
                    height="66"
                    rx="4"
                    fill={partColor(hpByPart.right_arm)}
                    fillOpacity={selectedPart === 'right_arm' ? 0.95 : 0.65}
                    stroke={selectedPart === 'right_arm' ? '#ffffff' : '#111518'}
                    strokeWidth={selectedPart === 'right_arm' ? 2.5 : 1.5}
                  />
                  <text x="40" y="96" textAnchor="middle" fill="#0b0e11" fontSize="10" fontWeight="700">
                    {hpByPart.right_arm}
                  </text>
                </g>

                {/* Left Arm (viewer's right) */}
                <g
                  onClick={() => setSelectedPart('left_arm')}
                  className="cursor-pointer"
                >
                  <rect
                    x="126"
                    y="60"
                    width="28"
                    height="66"
                    rx="4"
                    fill={partColor(hpByPart.left_arm)}
                    fillOpacity={selectedPart === 'left_arm' ? 0.95 : 0.65}
                    stroke={selectedPart === 'left_arm' ? '#ffffff' : '#111518'}
                    strokeWidth={selectedPart === 'left_arm' ? 2.5 : 1.5}
                  />
                  <text x="140" y="96" textAnchor="middle" fill="#0b0e11" fontSize="10" fontWeight="700">
                    {hpByPart.left_arm}
                  </text>
                </g>

                {/* Right Leg */}
                <g
                  onClick={() => setSelectedPart('right_leg')}
                  className="cursor-pointer"
                >
                  <rect
                    x="60"
                    y="134"
                    width="27"
                    height="72"
                    rx="4"
                    fill={partColor(hpByPart.right_leg)}
                    fillOpacity={selectedPart === 'right_leg' ? 0.95 : 0.65}
                    stroke={selectedPart === 'right_leg' ? '#ffffff' : '#111518'}
                    strokeWidth={selectedPart === 'right_leg' ? 2.5 : 1.5}
                  />
                  <text x="73.5" y="174" textAnchor="middle" fill="#0b0e11" fontSize="10" fontWeight="700">
                    {hpByPart.right_leg}
                  </text>
                </g>

                {/* Left Leg */}
                <g
                  onClick={() => setSelectedPart('left_leg')}
                  className="cursor-pointer"
                >
                  <rect
                    x="93"
                    y="134"
                    width="27"
                    height="72"
                    rx="4"
                    fill={partColor(hpByPart.left_leg)}
                    fillOpacity={selectedPart === 'left_leg' ? 0.95 : 0.65}
                    stroke={selectedPart === 'left_leg' ? '#ffffff' : '#111518'}
                    strokeWidth={selectedPart === 'left_leg' ? 2.5 : 1.5}
                  />
                  <text x="106.5" y="174" textAnchor="middle" fill="#0b0e11" fontSize="10" fontWeight="700">
                    {hpByPart.left_leg}
                  </text>
                </g>
              </svg>

              {/* Part Quick List */}
              <div className="w-full grid grid-cols-3 gap-1.5">
                {BODY_PARTS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setSelectedPart(p.key)}
                    className={`rounded border px-2 py-1.5 text-left text-[11px] transition-colors cursor-pointer tabular-nums ${
                      selectedPart === p.key
                        ? 'border-[#d97706] bg-[#1c232b] text-white'
                        : 'border-[#242c34] bg-[#14181c] text-[#9aa5b1] hover:text-white'
                    }`}
                  >
                    <div className="truncate font-medium">{p.shortUk}</div>
                    <div className="font-mono text-[10px] text-[#8b949e]">
                      {hpByPart[p.key]} HP
                      {bleedByPart[p.key] > 0 ? ` · К${bleedByPart[p.key]}` : ''}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="rounded border border-[#20272f] bg-[#0e1113] p-2.5">
                <div className="text-[11px] text-[#8b949e]">Тіло</div>
                <div className="text-base font-mono font-semibold text-[#e6edf3]">
                  {simStats.condition}%
                </div>
              </div>
              <div className="rounded border border-[#20272f] bg-[#0e1113] p-2.5">
                <div className="text-[11px] text-[#8b949e]">Біль</div>
                <div className="text-base font-mono font-semibold text-[#ef4444]">
                  {simStats.painLevel > 0 ? toRoman(simStats.painLevel) : '0'}
                </div>
              </div>
              <div className="rounded border border-[#20272f] bg-[#0e1113] p-2.5">
                <div className="text-[11px] text-[#8b949e]">Кровотеча</div>
                <div className="text-base font-mono font-semibold text-[#f59e0b]">
                  -{simStats.effectiveBleedPerSec.toFixed(2)}/с
                </div>
              </div>
            </div>
          </section>

          {/* Right: Limb Controls, Thirst/Hunger, and Medicine Tester */}
          <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-5">
            {/* Selected Part Controls */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#e6edf3]">
                    Керування: {BODY_PARTS.find((p) => p.key === selectedPart)?.nameUk}
                  </h2>
                  <div className="text-xs text-[#8b949e] tabular-nums">
                    HP: {hpByPart[selectedPart]} / 100 · Кровотеча:{' '}
                    {bleedByPart[selectedPart] > 0
                      ? `рівень ${toRoman(bleedByPart[selectedPart])} (-${BLEED_RATES_HP_PER_SEC[bleedByPart[selectedPart]].toFixed(2)} HP/с)`
                      : 'немає'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[10, 25, 50].map((dmg) => (
                    <button
                      key={dmg}
                      type="button"
                      onClick={() => applyDamage(dmg)}
                      className="rounded border border-[#4a2626] bg-[#221315] hover:bg-[#31191c] px-2.5 py-1 text-xs font-mono text-[#fca5a5] cursor-pointer"
                    >
                      -{dmg} HP
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setHpByPart((p) => ({ ...p, [selectedPart]: 0 }));
                      setActionLog('Кінцівку вибито в 0 HP — пасивно вона не регенерує.');
                    }}
                    className="rounded border border-[#5c2626] bg-[#2b1214] hover:bg-[#3b181b] px-2.5 py-1 text-xs font-mono text-[#f87171] cursor-pointer"
                  >
                    Вибити 0 HP
                  </button>
                </div>
              </div>

              {/* Bleed slider + Leg Trauma */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-md border border-[#20272f] bg-[#0e1113] p-3.5">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#8b949e]">Рівень кровотечі (0–X)</span>
                    <span className="font-mono text-[#f59e0b]">
                      {bleedByPart[selectedPart]} / 10
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    value={bleedByPart[selectedPart]}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBleedByPart((prev) => ({ ...prev, [selectedPart]: val }));
                    }}
                    className="w-full accent-[#ef4444] cursor-pointer"
                    aria-label="Рівень кровотечі"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs text-[#8b949e]">
                    Травма ноги ({selectedPart === 'right_leg' ? 'Права' : 'Ліва'})
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'none', label: 'Немає', min: 0 },
                        { id: 'displacement', label: 'Зміщення', min: 5 },
                        { id: 'fracture', label: 'Перелом', min: 14 },
                      ] as const
                    ).map((opt) => {
                      const targetLeg = selectedPart === 'right_leg' ? 'right_leg' : 'left_leg';
                      const active = legTrauma[targetLeg].type === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setLegTrauma((prev) => ({
                              ...prev,
                              [targetLeg]: { type: opt.id, minutes: opt.min },
                            }))
                          }
                          className={`py-1 px-2 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#222931] text-white border border-[#d97706]'
                              : 'bg-[#14181c] text-[#8b949e] border border-[#242c34] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Thirst & Hunger Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-md border border-[#20272f] bg-[#0e1113] p-3.5 tabular-nums">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8b949e]">Спрага (0..30)</span>
                  <span className="font-mono text-[#5cc8f5]">
                    {thirst.toFixed(1)} / 20 {thirst > 20 ? '(надлишок)' : thirst < 5 ? '(без бігу)' : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={0.5}
                  value={thirst}
                  onChange={(e) => setThirst(Number(e.target.value))}
                  className="w-full accent-[#5cc8f5] cursor-pointer"
                  aria-label="Спрага"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8b949e]">Голод (0..30)</span>
                  <span className="font-mono text-[#d97706]">
                    {hunger.toFixed(1)} / 20 {hunger > 20 ? '(надлишок)' : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={0.5}
                  value={hunger}
                  onChange={(e) => setHunger(Number(e.target.value))}
                  className="w-full accent-[#d97706] cursor-pointer"
                  aria-label="Голод"
                />
              </div>
            </div>

            {/* Interactive Field Medkit */}
            <div className="flex flex-col gap-2.5">
              <div className="text-xs font-medium text-[#8b949e]">
                Тест предметів і медикаментів (натисни, щоб застосувати):
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'crude_bandage', label: 'Грубий бинт', fn: () => applyBandage('crude') },
                  { id: 'leather_bandage', label: 'Шкір. бинт', fn: () => applyBandage('leather') },
                  { id: 'antiseptic', label: 'Антисептик', fn: applyAntiseptic },
                  { id: 'ration_bar', label: 'Сухпайок', fn: applyRationBar },
                  { id: 'adrenaline_shot', label: 'Адреналін', fn: applyAdrenaline },
                  {
                    id: 'painkillers',
                    label: painkillerActive ? 'Знебол. (ВКЛ)' : 'Знеболююче',
                    fn: () => {
                      setPainkillerActive((p) => !p);
                      setActionLog(
                        !painkillerActive
                          ? 'Знеболюючі таблетки: кровотеча вдвічі слабша (-50%), увімкнено Оніміння на 1 хв.'
                          : 'Дія знеболюючого завершена.'
                      );
                    },
                  },
                  { id: 'improvised_splint', label: 'Самороб. шина', fn: () => applySplint(false) },
                  { id: 'medical_splint', label: 'Мед. шина', fn: () => applySplint(true) },
                ].map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={btn.fn}
                    className="flex items-center gap-2 rounded-md border border-[#2c353f] bg-[#191f25] hover:bg-[#222a32] hover:border-[#3c4856] px-2.5 py-2 text-left text-xs text-[#e6edf3] transition-colors cursor-pointer"
                  >
                    {textures[btn.id] && (
                      <img
                        src={pixelsToDataUrl(textures[btn.id])}
                        alt={btn.label}
                        className="w-5 h-5 pixelated shrink-0"
                      />
                    )}
                    <span className="truncate">{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Debuffs & Log */}
            <div className="border-t border-[#20272f] pt-3 flex flex-col gap-2 text-xs">
              <div className="text-[#e6edf3]">{actionLog}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#8b949e] tabular-nums">
                <span>Спринт: {simStats.sprintLocked ? 'Заблоковано' : 'Доступно'}</span>
                <span>Шанс нудоти від переїдання: {simStats.vomitChance}% / 10с</span>
                {adrenalineActive && (
                  <span className="text-[#fde68a]">Адреналін: Швидкість I + Сила II</span>
                )}
                {simStats.activeDebuffs.map((d) => (
                  <span key={d.nameUk} className="text-[#fca5a5]">
                    {d.nameUk}: {d.chance}% ({d.sourceUk})
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 3: Status Effects Encyclopedia */}
      {section === 'effects' && (
        <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#e6edf3]">
                Ефекти травм і медикаментів ({filteredEffects.length})
              </h2>
              <p className="text-xs text-[#8b949e] mt-0.5">
                Усі 9 унікальних статус-ефектів Mine:CU, їх тригери, вплив на персонажа та способи зняття.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-md bg-[#0e1113] border border-[#20272f]">
              {(
                [
                  { id: 'all', label: 'Усі (9)' },
                  { id: 'harmful', label: 'Травми і шкода' },
                  { id: 'helpful', label: 'Ліки і побічні' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEffectFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    effectFilter === tab.id
                      ? 'bg-[#222931] text-white'
                      : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredEffects.map((eff) => (
              <article
                key={eff.id}
                className="rounded-md border border-[#20272f] bg-[#0e1113] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#e6edf3] truncate">
                        {eff.nameUk}
                      </h3>
                      <div className="text-[11px] font-mono text-[#7d8792] truncate">
                        {eff.id}
                      </div>
                    </div>
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 mt-1"
                      style={{ backgroundColor: eff.accentHex }}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="text-[11px] text-[#8b949e] flex flex-wrap items-center gap-1.5 tabular-nums">
                    <span className="text-[#c9d1d9]">{eff.categoryUk}</span>
                    <span aria-hidden="true">·</span>
                    <span>{eff.levelsUk}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#d97706]">{eff.durationUk}</span>
                  </div>

                  <p className="text-xs text-[#c9d1d9] leading-relaxed">
                    {eff.effectUk}
                  </p>
                </div>

                <div className="border-t border-[#1c2229] pt-2.5 flex flex-col gap-1.5 text-[11px] leading-snug">
                  <div>
                    <span className="text-[#8b949e]">Коли виникає: </span>
                    <span className="text-[#9aa5b1]">{eff.triggerUk}</span>
                  </div>
                  <div>
                    <span className="text-[#5cc8f5]">Як зняти: </span>
                    <span className="text-[#c9d1d9]">{eff.cureUk}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 4: Dimension Layer 0 & Layer 1 Map */}
      {section === 'layers' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 items-stretch">
          {/* Left: Lab 0 Step-by-step Scenario */}
          <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#e6edf3]">
                Сценарій Лабораторії 0 (mine_cu:layer_zero)
              </h2>
              <p className="text-xs text-[#8b949e] mt-0.5">
                Послідовність Data-блоків із зоною спрацювання 3×3 навколо кожної точки.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LAB_ZERO_SEQUENCE.map((step, index) => {
                const active = step.code === activeLabStep.code;
                return (
                  <button
                    key={step.code}
                    type="button"
                    onClick={() => setSelectedStepCode(step.code)}
                    className={`rounded-md border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#d97706] bg-[#211b12] text-white'
                        : 'border-[#20272f] bg-[#0e1113] text-[#9aa5b1] hover:text-white hover:border-[#2c353f]'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-[#d97706] tabular-nums">
                      0{index + 1} · {step.code}
                    </div>
                    <div className="text-xs font-medium truncate mt-0.5">{step.titleUk}</div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-md border border-[#20272f] bg-[#0e1113] p-4 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#e6edf3]">
                  {activeLabStep.titleUk}
                </span>
                <span className="text-xs font-mono text-[#d97706]">
                  ID блоку: {activeLabStep.code}
                </span>
              </div>
              <div className="text-xs text-[#5cc8f5]">{activeLabStep.triggerUk}</div>
              <p className="text-xs text-[#c9d1d9] leading-relaxed">
                {activeLabStep.effectUk}
              </p>
            </div>
          </section>

          {/* Right: Layer 1 Depth Profile */}
          <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-5 flex flex-col gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#e6edf3]">
                Профіль Першого шару (mine_cu:layer_one)
              </h2>
              <p className="text-xs text-[#8b949e] mt-0.5">
                Замкнутий підземний вимір висотою Y 0..128 без неба, із рівнем води на Y=28.
              </p>
            </div>

            <div className="flex flex-col divide-y divide-[#20272f] rounded-md border border-[#20272f] bg-[#0e1113] tabular-nums">
              {[
                {
                  yRange: 'Y 120..128',
                  titleUk: 'Бедроковий дах і склепіння сланцю',
                  detailUk: 'Світло лише від кристалів, ламп руїн та вашого ліхтарика (до 20 м).',
                },
                {
                  yRange: 'Y 45..119',
                  titleUk: 'Основні печери та зарослі гроти',
                  detailUk: 'Гео-дерева (2.5 бл.), Світноцвіт (1–3 світних фрукти), занедбані бункери та ящики припасів.',
                },
                {
                  yRange: 'Y 28..44',
                  titleUk: 'Сланцеві галереї та берегова зона',
                  detailUk: 'Кластери блідого лишайника, зарослий сланець і сланцеві поклади (1–2 уламки без кайла).',
                },
                {
                  yRange: 'Y 0..28',
                  titleUk: 'Підземні озера (sea_level = 28)',
                  detailUk: 'Джерело чистої води для поповнення спраги (+4.0 по ПКМ пустою рукою).',
                },
              ].map((band) => (
                <div key={band.yRange} className="p-3.5 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#e6edf3]">{band.titleUk}</span>
                    <span className="text-xs font-mono text-[#d97706] shrink-0">{band.yRange}</span>
                  </div>
                  <p className="text-[11px] text-[#8b949e] leading-snug">{band.detailUk}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
