import JSZip from 'jszip';
import type { ModFile } from './projectGenerator';
import { type TextureAsset, pixelsToPngBlob } from './textures';
import { CHARACTER_SKINS, skinDataUrlToUint8Array } from './characterSkins';
import lobotomySoundUrl from '../../custom_assets/Lobotomy.ogg?url';
import downwardsSoundUrl from '../../custom_assets/Downwards.ogg?url';

export async function exportModZip(
  files: ModFile[],
  textures: Record<string, TextureAsset>
): Promise<Blob> {
  const zip = new JSZip();

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  for (const asset of Object.values(textures)) {
    const pngBlob = await pixelsToPngBlob(asset);
    zip.file(asset.path, pngBlob);
  }

  for (const skin of CHARACTER_SKINS) {
    const skinBytes = await skinDataUrlToUint8Array(skin.dataUrl);
    zip.file(skin.zipPath, skinBytes);
  }

  const lobotomyBytes = await skinDataUrlToUint8Array(lobotomySoundUrl);
  zip.file('src/main/resources/assets/mine_cu/sounds/effect/lobotomy.ogg', lobotomyBytes);

  const downwardsBytes = await skinDataUrlToUint8Array(downwardsSoundUrl);
  zip.file('src/main/resources/assets/mine_cu/sounds/music/downwards.ogg', downwardsBytes);

  return zip.generateAsync({ type: 'blob' });
}
