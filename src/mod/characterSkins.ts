import duneSkinUrl from '../../custom_assets/Dune.png?inline';
import experimentSkinUrl from '../../custom_assets/Experiment.png?inline';
import milkySkinUrl from '../../custom_assets/Milky.png?inline';

export interface CharacterSkinAsset {
  id: 'dune' | 'experiment' | 'milky';
  name: string;
  codename: string;
  slimArms: boolean;
  descriptionUk: string;
  statsNoteUk: string;
  dataUrl: string;
  zipPath: string;
}

export const CHARACTER_SKINS: CharacterSkinAsset[] = [
  {
    id: 'dune',
    name: 'Dune',
    codename: 'SUBJ-01',
    slimArms: true,
    descriptionUk: 'Пустельний піддослідний зі світло-піщаним хутром і витягнутими очима.',
    statsNoteUk: 'Поки що косметичний скін (базові стати: 20 HP, 20 голоду, 20 спраги).',
    dataUrl: duneSkinUrl,
    zipPath: 'src/main/resources/assets/mine_cu/textures/entity/character/dune.png',
  },
  {
    id: 'experiment',
    name: 'Experiment',
    codename: 'SUBJ-02',
    slimArms: false,
    descriptionUk: 'Темний експериментальний зразок з помаранчевими очима та широкими руками.',
    statsNoteUk: 'Поки що косметичний скін (базові стати: 20 HP, 20 голоду, 20 спраги).',
    dataUrl: experimentSkinUrl,
    zipPath: 'src/main/resources/assets/mine_cu/textures/entity/character/experiment.png',
  },
  {
    id: 'milky',
    name: 'Milky',
    codename: 'SUBJ-03',
    slimArms: true,
    descriptionUk: 'Білий пухнастий піддослідний з яскраво-блакитними очима та вушками.',
    statsNoteUk: 'Поки що косметичний скін (базові стати: 20 HP, 20 голоду, 20 спраги).',
    dataUrl: milkySkinUrl,
    zipPath: 'src/main/resources/assets/mine_cu/textures/entity/character/milky.png',
  },
];

export async function skinDataUrlToUint8Array(url: string): Promise<Uint8Array> {
  if (url.startsWith('data:')) {
    const commaIdx = url.indexOf(',');
    const base64 = commaIdx >= 0 ? url.slice(commaIdx + 1) : url;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  const response = await fetch(url);
  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
}
