export interface CraftingSlotItem {
  id: string;
  labelUk: string;
  textureId?: string;
  vanillaKind?: 'stick' | 'leather';
}

export interface ModRecipeEntry {
  id: string;
  titleUk: string;
  typeUk: string;
  outputId: string;
  outputNameUk: string;
  outputTextureId: string;
  outputCount: number;
  statsSummaryUk: string;
  descriptionUk: string;
  grid: Array<CraftingSlotItem | null>; // 9 slots (row-major 3x3)
}

export interface ModBlockDropEntry {
  blockId: string;
  blockNameUk: string;
  blockTextureId: string;
  dropId: string;
  dropNameUk: string;
  dropTextureId: string;
  countRangeUk: string;
  methodUk: string;
  notesUk: string;
}

const STICK: CraftingSlotItem = {
  id: 'minecraft:stick',
  labelUk: 'Палка',
  vanillaKind: 'stick',
};

const LEATHER: CraftingSlotItem = {
  id: 'minecraft:leather',
  labelUk: 'Шкіра',
  vanillaKind: 'leather',
};

const CLOTH: CraftingSlotItem = {
  id: 'mine_cu:cloth',
  labelUk: 'Тканина',
  textureId: 'cloth',
};

const CRUDE_BANDAGE: CraftingSlotItem = {
  id: 'mine_cu:crude_bandage',
  labelUk: 'Грубий бинт',
  textureId: 'crude_bandage',
};

const COPPER_COIL: CraftingSlotItem = {
  id: 'mine_cu:copper_coil',
  labelUk: 'Обмотка дроту',
  textureId: 'copper_coil',
};

const SLATE_SHARD: CraftingSlotItem = {
  id: 'mine_cu:slate_shard',
  labelUk: 'Уламок сланцю',
  textureId: 'slate_shard',
};

const STEEL_PLATE: CraftingSlotItem = {
  id: 'mine_cu:steel_plate',
  labelUk: 'Пластина сталі',
  textureId: 'steel_plate',
};

const GEAR: CraftingSlotItem = {
  id: 'mine_cu:gear',
  labelUk: 'Шестерня',
  textureId: 'gear',
};

const SCRAP_METAL: CraftingSlotItem = {
  id: 'mine_cu:scrap_metal',
  labelUk: 'Металолом',
  textureId: 'scrap_metal',
};

const GEOFRUIT: CraftingSlotItem = {
  id: 'mine_cu:geofruit',
  labelUk: 'Гео-фрукт',
  textureId: 'geofruit',
};

const GLOW_PLANT_FRUIT: CraftingSlotItem = {
  id: 'mine_cu:glow_plant_fruit',
  labelUk: 'Світний фрукт',
  textureId: 'glow_plant_fruit',
};

const SPORE_SAMPLE: CraftingSlotItem = {
  id: 'mine_cu:spore_sample',
  labelUk: 'Спора печери',
  textureId: 'spore_sample',
};

export const MOD_CRAFTING_RECIPES: ModRecipeEntry[] = [
  {
    id: 'crude_bandage',
    titleUk: 'Грубий бинт',
    typeUk: 'Без форми (працює і в 2×2)',
    outputId: 'mine_cu:crude_bandage',
    outputNameUk: 'Грубий бинт',
    outputTextureId: 'crude_bandage',
    outputCount: 1,
    statsSummaryUk: 'Міцність 100 · -10..-46 за рану · Макс. стак 1',
    descriptionUk:
      'Основний перев’язувальний засіб. У міні-грі ПКМ дозволяє перебинтувати будь-яку з 6 частин тіла та зупинити кровотечу.',
    grid: [
      CLOTH, CLOTH, CLOTH,
      null, null, null,
      null, null, null,
    ],
  },
  {
    id: 'leather_bandage',
    titleUk: 'Шкіряний бинт',
    typeUk: 'Без форми (працює і в 2×2)',
    outputId: 'mine_cu:leather_bandage',
    outputNameUk: 'Шкіряний бинт',
    outputTextureId: 'leather_bandage',
    outputCount: 1,
    statsSummaryUk: 'Міцність 50 · +40% обертів · +25% знос',
    descriptionUk:
      'Замінник з грубої шкіри: видається 2× на старті в капсулі. Бинтується повільніше й зношується швидше, але рятує без тканини.',
    grid: [
      LEATHER, LEATHER, LEATHER,
      null, null, null,
      null, null, null,
    ],
  },
  {
    id: 'improvised_splint_cloth',
    titleUk: 'Саморобна шина (з тканини)',
    typeUk: 'Без форми (працює і в 2×2)',
    outputId: 'mine_cu:improvised_splint',
    outputNameUk: 'Саморобна шина',
    outputTextureId: 'improvised_splint',
    outputCount: 1,
    statsSummaryUk: 'Лікує ≤3 хв миттєво · інакше ділить час травми ÷4',
    descriptionUk:
      'Прискорює загоєння Зміщення кістки або Перелому ноги в 4 рази. Через Shift+ПКМ можна накласти іншому гравцеві.',
    grid: [
      STICK, CLOTH, null,
      STICK, CLOTH, null,
      null, null, null,
    ],
  },
  {
    id: 'improvised_splint_bandage',
    titleUk: 'Саморобна шина (з бинта)',
    typeUk: 'Без форми (працює і в 2×2)',
    outputId: 'mine_cu:improvised_splint',
    outputNameUk: 'Саморобна шина',
    outputTextureId: 'improvised_splint',
    outputCount: 1,
    statsSummaryUk: 'Лікує ≤3 хв миттєво · інакше ділить час травми ÷4',
    descriptionUk:
      'Альтернативний польовий рецепт, якщо під рукою залишився цілий грубий бинт замість окремих шматків тканини.',
    grid: [
      STICK, CRUDE_BANDAGE, null,
      STICK, null, null,
      null, null, null,
    ],
  },
  {
    id: 'makeshift_knife',
    titleUk: 'Саморобний ніж',
    typeUk: 'Без форми (працює і в 2×2)',
    outputId: 'mine_cu:makeshift_knife',
    outputNameUk: 'Саморобний ніж',
    outputTextureId: 'makeshift_knife',
    outputCount: 1,
    statsSummaryUk: 'Шкода 5.5 · Швидкість -1.8 · Міцність 165',
    descriptionUk:
      'Надійніша саморобна зброя зі сланцевого леза, примотаного мідним дротом до руків’я. Накладає кровотечу як клинок.',
    grid: [
      SLATE_SHARD, COPPER_COIL, null,
      STICK, null, null,
      null, null, null,
    ],
  },
  {
    id: 'jump_pad',
    titleUk: 'Пневматичний джамп-пад',
    typeUk: 'Без форми (працює і в 2×2)',
    outputId: 'mine_cu:jump_pad',
    outputNameUk: 'Джам пад',
    outputTextureId: 'jump_pad_top',
    outputCount: 1,
    statsSummaryUk: 'Стрибок 5–10 блоків · Без шкоди · Для мобів і гравців',
    descriptionUk:
      'Пневматична платформа Першого шару. Підкидає вгору гравців і мобів без шкоди від падіння.',
    grid: [
      STEEL_PLATE, GEAR, null,
      GEAR, SCRAP_METAL, null,
      null, null, null,
    ],
  },
  {
    id: 'bear_trap',
    titleUk: 'Капкан',
    typeUk: 'Без форми (працює і в 2×2)',
    outputId: 'mine_cu:bear_trap',
    outputNameUk: 'Капкан',
    outputTextureId: 'bear_trap_metal',
    outputCount: 1,
    statsSummaryUk: 'Перелом + Кровотеча VII · ПКМ + спам ЛКМ щоб зняти',
    descriptionUk:
      'Зубчаста пастка: реагує на гравців, мобів та предмети. Щоб розтиснути і забрати капкан — ПКМ по ньому та спам ЛКМ.',
    grid: [
      STEEL_PLATE, GEAR, null,
      SCRAP_METAL, SLATE_SHARD, null,
      null, null, null,
    ],
  },
  {
    id: 'vitamin_complex',
    titleUk: 'Вітамінний комплекс',
    typeUk: 'Без форми (працює і в 2×2)',
    outputId: 'mine_cu:vitamin_complex',
    outputNameUk: 'Вітамінний комплекс',
    outputTextureId: 'vitamin_complex',
    outputCount: 1,
    statsSummaryUk: '+22 Імунітет · +2 Їжа/Вода · 90с Імунний імпульс',
    descriptionUk:
      'Біологічний тонік із печерних плодів і спор. Підіймає Імунітет, втамовує голод і спрагу та в 2.4× прискорює відновлення втраченого макс. HP кінцівок.',
    grid: [
      GEOFRUIT, GLOW_PLANT_FRUIT, SPORE_SAMPLE,
      null, null, null,
      null, null, null,
    ],
  },
];

export const MOD_BLOCK_DROPS: ModBlockDropEntry[] = [
  {
    blockId: 'mine_cu:cavern_slate',
    blockNameUk: 'Печерний сланець',
    blockTextureId: 'cavern_slate',
    dropId: 'mine_cu:slate_shard',
    dropNameUk: 'Уламок сланцю',
    dropTextureId: 'slate_shard',
    countRangeUk: '1–2 шт',
    methodUk: 'Будь-чим (навіть руками)',
    notesUk: 'Можна одразу битися як легкою зброєю (3.0 шкоди, 28 міцності) або скрафтити ніж.',
  },
  {
    blockId: 'mine_cu:overgrown_slate',
    blockNameUk: 'Зарослий сланець',
    blockTextureId: 'overgrown_slate_side',
    dropId: 'mine_cu:slate_shard',
    dropNameUk: 'Уламок сланцю',
    dropTextureId: 'slate_shard',
    countRangeUk: '0–1 шт',
    methodUk: 'Будь-чим (навіть руками)',
    notesUk: 'Верхній шар підземної породи Шару 1, не потребує кайла для збору уламків.',
  },
  {
    blockId: 'mine_cu:geotree',
    blockNameUk: 'Гео-дерево',
    blockTextureId: 'geotree_foliage',
    dropId: 'mine_cu:geofruit',
    dropNameUk: 'Гео-фрукт',
    dropTextureId: 'geofruit',
    countRangeUk: '1–2 шт',
    methodUk: 'ПКМ збір / ламання (~4с)',
    notesUk: 'Відновлює +2 голоду та +6.0 спраги. Плоди виростають знову на random tick (12%).',
  },
  {
    blockId: 'mine_cu:glow_plant',
    blockNameUk: 'Світноцвіт',
    blockTextureId: 'glow_plant',
    dropId: 'mine_cu:glow_plant_fruit',
    dropNameUk: 'Світний фрукт',
    dropTextureId: 'glow_plant_fruit',
    countRangeUk: '1–3 шт',
    methodUk: 'Миттєве ламання рукою',
    notesUk: 'Світна печерна рослина Шару 1 (світло 7). Падає 1–3 світних фрукти.',
  },
  {
    blockId: 'mine_cu:jump_pad',
    blockNameUk: 'Джам пад',
    blockTextureId: 'jump_pad_top',
    dropId: 'mine_cu:steel_plate',
    dropNameUk: 'Металолом (1–2), Шестерня (1–2), Пластина сталі (1)',
    dropTextureId: 'steel_plate',
    countRangeUk: '3 види деталей',
    methodUk: 'Злам кайлом',
    notesUk: 'При зламі розсипається на компоненти: 1–2 металолому, 1–2 шестерні та 1 пластину сталі.',
  },
  {
    blockId: 'mine_cu:cavern_stalagmite',
    blockNameUk: 'Сланцевий сталагміт',
    blockTextureId: 'cavern_stalagmite',
    dropId: 'mine_cu:slate_shard',
    dropNameUk: 'Уламок сланцю',
    dropTextureId: 'slate_shard',
    countRangeUk: '1–2 шт',
    methodUk: 'Злам кайлом / рукою',
    notesUk: 'Небезпечний при падінні зверху (колюча шкода 1.8x). Дає 1–2 уламки сланцю.',
  },
  {
    blockId: 'mine_cu:rust_grate_trap',
    blockNameUk: 'Прогнила решітка-пастка',
    blockTextureId: 'rust_grate_trap',
    dropId: 'mine_cu:scrap_metal',
    dropNameUk: 'Металолом',
    dropTextureId: 'scrap_metal',
    countRangeUk: '0–1 шт',
    methodUk: 'Провалюється або кайло',
    notesUk: 'Руйнується через 0.35с після наступання живим мобом або гравцем і скидає 0–1 металолом.',
  },
  {
    blockId: 'mine_cu:scavenge_crate',
    blockNameUk: 'Ящик припасів',
    blockTextureId: 'scavenge_crate',
    dropId: 'mine_cu:ration_bar',
    dropNameUk: 'Рандомний модовий лут (3 пули)',
    dropTextureId: 'ration_bar',
    countRangeUk: '2–4 предмети',
    methodUk: 'ПКМ або злам сокирою / рукою',
    notesUk: 'Скидає рандомні компоненти (металолом, шестерні, сталь, дроти, тканина), медицину/сухпайки/батарейки та рідкісні знахідки (рюкзаки, ножі, плеєр) без дюпу самого ящика.',
  },
];

export interface LabZeroStep {
  code: string;
  titleUk: string;
  triggerUk: string;
  effectUk: string;
}

export const LAB_ZERO_SEQUENCE: LabZeroStep[] = [
  {
    code: 'spawn',
    titleUk: 'Стартова точка комплексу',
    triggerUk: 'Вхід на Шар 0 (/minecu lab)',
    effectUk: 'Задає точку появи гравців у коридорі Лабораторії 0. У виживанні ламати блоки на Шарі 0 заборонено.',
  },
  {
    code: 'dialog1',
    titleUk: 'Перше повідомлення-орієнтир',
    triggerUk: 'Зона 3×3 біля початку коридору',
    effectUk: 'Надсилає підказку пройти далі по коридору в тренувальну кімнату з перебинтування.',
  },
  {
    code: 'dialog2',
    titleUk: 'Навчання бинтуванню',
    triggerUk: 'Зона 3×3 у медкімнаті',
    effectUk: 'Просить взяти бинт зі скрині. Щойно бинт з’являється в інвентарі, через 3с накладає кровотечу 5 рівня на 90с на ліву руку й показує інструкцію.',
  },
  {
    code: 'dialog3',
    titleUk: 'Вихід до шлюзу капсули',
    triggerUk: 'Зона 3×3 після кімнати навчання',
    effectUk: 'Скасовує очікування бинта (якщо гравець вийшов раніше) та спрямовує до спускової капсули.',
  },
  {
    code: 'heal1',
    titleUk: 'Санобробка перед стартом',
    triggerUk: 'Зона 3×3 перед капсулою',
    effectUk: 'Повністю лікує всі 6 частин тіла до 100 HP та знімає активні кровотечі.',
  },
  {
    code: 'clearin1',
    titleUk: 'Очищення інвентарю',
    triggerUk: 'Зона 3×3 перед спуском',
    effectUk: 'Очищає навчальні предмети перед видачею спорядження експедиції.',
  },
  {
    code: 'dialog4',
    titleUk: 'Команда на посадку',
    triggerUk: 'Зона 3×3 біля входу в капсулу',
    effectUk: 'Повідомляє зайти всередину спускової капсули.',
  },
  {
    code: 'start1',
    titleUk: 'Таймер спуску (5с) → Шар 1',
    triggerUk: 'Зона 3×3 усередині капсули',
    effectUk: 'Відраховує 5 секунд, ще раз лікує всіх у капсулі, видає Ліхтарик (7 хв), 2× Шкіряний бинт і Пакет та телепортує на Перший шар.',
  },
];
