import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { generateModProjectFiles } from '../src/mod/projectGenerator';
import { INITIAL_TEXTURES } from '../src/mod/textures';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, 'ascii');
  const lenBytes = Buffer.alloc(4);
  lenBytes.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBytes, Buffer.from(data)]);
  const crcBytes = Buffer.alloc(4);
  crcBytes.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBytes, typeBytes, Buffer.from(data), crcBytes]);
}

function encodeRgbaPng(width: number, height: number, pixels: Uint8ClampedArray): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0 (None)
    for (let x = 0; x < stride; x++) {
      raw[rowStart + 1 + x] = pixels[y * stride + x] ?? 0;
    }
  }

  const compressed = zlib.deflateSync(raw);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function writeFileEnsureDir(filePath: string, content: string | Uint8Array, mode?: number) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
  if (mode !== undefined && process.platform !== 'win32') {
    fs.chmodSync(filePath, mode);
  }
}

function findAudioInCustomAssets(dir: string, baseNameLower: string): string | null {
  if (!fs.existsSync(dir)) return null;
  const exts = ['.ogg', '.mp3', '.wav', '.flac', '.m4a'];
  const entries = fs.readdirSync(dir);
  for (const ext of exts) {
    const match = entries.find((e) => e.toLowerCase() === `${baseNameLower}${ext}`);
    if (match) return path.join(dir, match);
  }
  return null;
}

function installAudioAsOgg(srcPath: string, dstOggPath: string): 'copied' | 'converted' {
  fs.mkdirSync(path.dirname(dstOggPath), { recursive: true });
  if (srcPath.toLowerCase().endsWith('.ogg')) {
    fs.copyFileSync(srcPath, dstOggPath);
    return 'copied';
  }
  execFileSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-i', srcPath, '-vn', '-c:a', 'libvorbis', '-q:a', '5', dstOggPath],
    { stdio: 'inherit' }
  );
  return 'converted';
}

const repoRoot = path.resolve(import.meta.dirname, '..');
const targetArg = process.argv[2] ?? 'dist-mod';
const outDir = path.resolve(repoRoot, targetArg);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const envVersion = process.env.MOD_VERSION?.trim();
const envRepo = process.env.GITHUB_REPOSITORY?.trim();

const modFiles = generateModProjectFiles();
for (const file of modFiles) {
  let content = file.content;
  if (file.path === 'gradle.properties') {
    if (envVersion) {
      content = content.replace(/^mod_version=.*$/m, `mod_version=${envVersion}`);
    }
    if (envRepo) {
      content = content.replace(/^github_repo=.*$/m, `github_repo=${envRepo}`);
    }
  }
  const dest = path.join(outDir, file.path);
  const mode = file.path.endsWith('.sh') ? 0o755 : undefined;
  writeFileEnsureDir(dest, content, mode);
}

for (const asset of INITIAL_TEXTURES) {
  const pngBuffer = encodeRgbaPng(asset.width, asset.height, asset.pixels);
  writeFileEnsureDir(path.join(outDir, asset.path), pngBuffer);
}

const skinCopies: Array<[string, string]> = [
  ['custom_assets/Dune.png', 'src/main/resources/assets/mine_cu/textures/entity/character/dune.png'],
  ['custom_assets/Experiment.png', 'src/main/resources/assets/mine_cu/textures/entity/character/experiment.png'],
  ['custom_assets/Milky.png', 'src/main/resources/assets/mine_cu/textures/entity/character/milky.png'],
];

let copiedSkins = 0;
for (const [srcRel, dstRel] of skinCopies) {
  const srcPath = path.join(repoRoot, srcRel);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing required character skin: ${srcRel}`);
  }
  const dstPath = path.join(outDir, dstRel);
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
  copiedSkins++;
}

let copiedStructures = 0;
const customAssetsDir = path.join(repoRoot, 'custom_assets');
if (fs.existsSync(customAssetsDir)) {
  for (const entry of fs.readdirSync(customAssetsDir)) {
    if (entry.toLowerCase().endsWith('.nbt')) {
      const srcPath = path.join(customAssetsDir, entry);
      const dstPath = path.join(outDir, 'src/main/resources/data/mine_cu/structure', entry);
      fs.mkdirSync(path.dirname(dstPath), { recursive: true });
      fs.copyFileSync(srcPath, dstPath);
      copiedStructures++;
    }
  }
}

let copiedAudio = 0;
const lobotomySrc = findAudioInCustomAssets(customAssetsDir, 'lobotomy');
const hasLobotomy = lobotomySrc !== null;
if (lobotomySrc) {
  installAudioAsOgg(
    lobotomySrc,
    path.join(outDir, 'src/main/resources/assets/mine_cu/sounds/effect/lobotomy.ogg')
  );
  copiedAudio++;
} else {
  console.warn('[mine_cu] Optional audio missing in custom_assets/: Lobotomy.ogg');
}

const musicTracks = ['downwards', 'absolute', 'hydraulics'] as const;
const presentMusicNames: string[] = [];
const missingMusicNames: string[] = [];
for (const track of musicTracks) {
  const src = findAudioInCustomAssets(customAssetsDir, track);
  if (src) {
    const mode = installAudioAsOgg(
      src,
      path.join(outDir, `src/main/resources/assets/mine_cu/sounds/music/${track}.ogg`)
    );
    presentMusicNames.push(`mine_cu:music/${track}`);
    copiedAudio++;
    console.log(`[mine_cu] Music track ${track}: ${mode} from ${path.basename(src)}`);
  } else {
    missingMusicNames.push(track);
  }
}
if (missingMusicNames.length > 0) {
  console.warn(
    `[mine_cu] Music tracks not yet found in custom_assets/ (${missingMusicNames.join(', ')}). Add .ogg/.mp3 there for Layer 0 & Layer 1.`
  );
}

// Keep sounds.json synced with the audio files actually bundled in this export
const soundsJsonPath = path.join(outDir, 'src/main/resources/assets/mine_cu/sounds.json');
const soundsJson: Record<string, unknown> = {};
if (hasLobotomy) {
  soundsJson['effect.afterimage_lobotomy'] = {
    subtitle: 'subtitles.mine_cu.afterimage_lobotomy',
    sounds: [{ name: 'mine_cu:effect/lobotomy', stream: false }],
  };
}
soundsJson['music.layers'] = {
  sounds: presentMusicNames.map((name) => ({ name, stream: true })),
};
for (const track of musicTracks) {
  const trackRes = `mine_cu:music/${track}`;
  if (presentMusicNames.includes(trackRes)) {
    soundsJson[`music.${track}`] = {
      sounds: [{ name: trackRes, stream: true }],
    };
  }
}
writeFileEnsureDir(soundsJsonPath, JSON.stringify(soundsJson, null, 2));

console.log(
  `[mine_cu] Exported ${modFiles.length} generated files, ${INITIAL_TEXTURES.length} PNG textures, ${copiedSkins} character skins, ${copiedStructures} .nbt structures, and ${copiedAudio} audio files to ${path.relative(repoRoot, outDir) || '.'}`
);

