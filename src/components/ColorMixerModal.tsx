import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Plus, RotateCcw, Trash2, X } from 'lucide-react';

interface ColorMixerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SavedSwatch {
  id: string;
  label: string;
  hex: string;
  recipe: string;
}

const PRESET_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: 'Стебло (поточний)', hex: '#386f67' },
  { label: 'Темний синьо-зелений', hex: '#284f53' },
  { label: 'Печерний синій', hex: '#2563eb' },
  { label: 'Глибокий бірюзовий', hex: '#1d4f6e' },
  { label: 'Мох', hex: '#497b3b' },
  { label: 'Бутон (кремовий)', hex: '#f2f0b8' },
  { label: 'Іржа', hex: '#a4522a' },
  { label: 'Бетон', hex: '#5c6165' },
];

function normalizeHex(input: string, fallback: string): string {
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toLowerCase()}`;
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHexColors(hexA: string, hexB: string, ratioPercent: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratioPercent / 100));
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function shiftBrightness(hex: string, deltaPercent: number): string {
  const [r, g, b] = hexToRgb(hex);
  const d = deltaPercent / 100;
  if (d >= 0) {
    return rgbToHex(r + (255 - r) * d, g + (255 - g) * d, b + (255 - b) * d);
  }
  const f = 1 + d;
  return rgbToHex(r * f, g * f, b * f);
}

export const ColorMixerModal: React.FC<ColorMixerModalProps> = ({ isOpen, onClose }) => {
  const [colorA, setColorA] = useState('#497b3b');
  const [colorAInput, setColorAInput] = useState('#497b3b');
  const [colorB, setColorB] = useState('#2563eb');
  const [colorBInput, setColorBInput] = useState('#2563eb');
  const [mixRatio, setMixRatio] = useState(30);
  const [brightnessDelta, setBrightnessDelta] = useState(0);
  const [swatchLabel, setSwatchLabel] = useState('');
  const [savedSwatches, setSavedSwatches] = useState<SavedSwatch[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const mixedHex = useMemo(() => {
    const baseMix = mixHexColors(colorA, colorB, mixRatio);
    return shiftBrightness(baseMix, brightnessDelta);
  }, [colorA, colorB, mixRatio, brightnessDelta]);

  const mixedRgb = useMemo(() => hexToRgb(mixedHex), [mixedHex]);

  const gradientSteps = useMemo(
    () =>
      [0, 25, 50, 75, 100].map((step) => ({
        step,
        hex: shiftBrightness(mixHexColors(colorA, colorB, step), brightnessDelta),
      })),
    [colorA, colorB, brightnessDelta]
  );

  if (!isOpen) return null;

  const applyColorA = (hex: string) => {
    const clean = normalizeHex(hex, colorA);
    setColorA(clean);
    setColorAInput(clean);
  };

  const applyColorB = (hex: string) => {
    const clean = normalizeHex(hex, colorB);
    setColorB(clean);
    setColorBInput(clean);
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleAddSwatch = () => {
    const label = swatchLabel.trim() || `Колір ${savedSwatches.length + 1}`;
    const recipe = `${colorA} (${100 - mixRatio}%) + ${colorB} (${mixRatio}%)${
      brightnessDelta !== 0 ? `, яскравість ${brightnessDelta > 0 ? `+${brightnessDelta}` : brightnessDelta}%` : ''
    }`;
    setSavedSwatches((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        hex: mixedHex,
        recipe,
      },
    ]);
    setSwatchLabel('');
  };

  const buildChatSummary = () => {
    if (savedSwatches.length > 0) {
      return savedSwatches
        .map((s) => `${s.label}: ${s.hex.toUpperCase()} (${s.recipe})`)
        .join('\n');
    }
    return `Колір: ${mixedHex.toUpperCase()} (RGB ${mixedRgb.join(', ')}) — мікс ${colorA.toUpperCase()} (${100 - mixRatio}%) + ${colorB.toUpperCase()} (${mixRatio}%)`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="color-mixer-title"
    >
      <div
        className="w-full max-w-2xl rounded-lg border border-[#242c34] bg-[#14181c] text-[#e6edf3] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#20272f] px-5 py-3.5">
          <div>
            <h2 id="color-mixer-title" className="text-sm font-semibold text-[#e6edf3]">
              Змішувач кольорів
            </h2>
            <p className="text-xs text-[#8b949e] mt-0.5">
              Змішай два відтінки та скопіюй точний HEX-код, щоб скинути в чат
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити змішувач"
            className="rounded-md border border-[#2c353f] bg-[#191f25] p-1.5 text-[#8b949e] hover:text-white hover:bg-[#222a32] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-5 max-h-[82vh] overflow-y-auto">
          {/* Base Colors Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-[#8b949e]" htmlFor="mixer-color-a">
                Базовий колір A ({100 - mixRatio}%)
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  id="mixer-color-a"
                  type="color"
                  value={colorA}
                  onChange={(e) => applyColorA(e.target.value)}
                  className="w-10 h-10 rounded border border-[#2c353f] bg-[#0e1113] cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={colorAInput}
                  onChange={(e) => {
                    setColorAInput(e.target.value);
                    const normalized = normalizeHex(e.target.value, '');
                    if (normalized) setColorA(normalized);
                  }}
                  onBlur={() => setColorAInput(colorA)}
                  className="flex-1 rounded-md border border-[#2c353f] bg-[#0e1113] px-3 py-2 text-xs font-mono uppercase text-[#e6edf3] focus:outline-none focus:border-[#d97706]"
                  aria-label="HEX кольору A"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {PRESET_SWATCHES.slice(0, 4).map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    title={p.label}
                    onClick={() => applyColorA(p.hex)}
                    className={`w-5 h-5 rounded border cursor-pointer transition-transform ${
                      colorA === p.hex ? 'border-white scale-110' : 'border-[#2c353f] hover:scale-105'
                    }`}
                    style={{ backgroundColor: p.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-[#8b949e]" htmlFor="mixer-color-b">
                Домішка / Колір B ({mixRatio}%)
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  id="mixer-color-b"
                  type="color"
                  value={colorB}
                  onChange={(e) => applyColorB(e.target.value)}
                  className="w-10 h-10 rounded border border-[#2c353f] bg-[#0e1113] cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={colorBInput}
                  onChange={(e) => {
                    setColorBInput(e.target.value);
                    const normalized = normalizeHex(e.target.value, '');
                    if (normalized) setColorB(normalized);
                  }}
                  onBlur={() => setColorBInput(colorB)}
                  className="flex-1 rounded-md border border-[#2c353f] bg-[#0e1113] px-3 py-2 text-xs font-mono uppercase text-[#e6edf3] focus:outline-none focus:border-[#d97706]"
                  aria-label="HEX кольору B"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {PRESET_SWATCHES.slice(4).map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    title={p.label}
                    onClick={() => applyColorB(p.hex)}
                    className={`w-5 h-5 rounded border cursor-pointer transition-transform ${
                      colorB === p.hex ? 'border-white scale-110' : 'border-[#2c353f] hover:scale-105'
                    }`}
                    style={{ backgroundColor: p.hex }}
                  />
                ))}
                <button
                  type="button"
                  title="Печерний синій (#2563eb)"
                  onClick={() => applyColorB('#2563eb')}
                  className={`w-5 h-5 rounded border cursor-pointer transition-transform ${
                    colorB === '#2563eb' ? 'border-white scale-110' : 'border-[#2c353f] hover:scale-105'
                  }`}
                  style={{ backgroundColor: '#2563eb' }}
                />
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="border-t border-[#20272f] pt-4 flex flex-col gap-3.5">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                <span className="text-[#8b949e]">Пропорція змішування (A → B)</span>
                <span className="font-mono text-[#e6edf3]">
                  {100 - mixRatio}% A · {mixRatio}% B
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={mixRatio}
                onChange={(e) => setMixRatio(Number(e.target.value))}
                className="w-full accent-[#d97706] cursor-pointer"
                aria-label="Пропорція змішування"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                <span className="text-[#8b949e]">Світлість результату</span>
                <span className="font-mono text-[#e6edf3]">
                  {brightnessDelta > 0 ? `+${brightnessDelta}%` : `${brightnessDelta}%`}
                </span>
              </div>
              <input
                type="range"
                min={-60}
                max={60}
                value={brightnessDelta}
                onChange={(e) => setBrightnessDelta(Number(e.target.value))}
                className="w-full accent-[#d97706] cursor-pointer"
                aria-label="Світлість результату"
              />
            </div>

            {/* 5-step transition preview */}
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {gradientSteps.map(({ step, hex }) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setMixRatio(step)}
                  className={`flex flex-col items-center gap-1 rounded border p-1.5 text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                    mixRatio === step
                      ? 'border-[#d97706] bg-[#1c232b] text-white'
                      : 'border-[#242c34] bg-[#0e1113] text-[#8b949e] hover:text-white'
                  }`}
                >
                  <span
                    className="w-full h-5 rounded-sm border border-black/30"
                    style={{ backgroundColor: hex }}
                  />
                  <span>{step}%</span>
                </button>
              ))}
            </div>
          </div>

          {/* Mixed Output + Copy Controls */}
          <div className="border-t border-[#20272f] pt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className="w-16 h-16 rounded-md border border-[#2c353f] shrink-0"
                style={{ backgroundColor: mixedHex }}
              />
              <div className="flex flex-col gap-0.5 tabular-nums">
                <span className="text-base font-mono font-semibold uppercase text-[#e6edf3]">
                  {mixedHex}
                </span>
                <span className="text-xs font-mono text-[#8b949e]">
                  RGB({mixedRgb.join(', ')})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMixRatio(50);
                  setBrightnessDelta(0);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] px-3 py-2 text-xs font-medium text-[#c9d1d9] hover:text-white hover:bg-[#222a32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>50/50</span>
              </button>
              <button
                type="button"
                onClick={() => copyText(mixedHex.toUpperCase(), 'hex')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] px-3 py-2 text-xs font-medium text-[#c9d1d9] hover:text-white hover:bg-[#222a32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'hex' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>HEX скопійовано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Копіювати HEX</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => copyText(buildChatSummary(), 'chat')}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#d97706] hover:bg-[#e58412] px-3.5 py-2 text-xs font-semibold text-[#0e1113] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'chat' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Скопійовано для чату</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Копіювати для чату</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Saved Swatch List for Multi-Color Tuning */}
          <div className="border-t border-[#20272f] pt-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={swatchLabel}
                onChange={(e) => setSwatchLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddSwatch();
                }}
                placeholder="Назва деталі (напр. стебло, тінь, бутон)..."
                className="flex-1 min-w-[200px] rounded-md border border-[#2c353f] bg-[#0e1113] px-3 py-2 text-xs text-[#e6edf3] placeholder:text-[#6e7681] focus:outline-none focus:border-[#d97706]"
              />
              <button
                type="button"
                onClick={handleAddSwatch}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] px-3 py-2 text-xs font-medium text-[#c9d1d9] hover:text-white hover:bg-[#222a32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Додати до списку</span>
              </button>
            </div>

            {savedSwatches.length > 0 && (
              <div className="flex flex-col divide-y divide-[#20272f] rounded-md border border-[#242c34] bg-[#0e1113]">
                {savedSwatches.map((swatch) => (
                  <div
                    key={swatch.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-sm border border-[#2c353f] shrink-0"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="font-medium text-[#e6edf3] truncate">{swatch.label}</span>
                      <span className="font-mono uppercase text-[#d97706] shrink-0">
                        {swatch.hex}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSavedSwatches((prev) => prev.filter((item) => item.id !== swatch.id))
                      }
                      aria-label={`Видалити ${swatch.label}`}
                      className="text-[#8b949e] hover:text-white p-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
