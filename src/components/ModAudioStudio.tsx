import React, { useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Repeat,
  ListMusic,
  Disc3,
  Radio,
  Volume1,
} from 'lucide-react';
import {
  MOD_MUSIC_TRACKS,
  MOD_SFX_TRACKS,
  MP3_VANILLA_CATALOG,
  ModAudioTrack,
} from '../mod/musicData';

interface ModAudioStudioProps {
  currentTrack: ModAudioTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  loopTrack: boolean;
  autoplayNext: boolean;
  playbackRate: number;
  distanceMeters: number;
  audioError: string | null;
  mp3IconUrl: string;
  analyserNode: AnalyserNode | null;
  onSelectTrack: (track: ModAudioTrack, autoPlay?: boolean) => void;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleLoop: () => void;
  onToggleAutoplay: () => void;
  onPlaybackRateChange: (rate: number) => void;
  onDistanceChange: (meters: number) => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function computeDistanceAttenuation(distanceMeters: number): number {
  if (distanceMeters >= 28) return 0;
  if (distanceMeters <= 0) return 1;
  const norm = 1 - distanceMeters / 28;
  return Math.max(0, Math.min(1, norm * norm));
}

export const ModAudioStudio: React.FC<ModAudioStudioProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  loopTrack,
  autoplayNext,
  playbackRate,
  distanceMeters,
  audioError,
  mp3IconUrl,
  analyserNode,
  onSelectTrack,
  onTogglePlay,
  onSeek,
  onPrev,
  onNext,
  onVolumeChange,
  onToggleMute,
  onToggleLoop,
  onToggleAutoplay,
  onPlaybackRateChange,
  onDistanceChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const distanceFactor = computeDistanceAttenuation(distanceMeters);
  const effectivePercent = isMuted ? 0 : Math.round(volume * distanceFactor * 100);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const dataArray = analyserNode
      ? new Uint8Array(analyserNode.frequencyBinCount)
      : null;

    const drawFrame = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = '#0b0e11';
      ctx.fillRect(0, 0, w, h);

      // Baseline grid line
      ctx.fillStyle = '#1c232b';
      ctx.fillRect(0, h - 1, w, 1);

      const barCount = 48;
      const gap = 3;
      const barWidth = Math.max(2, Math.floor((w - gap * (barCount - 1)) / barCount));

      if (analyserNode && dataArray && isPlaying) {
        analyserNode.getByteFrequencyData(dataArray);
      }

      for (let i = 0; i < barCount; i++) {
        let level = 0.08;
        if (isPlaying) {
          if (dataArray && analyserNode) {
            const binIndex = Math.min(
              dataArray.length - 1,
              Math.floor((i / barCount) * (dataArray.length * 0.65))
            );
            level = Math.max(0.08, (dataArray[binIndex] / 255) * Math.max(0.15, distanceFactor));
          } else {
            const wave =
              0.38 +
              0.32 * Math.sin(now * 0.004 + i * 0.45) +
              0.2 * Math.cos(now * 0.0023 - i * 0.28);
            level = Math.max(0.1, wave * Math.max(0.15, distanceFactor));
          }
        } else {
          level = 0.07 + 0.04 * Math.sin(i * 0.5);
        }

        const barH = Math.max(3, Math.round(level * (h - 10)));
        const x = i * (barWidth + gap);
        const y = h - barH - 2;

        ctx.fillStyle =
          currentTrack.category === 'effect'
            ? level > 0.6
              ? '#ef4444'
              : '#b91c1c'
            : level > 0.62
              ? '#f59e0b'
              : '#b45309';
        ctx.fillRect(x, y, barWidth, barH);
      }

      if (isPlaying && !prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());
    if (isPlaying && !prefersReducedMotion) {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [analyserNode, isPlaying, currentTrack.category, distanceFactor, currentTime]);

  const progressMax = duration > 0 ? duration : 100;
  const progressVal = duration > 0 ? Math.min(currentTime, duration) : 0;
  const activeQueue =
    currentTrack.category === 'music' ? MOD_MUSIC_TRACKS : MOD_SFX_TRACKS;
  const canSkipQueue = activeQueue.length > 1;

  return (
    <div className="flex flex-col gap-5">
      {/* Main Studio Grid: Active Deck + Playlist */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4 sm:gap-5 items-stretch">
        {/* Left: Primary Audio Player Deck */}
        <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 sm:p-5 flex flex-col justify-between gap-4 sm:gap-5">
          <div className="flex flex-col gap-3.5 sm:gap-4">
            {/* Header metadata without pills */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 sm:gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-md border border-[#2c353f] bg-[#0e1113] flex items-center justify-center shrink-0">
                  <img
                    src={mp3IconUrl}
                    alt="МП3-плеєр Mine:CU"
                    className="w-8 h-8 sm:w-9 sm:h-9 pixelated"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs text-[#8b949e] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{currentTrack.categoryLabelUk}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{currentTrack.fileName}</span>
                  </div>
                  <h1 className="text-lg sm:text-xl font-semibold text-[#e6edf3] truncate mt-0.5">
                    {currentTrack.title}
                  </h1>
                  <div className="text-xs text-[#9aa5b1] truncate">
                    {currentTrack.subtitleUk}
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right shrink-0 tabular-nums">
                <div className="text-xs font-mono text-[#d97706] break-all sm:break-normal">
                  {currentTrack.soundId}
                </div>
                <div className="text-[11px] text-[#8b949e] mt-0.5">
                  {currentTrack.wherePlaysUk}
                </div>
              </div>
            </div>

            <p className="text-xs text-[#9aa5b1] leading-relaxed">
              {currentTrack.descriptionUk}
            </p>

            {/* Live Spectrum Canvas */}
            <div className="rounded-md border border-[#20272f] bg-[#0b0e11] p-3 flex flex-col gap-2">
              <canvas
                ref={canvasRef}
                width={620}
                height={96}
                className="w-full h-24 rounded-sm block"
                aria-label="Спектр звуку"
              />
              {/* Seek Slider */}
              <div className="flex items-center gap-3 pt-1 tabular-nums">
                <span className="text-[11px] font-mono text-[#c9d1d9] w-10 shrink-0">
                  {formatTime(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={progressMax}
                  step={0.1}
                  value={progressVal}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  aria-label="Позиція відтворення"
                  className="flex-1 accent-[#d97706] cursor-pointer"
                />
                <span className="text-[11px] font-mono text-[#8b949e] w-10 text-right shrink-0">
                  {formatTime(duration)}
                </span>
              </div>
            </div>

            {audioError && (
              <div className="rounded-md border border-[#5c2626] bg-[#1e1214] px-3 py-2 text-xs text-[#f87171]">
                {audioError}
              </div>
            )}
          </div>

          {/* Transport Controls + Volume + Distance Simulator */}
          <div className="flex flex-col gap-4 border-t border-[#20272f] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Primary transport buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onPrev}
                  disabled={!canSkipQueue}
                  aria-label="Попередній трек у поточній черзі"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#2c353f] bg-[#191f25] text-[#c9d1d9] hover:text-white hover:bg-[#222a32] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="inline-flex items-center gap-2 rounded-md bg-[#d97706] hover:bg-[#e58412] px-4 py-2 text-xs font-semibold text-[#0e1113] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Пауза</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Відтворити</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  disabled={!canSkipQueue}
                  aria-label="Наступний трек у поточній черзі"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#2c353f] bg-[#191f25] text-[#c9d1d9] hover:text-white hover:bg-[#222a32] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              {/* Mode toggles & playback speed */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleLoop}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    loopTrack
                      ? 'border-[#d97706] bg-[#241b10] text-[#fde68a]'
                      : 'border-[#2c353f] bg-[#191f25] text-[#9aa5b1] hover:text-white'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>Повтор</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleAutoplay}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    autoplayNext
                      ? 'border-[#d97706] bg-[#241b10] text-[#fde68a]'
                      : 'border-[#2c353f] bg-[#191f25] text-[#9aa5b1] hover:text-white'
                  }`}
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  <span>Автоперехід</span>
                </button>

                <div className="flex items-center rounded-md border border-[#2c353f] bg-[#0e1113] p-0.5 tabular-nums">
                  {[0.75, 1, 1.25].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => onPlaybackRateChange(rate)}
                      className={`px-2 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer ${
                        playbackRate === rate
                          ? 'bg-[#222931] text-white'
                          : 'text-[#8b949e] hover:text-white'
                      }`}
                    >
                      {rate}×
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Volume + 28m MP3 Radius Simulator */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-[#20272f]">
              <div className="flex flex-col gap-1.5 pt-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[#8b949e]">Гучність плеєра</span>
                  <span className="font-mono text-[#e6edf3]">
                    {isMuted ? 'Вимкнено' : `${Math.round(volume * 100)}%`}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'Увімкнути звук' : 'Вимкнути звук'}
                    className="p-1.5 rounded border border-[#2c353f] bg-[#191f25] text-[#c9d1d9] hover:text-white cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => onVolumeChange(Number(e.target.value))}
                    aria-label="Гучність"
                    className="flex-1 accent-[#d97706] cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5 pt-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[#8b949e] inline-flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-[#5cc8f5]" />
                    <span>Відстань до МП3-плеєра</span>
                  </span>
                  <span className="font-mono text-[#5cc8f5]">
                    {distanceMeters} м · {effectivePercent}% гучн.
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={28}
                  step={1}
                  value={distanceMeters}
                  onChange={(e) => onDistanceChange(Number(e.target.value))}
                  aria-label="Симуляція радіусу 28 блоків"
                  className="w-full accent-[#5cc8f5] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Right: Separate Music Queue & Sound Effects Queue */}
        <aside className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 sm:p-5 flex flex-col gap-5">
          {/* Music Queue */}
          <div className="flex flex-col gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#e6edf3]">
                Черга музики ({MOD_MUSIC_TRACKS.length})
              </h2>
              <p className="text-xs text-[#8b949e] mt-0.5">
                Автоперехід і перемикання працюють лише між цими треками.
              </p>
            </div>

            <div className="flex flex-col divide-y divide-[#20272f] border-t border-b border-[#20272f]">
              {MOD_MUSIC_TRACKS.map((track, idx) => {
                const selected = track.id === currentTrack.id;
                const playingThis = selected && isPlaying;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      if (selected) {
                        onTogglePlay();
                      } else {
                        onSelectTrack(track, true);
                      }
                    }}
                    className={`w-full py-3 px-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      selected ? 'bg-[#1c232b]' : 'hover:bg-[#191f25]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded border border-[#2c353f] bg-[#0e1113] flex items-center justify-center text-xs font-mono text-[#d97706] shrink-0">
                        {playingThis ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#e6edf3] truncate">
                          0{idx + 1}. {track.title}
                        </div>
                        <div className="text-[11px] text-[#8b949e] truncate mt-0.5">
                          {track.categoryLabelUk} · {track.fileName}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[#8b949e] shrink-0">
                      {playingThis ? 'Грає' : selected ? 'Обрано' : 'Слухати'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Separate Sound Effects Queue */}
          <div className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#e6edf3] flex items-center gap-1.5">
                  <Volume1 className="w-4 h-4 text-[#ef4444]" />
                  <span>Звуки та ефекти ({MOD_SFX_TRACKS.length})</span>
                </h2>
                <p className="text-xs text-[#8b949e] mt-0.5">
                  Окрема черга: не вмикається сама після музики.
                </p>
              </div>
            </div>

            <div className="flex flex-col divide-y divide-[#20272f] border-t border-b border-[#20272f]">
              {MOD_SFX_TRACKS.map((track, idx) => {
                const selected = track.id === currentTrack.id;
                const playingThis = selected && isPlaying;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      if (selected) {
                        onTogglePlay();
                      } else {
                        onSelectTrack(track, true);
                      }
                    }}
                    className={`w-full py-3 px-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      selected ? 'bg-[#221719]' : 'hover:bg-[#191f25]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded border border-[#4a2626] bg-[#0e1113] flex items-center justify-center text-xs font-mono text-[#ef4444] shrink-0">
                        {playingThis ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#e6edf3] truncate">
                          0{idx + 1}. {track.title}
                        </div>
                        <div className="text-[11px] text-[#8b949e] truncate mt-0.5">
                          {track.categoryLabelUk} · {track.fileName}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[#8b949e] shrink-0">
                      {playingThis ? 'Грає' : selected ? 'Обрано' : 'Прослухати'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MP3 Player In-Game Feature Summary */}
          <div className="text-xs text-[#9aa5b1] leading-relaxed pt-1 flex flex-col gap-1.5">
            <div className="font-medium text-[#e6edf3]">
              Як працює МП3-плеєр у Mine:CU
            </div>
            <p className="text-[11px] text-[#8b949e]">
              Предмет <span className="font-mono text-[#c9d1d9]">mine_cu:audio_cassette</span> має нескінченний заряд. По ПКМ відкривається меню з 7-секундним локальним прев’ю треку та запуском трансляції на 28 блоків для всіх гравців поруч.
            </p>
          </div>
        </aside>
      </div>

      {/* Bottom: Full MP3 Player In-Game Catalog (Mod + Minecraft tracks) */}
      <section className="rounded-lg border border-[#242c34] bg-[#14181c] p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#e6edf3]">
            <Disc3 className="w-4 h-4 text-[#d97706]" />
            <span>Повний каталог вбудованого МП3-плеєра (14 треків)</span>
          </div>
          <span className="text-xs text-[#8b949e] tabular-nums">
            3 власні треки мода · 11 треків і платівок Minecraft
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {MOD_MUSIC_TRACKS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTrack(t, true)}
              className="rounded-md border border-[#2c353f] bg-[#0e1113] hover:border-[#d97706] px-3 py-2.5 text-left transition-colors cursor-pointer"
            >
              <div className="text-xs font-medium text-[#e6edf3] truncate">
                {t.title} (Mine:CU)
              </div>
              <div className="text-[11px] font-mono text-[#d97706] truncate mt-0.5">
                {t.soundId} · доступно тут
              </div>
            </button>
          ))}
          {MP3_VANILLA_CATALOG.map((item) => (
            <div
              key={item.id}
              className="rounded-md border border-[#20272f] bg-[#0e1113] px-3 py-2.5"
            >
              <div className="text-xs font-medium text-[#c9d1d9] truncate">
                {item.title}
              </div>
              <div className="text-[11px] font-mono text-[#7d8792] truncate mt-0.5">
                {item.source}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
