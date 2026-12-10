import React, { useMemo, useState } from 'react';
import { Download, Eraser, Paintbrush, Pipette, RotateCcw } from 'lucide-react';
import { TextureAsset, pixelsToDataUrl, pixelsToPngBlob } from '../mod/textures';

interface TextureEditorProps {
  textures: Record<string, TextureAsset>;
  onUpdatePixel: (textureId: string, x: number, y: number, rgba: [number, number, number, number]) => void;
  onResetTexture: (textureId: string) => void;
}

const QUICK_PALETTE = [
  '#1b2413',
  '#2f3f21',
  '#495e36',
  '#8a7254',
  '#3b2c21',
  '#d63d2e',
  '#f26b4f',
  '#4fa694',
  '#78e3c5',
  '#3a4046',
  '#7a4528',
  '#e08e26',
  '#5c6165',
  '#252a31',
  '#dbd5c7',
];

function rgbaToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export const TextureEditor: React.FC<TextureEditorProps> = ({
  textures,
  onUpdatePixel,
  onResetTexture,
}) => {
  const textureList = useMemo(() => Object.values(textures), [textures]);
  const [selectedId, setSelectedId] = useState<string>(textureList[0]?.id ?? 'thorny_bush_leaves');
  const [tool, setTool] = useState<'brush' | 'eraser' | 'eyedropper'>('brush');
  const [brushColor, setBrushColor] = useState<string>('#d63d2e');
  const [isDrawing, setIsDrawing] = useState(false);

  const activeTexture = textures[selectedId] ?? textureList[0];
  const previewUrl = useMemo(() => (activeTexture ? pixelsToDataUrl(activeTexture) : ''), [activeTexture]);

  const handleCellAction = (x: number, y: number) => {
    if (!activeTexture) return;
    const idx = (y * activeTexture.width + x) * 4;
    if (tool === 'eyedropper') {
      const a = activeTexture.pixels[idx + 3];
      if (a > 0) {
        setBrushColor(
          rgbaToHex(
            activeTexture.pixels[idx],
            activeTexture.pixels[idx + 1],
            activeTexture.pixels[idx + 2]
          )
        );
      }
      setTool('brush');
      return;
    }
    if (tool === 'eraser') {
      onUpdatePixel(activeTexture.id, x, y, [0, 0, 0, 0]);
      return;
    }
    const [r, g, b] = hexToRgb(brushColor);
    onUpdatePixel(activeTexture.id, x, y, [r, g, b, 255]);
  };

  const handleDownloadSinglePng = async () => {
    if (!activeTexture) return;
    const blob = await pixelsToPngBlob(activeTexture);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTexture.id}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeTexture) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4 sm:gap-6 min-h-[560px]">
      {/* Texture selector sidebar */}
      <aside className="rounded-lg border border-[#242c34] bg-[#14181c] p-3 flex flex-col gap-1 max-h-[230px] lg:max-h-[640px] overflow-y-auto">
        <div className="px-2 py-1.5 text-xs font-medium text-[#8b949e]">
          Текстури ({textureList.length})
        </div>
        {textureList.map((tex) => {
          const isSelected = tex.id === activeTexture.id;
          return (
            <button
              key={tex.id}
              type="button"
              onClick={() => setSelectedId(tex.id)}
              className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#212830] text-white'
                  : 'text-[#aeb7c0] hover:bg-[#1b2128] hover:text-white'
              }`}
            >
              <img
                src={pixelsToDataUrl(tex)}
                alt={tex.label}
                className="w-7 h-7 rounded-sm border border-[#2c353f] bg-[#0e1113] pixelated shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-medium truncate">{tex.label}</div>
                <div className="text-[11px] text-[#7d8792] font-mono truncate">{tex.id}.png</div>
              </div>
            </button>
          );
        })}
      </aside>

      {/* Main 16x16 Pixel Canvas & Palette */}
      <section
        className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 sm:p-6 flex flex-col gap-5 sm:gap-6"
        onMouseUp={() => setIsDrawing(false)}
        onMouseLeave={() => setIsDrawing(false)}
        onPointerUp={() => setIsDrawing(false)}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-[#222a32] pb-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#e6edf3]">{activeTexture.label}</h2>
            <p className="text-xs text-[#8b949e] font-mono mt-0.5 break-all">{activeTexture.path}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onResetTexture(activeTexture.id)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] px-3 py-1.5 text-xs font-medium text-[#c9d1d9] hover:bg-[#222a32] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Скинути</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSinglePng}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] px-3 py-1.5 text-xs font-medium text-[#c9d1d9] hover:bg-[#222a32] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Завантажити PNG</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6 sm:gap-8 items-start">
          {/* Pixel Grid */}
          <div
            className="grid border border-[#2f3944] bg-[#0c0f12] select-none w-full max-w-[340px] sm:w-[352px] sm:max-w-none aspect-square mx-auto md:mx-0 shrink-0 touch-none"
            style={{ gridTemplateColumns: `repeat(${activeTexture.width}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: activeTexture.width * activeTexture.height }).map((_, i) => {
              const x = i % activeTexture.width;
              const y = Math.floor(i / activeTexture.width);
              const idx = i * 4;
              const r = activeTexture.pixels[idx];
              const g = activeTexture.pixels[idx + 1];
              const b = activeTexture.pixels[idx + 2];
              const a = activeTexture.pixels[idx + 3];
              const checker = (x + y) % 2 === 0 ? '#12161a' : '#171c21';
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Піксель ${x}, ${y}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setIsDrawing(true);
                    handleCellAction(x, y);
                  }}
                  onMouseEnter={() => {
                    if (isDrawing) handleCellAction(x, y);
                  }}
                  className="w-full h-full border-[0.5px] border-white/[0.04] cursor-crosshair focus:outline-none"
                  style={{
                    backgroundColor: a === 0 ? checker : `rgba(${r}, ${g}, ${b}, ${a / 255})`,
                  }}
                />
              );
            })}
          </div>

          {/* Tools & Live Preview */}
          <div className="flex flex-col gap-6">
            <div>
              <div className="text-xs font-medium text-[#8b949e] mb-2">Інструменти</div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTool('brush')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tool === 'brush'
                      ? 'bg-[#d97706] border-[#d97706] text-[#0e1113]'
                      : 'bg-[#191f25] border-[#2c353f] text-[#c9d1d9] hover:text-white'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  <span>Пензель</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('eraser')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tool === 'eraser'
                      ? 'bg-[#d97706] border-[#d97706] text-[#0e1113]'
                      : 'bg-[#191f25] border-[#2c353f] text-[#c9d1d9] hover:text-white'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Гумка (прозорість)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('eyedropper')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tool === 'eyedropper'
                      ? 'bg-[#d97706] border-[#d97706] text-[#0e1113]'
                      : 'bg-[#191f25] border-[#2c353f] text-[#c9d1d9] hover:text-white'
                  }`}
                >
                  <Pipette className="w-3.5 h-3.5" />
                  <span>Піпетка</span>
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#8b949e] mb-2">Колір та палітра Першого шару</div>
              <div className="flex items-center gap-3 mb-3">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => {
                    setBrushColor(e.target.value);
                    setTool('brush');
                  }}
                  aria-label="Обрати колір"
                  className="w-9 h-9 rounded border border-[#2c353f] bg-[#0e1113] cursor-pointer"
                />
                <span className="text-xs font-mono text-[#c9d1d9] uppercase">{brushColor}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-w-sm">
                {QUICK_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Колір ${hex}`}
                    onClick={() => {
                      setBrushColor(hex);
                      setTool('brush');
                    }}
                    className={`w-6 h-6 rounded border cursor-pointer transition-transform ${
                      brushColor.toLowerCase() === hex.toLowerCase() && tool === 'brush'
                        ? 'border-white scale-110'
                        : 'border-[#2c353f] hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="border-t border-[#222a32] pt-4 flex items-center gap-6">
              <div>
                <div className="text-xs text-[#8b949e] mb-1.5">Масштаб 4× (64×64)</div>
                <img
                  src={previewUrl}
                  alt={activeTexture.label}
                  className="w-16 h-16 border border-[#2c353f] bg-[#0e1113] pixelated rounded"
                />
              </div>
              <p className="text-xs text-[#8b949e] leading-relaxed max-w-xs">
                Усі правки миттєво відображаються у вкладці «3D Перегляд» і автоматично потраплять у фінальний `.zip` архів мода.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
