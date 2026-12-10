import downwardsUrl from '../../custom_assets/Downwards.ogg?url';
import absoluteUrl from '../../custom_assets/Absolute.mp3?url';
import hydraulicsUrl from '../../custom_assets/Hydraulics.mp3?url';
import lobotomyUrl from '../../custom_assets/Lobotomy.ogg?url';

export interface ModAudioTrack {
  id: string;
  title: string;
  subtitleUk: string;
  soundId: string;
  mp3CatalogId?: string;
  category: 'music' | 'effect';
  categoryLabelUk: string;
  wherePlaysUk: string;
  descriptionUk: string;
  url: string;
  fileName: string;
}

export const MOD_AUDIO_TRACKS: ModAudioTrack[] = [
  {
    id: 'mod_downwards',
    title: 'Downwards',
    subtitleUk: 'Mine:CU — Саундтрек глибин',
    soundId: 'mine_cu:music.downwards',
    mp3CatalogId: 'mod_downwards',
    category: 'music',
    categoryLabelUk: 'Саундтрек · Шар 0 / 1',
    wherePlaysUk: 'Шар 0, Перший шар, МП3-плеєр',
    descriptionUk:
      'Основна підземна тема мода. Грає автоматично у вимірах Шару 0 та Шару 1 замість ванільної музики та доступна у МП3-плеєрі.',
    url: downwardsUrl,
    fileName: 'Downwards.ogg',
  },
  {
    id: 'mod_absolute',
    title: 'Absolute',
    subtitleUk: 'Mine:CU — Атмосферний дрон',
    soundId: 'mine_cu:music.absolute',
    mp3CatalogId: 'mod_absolute',
    category: 'music',
    categoryLabelUk: 'Саундтрек · Шар 0 / 1',
    wherePlaysUk: 'Шар 0, Перший шар, МП3-плеєр',
    descriptionUk:
      'Холодна темна композиція для довгих переходів у сланцевих печерах Першого шару. Працює в пулі музики виміру та в МП3-плеєрі.',
    url: absoluteUrl,
    fileName: 'Absolute.mp3',
  },
  {
    id: 'mod_hydraulics',
    title: 'Hydraulics',
    subtitleUk: 'Mine:CU — Індустріальний пульс',
    soundId: 'mine_cu:music.hydraulics',
    mp3CatalogId: 'mod_hydraulics',
    category: 'music',
    categoryLabelUk: 'Саундтрек · Лабораторія / Шар 1',
    wherePlaysUk: 'Шар 0, Перший шар, МП3-плеєр',
    descriptionUk:
      'Механічне звучання покинутого комплексу та бункерних систем живлення. Додається до пулу фонової музики й МП3-плеєра.',
    url: hydraulicsUrl,
    fileName: 'Hydraulics.mp3',
  },
  {
    id: 'effect_lobotomy',
    title: 'Контузія зору (Lobotomy)',
    subtitleUk: 'Mine:CU — Акустичний ефект травми голови',
    soundId: 'mine_cu:effect.lobotomy',
    category: 'effect',
    categoryLabelUk: 'Звуковий ефект · Травма',
    wherePlaysUk: 'Прок при травмі голови (≤50% HP)',
    descriptionUk:
      'Спрацьовує разом з ефектом «Контузія зору», коли HP голови падає нижче 50%. У грі на час контузії різко приглушує всі інші звуки й музику.',
    url: lobotomyUrl,
    fileName: 'Lobotomy.ogg',
  },
];

export const MOD_MUSIC_TRACKS: ModAudioTrack[] = MOD_AUDIO_TRACKS.filter(
  (track) => track.category === 'music'
);

export const MOD_SFX_TRACKS: ModAudioTrack[] = MOD_AUDIO_TRACKS.filter(
  (track) => track.category === 'effect'
);

export const MP3_VANILLA_CATALOG: Array<{ id: string; title: string; source: string }> = [
  { id: 'mc_game', title: 'Minecraft — Overworld', source: 'minecraft:music.game' },
  { id: 'mc_caves', title: 'Minecraft — Dripstone Caves', source: 'minecraft:music.overworld.dripstone_caves' },
  { id: 'mc_cat', title: 'C418 — Cat', source: 'minecraft:music_disc.cat' },
  { id: 'mc_blocks', title: 'C418 — Blocks', source: 'minecraft:music_disc.blocks' },
  { id: 'mc_stal', title: 'C418 — Stal', source: 'minecraft:music_disc.stal' },
  { id: 'mc_wait', title: 'C418 — Wait', source: 'minecraft:music_disc.wait' },
  { id: 'mc_pigstep', title: 'Lena Raine — Pigstep', source: 'minecraft:music_disc.pigstep' },
  { id: 'mc_otherside', title: 'Lena Raine — Otherside', source: 'minecraft:music_disc.otherside' },
  { id: 'mc_relic', title: 'Aaron Cherof — Relic', source: 'minecraft:music_disc.relic' },
  { id: 'mc_creator', title: 'Lena Raine — Creator', source: 'minecraft:music_disc.creator' },
  { id: 'mc_precipice', title: 'Aaron Cherof — Precipice', source: 'minecraft:music_disc.precipice' },
];
