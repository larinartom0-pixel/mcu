import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Check,
  ArrowUpRight,
  Palette,
  Play,
  Pause,
  Music,
  FolderCode,
  Paintbrush,
  Terminal,
} from 'lucide-react';
import { LAYER_ONE_BLOCKS } from './mod/models';
import {
  INITIAL_TEXTURES,
  TextureAsset,
  createInitialTextureMap,
  pixelsToDataUrl,
} from './mod/textures';
import {
  MOD_METADATA,
  generateModProjectFiles,
} from './mod/projectGenerator';
import {
  MOD_AUDIO_TRACKS,
  MOD_MUSIC_TRACKS,
  MOD_SFX_TRACKS,
  ModAudioTrack,
} from './mod/musicData';
import { exportModZip } from './mod/zipExport';
import { MinecraftModelViewer } from './components/MinecraftModelViewer';
import { TextureEditor } from './components/TextureEditor';
import { ProjectFilesExplorer } from './components/ProjectFilesExplorer';
import { GithubGuide } from './components/GithubGuide';
import { BalanceGuide } from './components/BalanceGuide';
import { ColorMixerModal } from './components/ColorMixerModal';
import { ModAudioStudio, computeDistanceAttenuation } from './components/ModAudioStudio';
import { ModWorkbench } from './components/ModWorkbench';
import { LayerOneWorldPreview } from './components/LayerOneWorldPreview';

type ActiveTab = 'viewer' | 'worldgen' | 'audio' | 'workbench' | 'balance' | 'dev';
type DevSubTab = 'textures' | 'files' | 'build';

const NAV_TABS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'viewer', label: '3D Перегляд' },
  { id: 'worldgen', label: 'Генерація Шару 1' },
  { id: 'audio', label: 'Музика' },
  { id: 'workbench', label: 'Крафти й тести' },
  { id: 'balance', label: 'Довідник' },
  { id: 'dev', label: 'Код і текстури' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('viewer');
  const [devSubTab, setDevSubTab] = useState<DevSubTab>('textures');
  const [blockFilter, setBlockFilter] = useState<'all' | 'layer1' | 'lab0'>('all');
  const [selectedBlockId, setSelectedBlockId] = useState<string>(LAYER_ONE_BLOCKS[0].id);
  const [variantByBlock, setVariantByBlock] = useState<Record<string, string>>({
    geotree: 'fruited',
  });
  const [textures, setTextures] = useState<Record<string, TextureAsset>>(() =>
    createInitialTextureMap()
  );
  const [isExporting, setIsExporting] = useState(false);
  const [exportedOnce, setExportedOnce] = useState(false);
  const [isColorMixerOpen, setIsColorMixerOpen] = useState(false);

  // Persistent Audio Player State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef(false);

  const [currentTrack, setCurrentTrack] = useState<ModAudioTrack>(
    MOD_MUSIC_TRACKS[0] ?? MOD_AUDIO_TRACKS[0]
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [loopTrack, setLoopTrack] = useState(false);
  const [autoplayNext, setAutoplayNext] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  const projectFiles = useMemo(() => generateModProjectFiles(), []);

  const ensureAudioAnalyser = useCallback(() => {
    const audioEl = audioRef.current;
    if (!audioEl || sourceConnectedRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = audioCtxRef.current ?? new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const source = ctx.createMediaElementSource(audioEl);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      analyserRef.current = analyser;
      sourceConnectedRef.current = true;
    } catch {
      // Fallback safely to synthetic spectrum if browser restricts Web Audio node capture
    }
  }, []);

  // Sync audio volume, mute, distance attenuation, loop, and playbackRate
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    const attenuation = computeDistanceAttenuation(distanceMeters);
    audioEl.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume * attenuation));
    audioEl.loop = loopTrack;
    audioEl.playbackRate = playbackRate;
  }, [volume, isMuted, distanceMeters, loopTrack, playbackRate]);

  // Switch audio source whenever currentTrack changes
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    setAudioError(null);
    if (audioEl.getAttribute('data-track-id') !== currentTrack.id) {
      audioEl.setAttribute('data-track-id', currentTrack.id);
      audioEl.src = currentTrack.url;
      audioEl.currentTime = 0;
      setCurrentTime(0);
      setDuration(0);
      if (isPlaying) {
        ensureAudioAnalyser();
        audioEl.play().catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setIsPlaying(false);
          setAudioError('Не вдалося запустити цей аудіофайл у браузері.');
        });
      }
    }
  }, [currentTrack, isPlaying, ensureAudioAnalyser]);

  const handleSelectTrack = useCallback(
    (track: ModAudioTrack, autoPlay = true) => {
      setAudioError(null);
      ensureAudioAnalyser();
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      if (track.id === currentTrack.id) {
        const audioEl = audioRef.current;
        if (autoPlay && audioEl && !isPlaying) {
          audioEl
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => {
              setIsPlaying(false);
              setAudioError('Браузер заблокував відтворення або формат не підтримується.');
            });
        }
        return;
      }
      setCurrentTrack(track);
      if (autoPlay) {
        setIsPlaying(true);
      }
    },
    [currentTrack.id, isPlaying, ensureAudioAnalyser]
  );

  const handleTogglePlay = useCallback(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    setAudioError(null);
    if (isPlaying) {
      audioEl.pause();
      setIsPlaying(false);
    } else {
      ensureAudioAnalyser();
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      audioEl
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setAudioError('Не вдалося запустити аудіо — спробуйте інший трек.');
        });
    }
  }, [isPlaying, ensureAudioAnalyser]);

  const handleSeek = useCallback((timeSec: number) => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    audioEl.currentTime = timeSec;
    setCurrentTime(timeSec);
  }, []);

  const handlePrevTrack = useCallback(() => {
    const queue =
      currentTrack.category === 'music' ? MOD_MUSIC_TRACKS : MOD_SFX_TRACKS;
    if (queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = idx < 0 ? 0 : (idx - 1 + queue.length) % queue.length;
    handleSelectTrack(queue[prevIdx], isPlaying);
  }, [currentTrack.category, currentTrack.id, isPlaying, handleSelectTrack]);

  const handleNextTrack = useCallback(() => {
    const queue =
      currentTrack.category === 'music' ? MOD_MUSIC_TRACKS : MOD_SFX_TRACKS;
    if (queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const nextIdx = idx < 0 ? 0 : (idx + 1) % queue.length;
    handleSelectTrack(queue[nextIdx], true);
  }, [currentTrack.category, currentTrack.id, handleSelectTrack]);

  const activeBlock =
    LAYER_ONE_BLOCKS.find((b) => b.id === selectedBlockId) ?? LAYER_ONE_BLOCKS[0];
  const activeVariantId =
    variantByBlock[activeBlock.id] ?? activeBlock.variants[0].id;

  const handleUpdatePixel = (
    textureId: string,
    x: number,
    y: number,
    rgba: [number, number, number, number]
  ) => {
    setTextures((prev) => {
      const current = prev[textureId];
      if (!current) return prev;
      const nextPixels = new Uint8ClampedArray(current.pixels);
      const idx = (y * current.width + x) * 4;
      nextPixels[idx] = rgba[0];
      nextPixels[idx + 1] = rgba[1];
      nextPixels[idx + 2] = rgba[2];
      nextPixels[idx + 3] = rgba[3];
      return {
        ...prev,
        [textureId]: {
          ...current,
          pixels: nextPixels,
        },
      };
    });
  };

  const handleResetTexture = (textureId: string) => {
    const initial = INITIAL_TEXTURES.find((t) => t.id === textureId);
    if (!initial) return;
    setTextures((prev) => ({
      ...prev,
      [textureId]: {
        ...initial,
        pixels: new Uint8ClampedArray(initial.pixels),
      },
    }));
  };

  const handleDownloadZip = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const blob = await exportModZip(projectFiles, textures);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${MOD_METADATA.modId}-fabric-${MOD_METADATA.mcVersion}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportedOnce(true);
      window.setTimeout(() => setExportedOnce(false), 2500);
    } finally {
      setIsExporting(false);
    }
  };

  const getBlockPreviewTexture = (blockId: string): string => {
    if (blockId === 'geotree') return pixelsToDataUrl(textures.geotree_foliage);
    if (blockId === 'pale_lichen_cluster') return pixelsToDataUrl(textures.pale_lichen_cap);
    if (blockId === 'scavenge_crate') return pixelsToDataUrl(textures.scavenge_crate_front);
    if (blockId === 'corroded_grate') return pixelsToDataUrl(textures.corroded_grate);
    if (blockId === 'overgrown_slate') return pixelsToDataUrl(textures.overgrown_slate_side);
    if (blockId === 'cavern_slate') return pixelsToDataUrl(textures.cavern_slate);
    if (blockId === 'cracked_cavern_slate') return pixelsToDataUrl(textures.cracked_cavern_slate);
    if (blockId === 'mossy_bunker_concrete') return pixelsToDataUrl(textures.mossy_bunker_concrete);
    if (blockId === 'rusty_metal_beam') return pixelsToDataUrl(textures.rusty_metal_beam);
    if (blockId === 'cave_spore_bulb') return pixelsToDataUrl(textures.cave_spore_bulb);
    if (blockId === 'rusty_barrel') return pixelsToDataUrl(textures.rusty_barrel_side);
    if (blockId === 'lab_tile') return pixelsToDataUrl(textures.lab_tile);
    if (blockId === 'lab_wall_panel') return pixelsToDataUrl(textures.lab_wall_panel);
    if (blockId === 'lab_dark_floor') return pixelsToDataUrl(textures.lab_dark_floor);
    if (blockId === 'lab_hazard_trim') return pixelsToDataUrl(textures.lab_hazard_trim);
    if (blockId === 'lab_glass') return pixelsToDataUrl(textures.lab_glass);
    if (blockId === 'cracked_lab_glass') return pixelsToDataUrl(textures.cracked_lab_glass);
    if (blockId === 'lab_console') return pixelsToDataUrl(textures.lab_console_front);
    if (blockId === 'lab_ceiling_lamp') return pixelsToDataUrl(textures.lab_lamp_glow);
    if (blockId === 'lab_emergency_light') return pixelsToDataUrl(textures.lab_emergency_glow);
    if (blockId === 'lab_pipe') return pixelsToDataUrl(textures.lab_pipe_side);
    if (blockId === 'containment_barricade') return pixelsToDataUrl(textures.containment_barricade);
    if (blockId === 'vent_duct') return pixelsToDataUrl(textures.vent_duct);
    if (blockId === 'lab_server_rack') return pixelsToDataUrl(textures.lab_server_rack_front);
    if (blockId === 'lab_bio_tube') return pixelsToDataUrl(textures.lab_bio_tube_glass);
    if (blockId === 'lab_wall_monitor') return pixelsToDataUrl(textures.lab_wall_monitor_front);
    if (blockId === 'lab_steel_table') return pixelsToDataUrl(textures.lab_steel_table_top);
    if (blockId === 'mineral_crystal_cluster') return pixelsToDataUrl(textures.mineral_crystal);
    if (blockId === 'overgrown_bunker_panel') return pixelsToDataUrl(textures.overgrown_bunker_panel);
    if (blockId === 'hanging_cables') return pixelsToDataUrl(textures.hanging_cables);
    if (blockId === 'rubble_pile') return pixelsToDataUrl(textures.rubble_pile);
    if (blockId === 'glow_plant') return pixelsToDataUrl(textures.glow_plant);
    if (blockId === 'bear_trap') return pixelsToDataUrl(textures.bear_trap_metal);
    if (blockId === 'jump_pad') return pixelsToDataUrl(textures.jump_pad_top);
    if (blockId === 'cavern_stalagmite') return pixelsToDataUrl(textures.cavern_stalagmite);
    if (blockId === 'rust_grate_trap') return pixelsToDataUrl(textures.rust_grate_trap);
    if (blockId === 'mossy_slate_bricks') return pixelsToDataUrl(textures.mossy_slate_bricks);
    if (blockId === 'cracked_slate_pillar') return pixelsToDataUrl(textures.cracked_slate_pillar_side);
    return pixelsToDataUrl(textures.bunker_concrete);
  };

  const visibleBlocks = useMemo(() => {
    if (blockFilter === 'all') return LAYER_ONE_BLOCKS;
    return LAYER_ONE_BLOCKS.filter((b) => b.layerGroup === blockFilter);
  }, [blockFilter]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0e1113] text-[#e6edf3]">
      {/* Hidden persistent audio engine shared across tabs */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={() => {
          if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) setDuration(audioRef.current.duration || 0);
        }}
        onEnded={() => {
          if (loopTrack) return;
          if (currentTrack.category === 'music' && autoplayNext) {
            handleNextTrack();
          } else {
            setIsPlaying(false);
          }
        }}
        onError={() => {
          setIsPlaying(false);
          setAudioError('Не вдалося завантажити аудіофайл у браузері.');
        }}
      />

      {/* Top Bar: 3 zones on desktop, 2-tier full-width scrollable tabs on mobile */}
      <header className="sticky top-0 z-30 border-b border-[#20272f] bg-[#111518]">
        <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 md:h-14 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-3 gap-y-0 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('viewer')}
            className="order-1 py-3 md:py-0 text-sm sm:text-base font-bold tracking-tight text-[#e6edf3] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mine:CU Forge
          </button>

          {/* Zone 2: Clean Single-line Nav Links (full-width scrollable row on phones) */}
          <nav
            aria-label="Основна навігація"
            className="order-3 md:order-2 w-full md:w-auto flex items-center gap-5 md:gap-6 overflow-x-auto no-scrollbar border-t border-[#1c2229] md:border-t-0 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 md:mx-0 md:px-0"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-2.5 md:py-4 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#e6edf3]'
                      : 'text-[#8b949e] hover:text-[#d0d7de]'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#d97706]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="order-2 md:order-3 flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md bg-[#d97706] hover:bg-[#e58412] disabled:opacity-60 px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-[#0e1113] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exportedOnce ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Завантажено</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExporting ? 'Пакування...' : 'Завантажити .zip'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-5 flex flex-col gap-4 sm:gap-5">
        {/* Clean unboxed spec line + active tools */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-[#1c2229] pb-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-[#8b949e] tabular-nums">
            <span className="text-[#e6edf3] font-medium">Каркас мода Першого шару</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{MOD_METADATA.loader} {MOD_METADATA.mcVersion}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline font-mono">Java {MOD_METADATA.javaVersion}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{MOD_METADATA.modId}</span>
            <span aria-hidden="true">·</span>
            <span>{LAYER_ONE_BLOCKS.length} блоків</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">{projectFiles.length} файлів коду</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isPlaying && activeTab !== 'audio' && (
              <div className="inline-flex items-center gap-2 rounded-md border border-[#2c353f] bg-[#14181c] px-2.5 py-1 text-xs max-w-full">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label="Пауза або продовжити"
                  className="text-[#d97706] hover:text-[#fde68a] cursor-pointer shrink-0"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('audio')}
                  className="inline-flex items-center gap-1.5 text-[#e6edf3] hover:text-white cursor-pointer whitespace-nowrap truncate"
                >
                  <Music className="w-3 h-3 text-[#8b949e] shrink-0" />
                  <span className="truncate">{currentTrack.title}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsColorMixerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2c353f] bg-[#191f25] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#e6edf3] hover:bg-[#222a32] hover:border-[#3c4856] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5 text-[#d97706]" />
              <span>Змішувач кольорів</span>
            </button>
          </div>
        </div>

        {activeTab === 'viewer' && (
          <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-4 sm:gap-5 flex-1 items-stretch">
            {/* Block Selector & Details (below 3D viewport on mobile, left sidebar on desktop) */}
            <aside className="order-2 lg:order-1 flex flex-col gap-4">
              <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-2.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1.5 pt-0.5">
                  <span className="text-xs font-medium text-[#8b949e]">
                    Блоки ({visibleBlocks.length})
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#0e1113] border border-[#20272f]">
                  {(
                    [
                      { id: 'all', label: 'Усі' },
                      { id: 'layer1', label: 'Шар 1' },
                      { id: 'lab0', label: 'Лаб. 0' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setBlockFilter(item.id)}
                      className={`py-1 px-2 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        blockFilter === item.id
                          ? 'bg-[#222931] text-white'
                          : 'text-[#8b949e] hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-1 max-h-[250px] lg:max-h-[340px] overflow-y-auto pr-0.5">
                  {visibleBlocks.map((block) => {
                    const selected = block.id === activeBlock.id;
                    return (
                      <button
                        key={block.id}
                        type="button"
                        onClick={() => setSelectedBlockId(block.id)}
                        className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-md text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#212830] text-white'
                            : 'text-[#aeb7c0] hover:bg-[#1a2026] hover:text-white'
                        }`}
                      >
                        <img
                          src={getBlockPreviewTexture(block.id)}
                          alt={block.nameUk}
                          className="w-8 h-8 rounded-sm border border-[#2c353f] bg-[#0e1113] pixelated shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium truncate">{block.nameUk}</div>
                          <div className="text-[11px] text-[#7d8792] font-mono truncate tabular-nums">
                            {block.id} · {block.renderLayer}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Block Metadata Card */}
              <div className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 flex flex-col gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#e6edf3]">{activeBlock.nameUk}</h2>
                  <p className="text-xs text-[#8b949e] mt-1 leading-relaxed">
                    {activeBlock.roleUk}
                  </p>
                </div>

                <div className="border-t border-[#20272f] pt-3 flex flex-col gap-1.5 text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#8b949e]">Клас Java</span>
                    <span className="font-mono text-[#c9d1d9] truncate">{activeBlock.javaClass}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#8b949e]">Шар рендеру</span>
                    <span className="font-mono text-[#c9d1d9]">{activeBlock.renderLayer}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#8b949e]">Міцність</span>
                    <span className="font-mono text-[#c9d1d9]">{activeBlock.hardness}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#8b949e]">Освітлення</span>
                    <span className="font-mono text-[#c9d1d9]">{activeBlock.lightLevel} / 15</span>
                  </div>
                </div>

                <div className="border-t border-[#20272f] pt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDevSubTab('textures');
                      setActiveTab('dev');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-[#2c353f] bg-[#191f25] px-2.5 py-1.5 text-xs font-medium text-[#c9d1d9] hover:text-white hover:bg-[#222a32] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Змінити текстуру</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDevSubTab('files');
                      setActiveTab('dev');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-[#2c353f] bg-[#191f25] px-2.5 py-1.5 text-xs font-medium text-[#c9d1d9] hover:text-white hover:bg-[#222a32] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Код проєкту</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </aside>

            {/* 3D Viewport (first on mobile, right column on desktop) */}
            <section className="order-1 lg:order-2 h-[360px] sm:h-[460px] lg:h-auto lg:min-h-[620px]">
              <MinecraftModelViewer
                block={activeBlock}
                variantId={activeVariantId}
                onVariantChange={(vId) =>
                  setVariantByBlock((prev) => ({ ...prev, [activeBlock.id]: vId }))
                }
                textures={textures}
              />
            </section>
          </div>
        )}

        {activeTab === 'worldgen' && <LayerOneWorldPreview textures={textures} />}

        {activeTab === 'audio' && (
          <ModAudioStudio
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            isMuted={isMuted}
            loopTrack={loopTrack}
            autoplayNext={autoplayNext}
            playbackRate={playbackRate}
            distanceMeters={distanceMeters}
            audioError={audioError}
            mp3IconUrl={pixelsToDataUrl(textures.audio_cassette)}
            analyserNode={analyserRef.current}
            onSelectTrack={handleSelectTrack}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onPrev={handlePrevTrack}
            onNext={handleNextTrack}
            onVolumeChange={(v) => {
              setIsMuted(false);
              setVolume(v);
            }}
            onToggleMute={() => setIsMuted((m) => !m)}
            onToggleLoop={() => setLoopTrack((l) => !l)}
            onToggleAutoplay={() => setAutoplayNext((a) => !a)}
            onPlaybackRateChange={setPlaybackRate}
            onDistanceChange={setDistanceMeters}
          />
        )}

        {activeTab === 'workbench' && <ModWorkbench textures={textures} />}

        {activeTab === 'balance' && <BalanceGuide textures={textures} />}

        {activeTab === 'dev' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-base font-semibold text-[#e6edf3]">
                  Розробка мода, текстури та збірка
                </h1>
                <p className="text-xs text-[#8b949e] mt-0.5">
                  Редагуй 16×16 піксель-арт, переглядай Java-файли та експортуй готовий проєкт для Gradle / GitHub.
                </p>
              </div>
              <div className="w-full sm:w-auto flex items-center gap-1 p-1 rounded-md bg-[#14181c] border border-[#242c34] overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'textures', label: 'Текстури 16×16', icon: Paintbrush },
                    { id: 'files', label: 'Файли проєкту', icon: FolderCode },
                    { id: 'build', label: 'Збірка на ПК', icon: Terminal },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDevSubTab(item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        devSubTab === item.id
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

            {devSubTab === 'textures' && (
              <TextureEditor
                textures={textures}
                onUpdatePixel={handleUpdatePixel}
                onResetTexture={handleResetTexture}
              />
            )}

            {devSubTab === 'files' && <ProjectFilesExplorer files={projectFiles} />}

            {devSubTab === 'build' && (
              <GithubGuide onDownloadZip={handleDownloadZip} isExporting={isExporting} />
            )}
          </div>
        )}
      </main>

      <ColorMixerModal
        isOpen={isColorMixerOpen}
        onClose={() => setIsColorMixerOpen(false)}
      />
    </div>
  );
}
