export interface TextureAsset {
  id: string;
  label: string;
  category: 'block' | 'item';
  path: string; // relative path in src/main/resources/assets/mine_cu/textures/...
  width: number;
  height: number;
  pixels: Uint8ClampedArray; // width * height * 4 RGBA
}

function rgbaFromBase64(b64: string): Uint8ClampedArray {
  const bin = atob(b64);
  const out = new Uint8ClampedArray(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function hash2d(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function hexToRgba(hex: string, alpha = 255): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b, alpha];
}

function createBuffer(
  draw: (x: number, y: number) => [number, number, number, number]
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(16 * 16 * 4);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const [r, g, b, a] = draw(x, y);
      const idx = (y * 16 + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = a;
    }
  }
  return buf;
}

function createFromAscii(
  rows: string[],
  palette: Record<string, [number, number, number, number]>
): Uint8ClampedArray {
  return createBuffer((x, y) => {
    const ch = rows[y]?.[x] ?? '.';
    return palette[ch] ?? [0, 0, 0, 0];
  });
}

function buildInitialTextures(): TextureAsset[] {
  // 1. Overgrown Slate Side (dark slate with mossy top fringe and damp fissures)
  const overgrownSlateSide = createBuffer((x, y) => {
    const n = hash2d(x, y, 101);
    const mossDepth = 2 + Math.floor(hash2d(x, 0, 202) * 3);
    if (y < mossDepth) {
      if (n > 0.65) return hexToRgba('#495e36');
      if (n > 0.25) return hexToRgba('#354728');
      return hexToRgba('#26341d');
    }
    if (y === mossDepth && n > 0.55) {
      return hexToRgba('#2d3c22');
    }
    // Horizontal layered slate cracks
    if ((y === 7 || y === 12) && x % 5 !== 0 && n > 0.35) {
      return hexToRgba('#1b1f24');
    }
    if (n > 0.8) return hexToRgba('#3a424b');
    if (n > 0.45) return hexToRgba('#2e343c');
    if (n > 0.18) return hexToRgba('#252a31');
    return hexToRgba('#1f2329');
  });

  // 2. Overgrown Slate Top (damp dark moss + exposed slate pebbles)
  const overgrownSlateTop = createBuffer((x, y) => {
    const n = hash2d(x, y, 303);
    if (n > 0.82) return hexToRgba('#4d6338');
    if (n > 0.55) return hexToRgba('#3a4e2b');
    if (n > 0.32) return hexToRgba('#2c3b21');
    if (n > 0.14) return hexToRgba('#2a3038');
    return hexToRgba('#1f242a');
  });

  // 3. Overgrown Slate Bottom
  const overgrownSlateBottom = createBuffer((x, y) => {
    const n = hash2d(x, y, 404);
    if (n > 0.75) return hexToRgba('#363c44');
    if (n > 0.4) return hexToRgba('#292e35');
    if (n > 0.15) return hexToRgba('#21252b');
    return hexToRgba('#191d22');
  });

  // 4. Bunker Concrete (weathered industrial concrete with form seams & rebar stain)
  const bunkerConcrete = createBuffer((x, y) => {
    const n = hash2d(x, y, 505);
    if (y === 0 || y === 8) {
      return n > 0.2 ? hexToRgba('#3c4043') : hexToRgba('#484d50');
    }
    // Rust water stain near bottom-left
    if (x >= 2 && x <= 4 && y >= 9 && y <= 14 && n > 0.35) {
      return hexToRgba('#5e493b');
    }
    if (n > 0.82) return hexToRgba('#6c7175');
    if (n > 0.52) return hexToRgba('#5c6165');
    if (n > 0.2) return hexToRgba('#4f5458');
    return hexToRgba('#43474b');
  });

  // 5. Corroded Grate (metallic rusted grid with transparent cutouts)
  const corrodedGrate = createBuffer((x, y) => {
    const n = hash2d(x, y, 606);
    const isOuterFrame = x <= 1 || x >= 14 || y <= 1 || y >= 14;
    const isBar = x === 5 || x === 10 || y === 5 || y === 10;
    if (!isOuterFrame && !isBar) {
      return [0, 0, 0, 0];
    }
    if (isOuterFrame && (x === 1 || x === 14) && (y === 1 || y === 14)) {
      return hexToRgba('#8f5934'); // Corner rivet highlight
    }
    if (n > 0.72) return hexToRgba('#7a4528'); // Rust patch
    if (n > 0.4) return hexToRgba('#4b5259'); // Dark oxidized iron
    if (n > 0.15) return hexToRgba('#3a4046');
    return hexToRgba('#2a2e33');
  });

  // 6. Geotree Foliage (lush sage-mint cave leaf clusters — no crystal lantern shine)
  const geotreeFoliage = createBuffer((x, y) => {
    const n = hash2d(x, y, 707);
    const clump = Math.sin(x * 1.15) * Math.cos(y * 1.15) + hash2d(Math.floor(x / 2), Math.floor(y / 2), 709) * 0.7;
    if ((x === 0 || x === 15 || y === 0 || y === 15) && n < 0.24) return [0, 0, 0, 0];
    if (clump < 0.05 && n < 0.34) return [0, 0, 0, 0];
    if (clump > 0.78 && n > 0.45) return hexToRgba('#9dd0a6');
    if (clump > 0.42 || n > 0.68) return hexToRgba('#78ae89');
    if (n > 0.36) return hexToRgba('#548668');
    if (n > 0.14) return hexToRgba('#39614c');
    return hexToRgba('#233d32');
  });

  // 7. Geotree Bark (furrowed vertical tree bark ridges with knots & woody grooves)
  const geotreeBark = createBuffer((x, y) => {
    const n = hash2d(x, y, 808);
    const ridgeNoise = hash2d(x, Math.floor(y / 3), 811);
    const furrow = ((x + Math.floor(ridgeNoise * 2)) % 4 === 0);
    const isKnot = Math.abs(x - 10) <= 1 && Math.abs(y - 6) <= 1;
    if (isKnot) {
      return n > 0.45 ? hexToRgba('#2b3354') : hexToRgba('#6276ad');
    }
    if (furrow && n < 0.75) return hexToRgba('#2b3354');
    if ((x % 4 === 2) && n > 0.45) return hexToRgba('#6c81ba');
    if (n > 0.66) return hexToRgba('#566a9e');
    if (n > 0.32) return hexToRgba('#445482');
    return hexToRgba('#354169');
  });

  // 8. Geotree Hanging Fruit Pod (ice-blue Geofruit pod on branch)
  const geotreeFruit = createBuffer((x, y) => {
    if (y <= 3 && x >= 6 && x <= 9) return hexToRgba('#7db687');
    if (x >= 5 && x <= 10 && y >= 4 && y <= 11) {
      if (x >= 7 && x <= 8 && y >= 6 && y <= 9) return hexToRgba('#a1d4e4');
      if (x >= 6 && x <= 9 && y >= 5 && y <= 10) return hexToRgba('#6ca0d4');
      return hexToRgba('#495c90');
    }
    if (x >= 4 && x <= 11 && y >= 10 && y <= 13) {
      if (x >= 6 && x <= 9 && y === 11) return hexToRgba('#85b7dc');
      return hexToRgba('#4e6093');
    }
    return [0, 0, 0, 0];
  });

  // 9. Pale Lichen Cap (bioluminescent subterranean spore cap)
  const paleLichenCap = createBuffer((x, y) => {
    const n = hash2d(x, y, 1010);
    if (n > 0.88) return hexToRgba('#78e3c5'); // Glowing spore flecks
    if (n > 0.65) return hexToRgba('#4fa694');
    if (n > 0.35) return hexToRgba('#3b736c');
    return hexToRgba('#2b4f4e');
  });

  // 10. Pale Lichen Stem
  const paleLichenStem = createBuffer((x, y) => {
    const n = hash2d(x, y, 1111);
    if (n > 0.68) return hexToRgba('#9aa89e');
    if (n > 0.3) return hexToRgba('#748279');
    return hexToRgba('#54615a');
  });

  // 11. Scavenge Crate Side (reinforced dark metal/polymer crate panel)
  const scavengeCrateSide = createBuffer((x, y) => {
    const n = hash2d(x, y, 1212);
    const border = x <= 1 || x >= 14 || y <= 1 || y >= 14;
    if (border) {
      return n > 0.6 ? hexToRgba('#4f585e') : hexToRgba('#3b4248');
    }
    if (y === 7 || y === 8) return hexToRgba('#2a3035');
    if (n > 0.7) return hexToRgba('#685c47');
    if (n > 0.35) return hexToRgba('#574c3a');
    return hexToRgba('#473e30');
  });

  // 12. Scavenge Crate Front (with hazard amber latch)
  const scavengeCrateFront = createBuffer((x, y) => {
    const n = hash2d(x, y, 1313);
    if (x >= 6 && x <= 9 && y >= 5 && y <= 9) {
      if (y === 6 || y === 7) return hexToRgba('#e08e26'); // Brass latch
      return hexToRgba('#965c17');
    }
    const border = x <= 1 || x >= 14 || y <= 1 || y >= 14;
    if (border) {
      return n > 0.6 ? hexToRgba('#4f585e') : hexToRgba('#3b4248');
    }
    if (n > 0.7) return hexToRgba('#685c47');
    if (n > 0.35) return hexToRgba('#574c3a');
    return hexToRgba('#473e30');
  });

  // 13. Scavenge Crate Top
  const scavengeCrateTop = createBuffer((x, y) => {
    const n = hash2d(x, y, 1414);
    const border = x <= 1 || x >= 14 || y <= 1 || y >= 14;
    if (border) return hexToRgba('#464e54');
    if (x === y || x + y === 15) return hexToRgba('#3d3529');
    if (n > 0.65) return hexToRgba('#615643');
    return hexToRgba('#504636');
  });

  // 14. Item: Geofruit (exact 8x8 pixel-art from Geofruit-export scaled 2x2 to 16x16)
  const geofruitRows = [
    '.AAAB...',
    '.ACDE.F.',
    '..CGHIJK',
    '..LMNOE.',
    '..PQRP..',
    '.STUVWL.',
    'XPUYZWV.',
    '.LMNOQR.',
  ];
  const geofruit = createFromAscii(
    geofruitRows.flatMap((row) => {
      const doubled = row
        .split('')
        .map((ch) => ch + ch)
        .join('');
      return [doubled, doubled];
    }),
    {
      '.': [0, 0, 0, 0],
      A: hexToRgba('#5d7585'),
      B: hexToRgba('#576f7f'),
      C: hexToRgba('#7db687'),
      D: hexToRgba('#4e6093'),
      E: hexToRgba('#5c70a2'),
      F: hexToRgba('#5c7384'),
      G: hexToRgba('#4f6294'),
      H: hexToRgba('#96cadc'),
      I: hexToRgba('#516597'),
      J: hexToRgba('#689b84'),
      K: hexToRgba('#5b7181'),
      L: hexToRgba('#495c90'),
      M: hexToRgba('#6799cf'),
      N: hexToRgba('#85badc'),
      O: hexToRgba('#536397'),
      P: hexToRgba('#596e9e'),
      Q: hexToRgba('#80b4d9'),
      R: hexToRgba('#a1d4e4'),
      S: hexToRgba('#546998'),
      T: hexToRgba('#6a9ed1'),
      U: hexToRgba('#9ed1e2'),
      V: hexToRgba('#7bafd2'),
      W: hexToRgba('#6ca0d4'),
      X: hexToRgba('#536e7e'),
      Y: hexToRgba('#6194c8'),
      Z: hexToRgba('#85b7dc'),
    }
  );

  // 15. Item: Crude Bandage
  const crudeBandage = createFromAscii(
    [
      '................',
      '................',
      '......wwww......',
      '....wwccccww....',
      '...wwccccccww...',
      '...wccssssccw...',
      '..wwcswwwwscww..',
      '..wcswccccwscw..',
      '..wcswccccwscw..',
      '..wwcswwwwscww..',
      '...wccssssccw...',
      '...wwccccccww...',
      '....wwccccww....',
      '......wwww......',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      w: hexToRgba('#dbd5c7'),
      c: hexToRgba('#bab2a2'),
      s: hexToRgba('#8f8778'),
    }
  );

  // 15b. Item: Cloth (folded woven fabric scrap)
  const cloth = createFromAscii(
    [
      '................',
      '................',
      '.....oooooooo...',
      '....ohhhhhhhho..',
      '...ohllllllllo..',
      '...ohllmllmllo..',
      '..oohlllllllmo..',
      '..ohlmmllllmmo..',
      '..ohlmmmmmmmdo..',
      '..ohddddddmmdo..',
      '..ohllllllmmdo..',
      '..ohmmmmmmdmdo..',
      '...oooooooooo...',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      o: hexToRgba('#6b6559'),
      h: hexToRgba('#efeae0'),
      l: hexToRgba('#dad3c4'),
      m: hexToRgba('#bdb5a4'),
      d: hexToRgba('#948c7c'),
    }
  );

  // 15c. Item: Leather Bandage (stiff stitched tanned leather wrap)
  const leatherBandage = createFromAscii(
    [
      '................',
      '................',
      '......llll......',
      '....llccccss....',
      '...llccccccss...',
      '...lctssssccs...',
      '..llcsllllsccl..',
      '..lcsllccctscl..',
      '..lcsllcccsscl..',
      '..llcsllllsccl..',
      '...lccssssccs...',
      '...llccctccss...',
      '....ssccccss....',
      '......ssss......',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      l: hexToRgba('#b87344'),
      c: hexToRgba('#8c4f28'),
      s: hexToRgba('#542e16'),
      t: hexToRgba('#d6c29d'),
    }
  );

  // 16. Item: Rusty Scrap
  const rustyScrap = createFromAscii(
    [
      '................',
      '..........mmm...',
      '........mmrrrm..',
      '......mmrrmmm...',
      '.....mrmmm......',
      '....mmrm........',
      '...mmrmm........',
      '..mrrrmm........',
      '..mrmmmm........',
      '..mrmd..........',
      '..mdd...........',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      m: hexToRgba('#626a73'),
      r: hexToRgba('#945230'),
      d: hexToRgba('#383e45'),
    }
  );

  // 17. Cavern Slate (plain stone without top moss, matching overgrown_slate base)
  const cavernSlate = createBuffer((x, y) => {
    const n = hash2d(x, y, 1515);
    if ((y === 5 || y === 12) && x % 6 !== 0 && n > 0.38) {
      return hexToRgba('#1b1f24');
    }
    if (n > 0.8) return hexToRgba('#384049');
    if (n > 0.45) return hexToRgba('#2c323a');
    if (n > 0.16) return hexToRgba('#23282f');
    return hexToRgba('#1c2026');
  });

  // 18. Lab Tile (symmetrical 2x2 sterile laboratory tiles with uniform grout seams)
  const labTile = createBuffer((x, y) => {
    const n = hash2d(x, y, 1616);
    const tx = x % 8;
    const ty = y % 8;
    if (tx === 0 || tx === 7 || ty === 0 || ty === 7) {
      return hexToRgba('#7a8288'); // 1px per edge -> uniform 2px grout inside & across blocks
    }
    if (tx === 1 || ty === 1) {
      return hexToRgba('#ced5d9'); // Subtle bevel highlight on all 4 tiles
    }
    if (tx === 6 || ty === 6) {
      return hexToRgba('#a6afb5'); // Subtle inner bevel shadow
    }
    if (n > 0.86) return hexToRgba('#adb6bc');
    if (n > 0.45) return hexToRgba('#bdc5cb');
    return hexToRgba('#b5bdc3');
  });

  // 19. Lab Hazard Trim (dark industrial steel with seamless period-8 amber/black caution stripe)
  const labHazardTrim = createBuffer((x, y) => {
    const n = hash2d(x, y, 1717);
    if (y >= 11 && y <= 14) {
      const stripe = (x + y) % 8 < 4; // Period 8 divides 16 cleanly -> zero seam breaks
      return stripe ? hexToRgba('#d98a1e') : hexToRgba('#1e2226');
    }
    if (y === 10 || y === 15) return hexToRgba('#22272c');
    if (y === 0) return hexToRgba('#495159');
    if (n > 0.72) return hexToRgba('#3c434a');
    if (n > 0.35) return hexToRgba('#31373d');
    return hexToRgba('#282d33');
  });

  // 19b. Lab Hazard Trim Top & Bottom (symmetrical dark steel plate cap)
  const labHazardTrimTop = createBuffer((x, y) => {
    const n = hash2d(x, y, 1718);
    if (x === 0 || x === 15 || y === 0 || y === 15) {
      return hexToRgba('#424a52');
    }
    if (x === 1 || x === 14 || y === 1 || y === 14) {
      return hexToRgba('#22272c');
    }
    if ((x === 3 || x === 12) && (y === 3 || y === 12)) {
      return hexToRgba('#545e66'); // Corner bolts
    }
    if (n > 0.74) return hexToRgba('#383f46');
    if (n > 0.36) return hexToRgba('#2f353b');
    return hexToRgba('#272c32');
  });

  // 20. Lab Glass (reinforced steel border + semi-transparent cyan-tinted pane)
  const labGlass = createBuffer((x, y) => {
    const border = x === 0 || x === 15 || y === 0 || y === 15;
    if (border) {
      if ((x === 1 || x === 14) && (y === 1 || y === 14)) return hexToRgba('#5e6973');
      return (x + y) % 2 === 0 ? hexToRgba('#454e57') : hexToRgba('#363e45');
    }
    if (x === 1 || x === 14 || y === 1 || y === 14) {
      return hexToRgba('#6d858c', 180);
    }
    // Crisp glass reflection streak
    if ((x + y === 6 || x + y === 7) && x >= 2 && x <= 5) {
      return [215, 245, 248, 130];
    }
    if (x + y === 22 && x >= 10 && x <= 13) {
      return [210, 240, 245, 115];
    }
    return [142, 198, 204, 82];
  });

  // 21. Cracked Lab Glass (reinforced frame + spiderweb fracture cracks)
  const crackedLabGlass = createBuffer((x, y) => {
    const border = x === 0 || x === 15 || y === 0 || y === 15;
    if (border) {
      return (x + y) % 2 === 0 ? hexToRgba('#434b53') : hexToRgba('#333a40');
    }
    // Fracture lines radiating from (10, 5)
    const crackPixels: Array<[number, number]> = [
      [10, 5], [9, 5], [11, 4], [12, 3], [13, 2], [14, 2],
      [9, 6], [8, 7], [7, 8], [6, 9], [5, 10], [4, 12], [3, 13],
      [10, 6], [10, 7], [11, 8], [12, 9], [13, 11], [14, 12],
      [9, 4], [8, 3], [7, 2],
      [11, 5], [12, 6], [13, 6], [14, 7],
      [6, 8], [5, 8], [4, 7],
    ];
    for (const [cx, cy] of crackPixels) {
      if (x === cx && y === cy) {
        return [225, 240, 242, 225];
      }
      if (Math.abs(x - cx) + Math.abs(y - cy) === 1 && hash2d(x, y, 1818) > 0.72) {
        return [42, 58, 62, 185];
      }
    }
    if (x === 1 || x === 14 || y === 1 || y === 14) {
      return hexToRgba('#62777d', 175);
    }
    return [126, 174, 180, 92];
  });

  // 22. Lab Console Front (monitor screen with diagnostic readout + indicator LEDs)
  const labConsoleFront = createBuffer((x, y) => {
    const bezel = x <= 1 || x >= 14 || y <= 1 || y >= 14;
    if (bezel) {
      if (y === 14 && (x === 12 || x === 13)) {
        return x === 12 ? hexToRgba('#4ade80') : hexToRgba('#e08e26');
      }
      return (x + y) % 3 === 0 ? hexToRgba('#424a52') : hexToRgba('#343b42');
    }
    // Monitor CRT screen area
    if (y >= 3 && y <= 11 && x >= 3 && x <= 12) {
      if (y === 6 && x >= 4 && x <= 11) {
        return x % 2 === 0 ? hexToRgba('#5eead4') : hexToRgba('#1f6e68');
      }
      if (y === 8 && x >= 4 && x <= 9) {
        return hexToRgba('#38a89d');
      }
      return hexToRgba('#0e2326');
    }
    return hexToRgba('#252b31');
  });

  // 23. Lab Console Side & Top
  const labConsoleSide = createBuffer((x, y) => {
    const n = hash2d(x, y, 1919);
    if (y >= 4 && y <= 10 && x >= 4 && x <= 11 && y % 2 === 0) {
      return hexToRgba('#20262b'); // Cooling vents
    }
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#2d3339');
    return n > 0.5 ? hexToRgba('#3e464e') : hexToRgba('#353c43');
  });

  // 24. Lab Lamp Frame & Glow
  const labLampFrame = createBuffer((x, y) => {
    const n = hash2d(x, y, 2020);
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#2a3036');
    return n > 0.5 ? hexToRgba('#454d56') : hexToRgba('#383f47');
  });

  const labLampGlow = createBuffer((x, y) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#a7c4c9');
    return hexToRgba('#e6f7f5');
  });

  // 25. Vent Duct (louvered steel ventilation hatch with see-through slits)
  const ventDuct = createBuffer((x, y) => {
    const frame = x <= 1 || x >= 14 || y <= 1 || y >= 14;
    if (frame) {
      if ((x === 1 || x === 14) && (y === 1 || y === 14)) {
        return hexToRgba('#6d7680');
      }
      if (x === 0 || x === 15 || y === 0 || y === 15) {
        return hexToRgba('#2b3138');
      }
      return hexToRgba('#454d56');
    }
    const row = y % 3;
    if (row === 0) return [0, 0, 0, 0];
    if (row === 1) return hexToRgba('#545d66');
    return hexToRgba('#343b42');
  });

  // 26. Plastic Bag (Пакет - 4 слоти)
  const plasticBag = createBuffer((x, y) => {
    const isLeftHandle = (x === 5 || x === 6) && y >= 2 && y <= 5;
    const isRightHandle = (x === 9 || x === 10) && y >= 2 && y <= 5;
    const handleBridge = (x === 5 || x === 10) && y === 2;
    if (handleBridge || ((x === 5 || x === 10) && y >= 2 && y <= 5)) {
      return hexToRgba('#8d99a6');
    }
    if (isLeftHandle || isRightHandle) {
      return hexToRgba('#c9d5e2');
    }
    if (y >= 5 && y <= 13 && x >= 4 && x <= 11) {
      if (y === 13 || x === 4 || x === 11) return hexToRgba('#6d7a88');
      if (y === 5 && (x === 6 || x === 9)) return hexToRgba('#9aa8b8');
      if (y === 5 && (x === 7 || x === 8)) return [0, 0, 0, 0];
      if ((x === 6 && y >= 7 && y <= 11) || (x === 9 && y >= 8 && y <= 12)) {
        return hexToRgba('#aab9c8');
      }
      if (y === 7 && x >= 5 && x <= 10) return hexToRgba('#eff5fb');
      return (x + y) % 3 === 0 ? hexToRgba('#d8e3ee') : hexToRgba('#e6eef7');
    }
    return [0, 0, 0, 0];
  });

  // 27. Small Backpack (Малий рюкзак - 11 слотів)
  const smallBackpack = createBuffer((x, y) => {
    if (y === 2 && x >= 6 && x <= 9) return hexToRgba('#384038');
    if (y === 3 && (x === 6 || x === 9)) return hexToRgba('#384038');
    if (y >= 4 && y <= 13 && x >= 3 && x <= 12) {
      if ((y === 4 || y === 13) && (x === 3 || x === 12)) return [0, 0, 0, 0];
      const border = y === 4 || y === 13 || x === 3 || x === 12;
      if (border) return hexToRgba('#222822');
      if ((x === 5 || x === 10) && y >= 5 && y <= 9) return hexToRgba('#303630');
      if ((x === 5 || x === 10) && y === 8) return hexToRgba('#c4a35a'); // Metal buckles
      if (y === 7 && x >= 4 && x <= 11) return hexToRgba('#3e473c'); // Flap shadow
      if (y >= 9 && y <= 12 && x >= 5 && x <= 10) {
        if (y === 9 || y === 12 || x === 5 || x === 10) return hexToRgba('#455042');
        return hexToRgba('#5f6d5a'); // Front pocket
      }
      return (x + y) % 2 === 0 ? hexToRgba('#54614f') : hexToRgba('#4c5848');
    }
    return [0, 0, 0, 0];
  });

  // 28. Large Backpack (Великий рюкзак - 20 слотів)
  const largeBackpack = createBuffer((x, y) => {
    // Top sleeping roll
    if (y >= 2 && y <= 4 && x >= 4 && x <= 11) {
      if (y === 2 || y === 4 || x === 4 || x === 11) return hexToRgba('#33251d');
      return y === 3 ? hexToRgba('#8f5934') : hexToRgba('#704325');
    }
    // Side pouches
    if (y >= 7 && y <= 12 && (x === 2 || x === 13)) {
      return y === 7 || y === 12 ? hexToRgba('#1f2328') : hexToRgba('#49525c');
    }
    // Main heavy pack
    if (y >= 4 && y <= 14 && x >= 3 && x <= 12) {
      const border = y === 4 || y === 14 || x === 3 || x === 12;
      if (border) return hexToRgba('#181c20');
      if ((x === 5 || x === 10) && y >= 5 && y <= 12) return hexToRgba('#252a30');
      if ((x === 5 || x === 10) && (y === 8 || y === 11)) return hexToRgba('#d97706'); // Amber clasps
      if (y === 8 && x >= 4 && x <= 11) return hexToRgba('#2a3037');
      if (y >= 10 && y <= 13 && x >= 5 && x <= 10) {
        return hexToRgba('#424b55');
      }
      return (x + y) % 2 === 0 ? hexToRgba('#384049') : hexToRgba('#323942');
    }
    return [0, 0, 0, 0];
  });

  // 29. Lab Wall Panel (ribbed clean metallic/composite lab wall)
  const labWallPanel = createBuffer((x, y) => {
    const n = hash2d(x, y, 2901);
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#8f99a3');
    if ((x === 2 || x === 13) && (y === 2 || y === 13)) return hexToRgba('#6d7782'); // Corner bolts
    if (y === 5 || y === 10) return hexToRgba('#9aa5b0'); // Horizontal panel ribs
    if (y === 6 || y === 11) return hexToRgba('#cfd7df'); // Rib highlight
    return n > 0.65 ? hexToRgba('#bcc6d0') : hexToRgba('#c4cdd6');
  });

  // 30. Dark Tech Floor (anti-slip diamond industrial plating)
  const labDarkFloor = createBuffer((x, y) => {
    const n = hash2d(x, y, 3001);
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#181d22');
    const diamond = (x + y) % 4 === 0 && (x % 2 === 1 || y % 2 === 1);
    if (diamond) return hexToRgba('#38414b');
    if ((x === 1 || x === 14) && (y === 1 || y === 14)) return hexToRgba('#49535e');
    return n > 0.5 ? hexToRgba('#252b32') : hexToRgba('#21272d');
  });

  // 31. Lab Pipe Side & End (industrial coolant/conduit pipe)
  const labPipeSide = createBuffer((x, y) => {
    if (y === 0 || y === 15) return hexToRgba('#242b32');
    if (y === 1 || y === 14) return hexToRgba('#49535e'); // Flange rim
    if (y === 7 || y === 8) return hexToRgba('#2f8f88'); // Coolant band
    if (x === 6 || x === 7) return hexToRgba('#6c7782'); // Specular strip
    return x % 2 === 0 ? hexToRgba('#434c56') : hexToRgba('#3b434c');
  });

  const labPipeEnd = createBuffer((x, y) => {
    const edge = x <= 1 || x >= 14 || y <= 1 || y >= 14;
    if (edge) return hexToRgba('#2d343b');
    if (x >= 5 && x <= 10 && y >= 5 && y <= 10) return hexToRgba('#14181c'); // Hollow bore
    return (x + y) % 2 === 0 ? hexToRgba('#545e68') : hexToRgba('#465059');
  });

  // 32. Lab Emergency Light Frame & Glow (amber-red hazard beacon)
  const labEmergencyFrame = createBuffer((x, y) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#22272d');
    if (y === 5 || y === 10) return hexToRgba('#3a424b'); // Guard bar
    return (x + y) % 2 === 0 ? hexToRgba('#4b545e') : hexToRgba('#3c434c');
  });

  const labEmergencyGlow = createBuffer((x, y) => {
    const dx = Math.abs(x - 7.5);
    const dy = Math.abs(y - 7.5);
    if (dx <= 2.5 && dy <= 2.5) return hexToRgba('#fbbf24'); // Bright amber core
    if (dx <= 4.5 && dy <= 4.5) return hexToRgba('#ef4444'); // Red housing glow
    return hexToRgba('#b91c1c');
  });

  // 33. Containment Barricade (reinforced security bars with hazard top strip)
  const containmentBarricade = createBuffer((x, y) => {
    // Top hazard header (y=0..2)
    if (y <= 2) {
      return ((x + y) % 6 < 3) ? hexToRgba('#d97706') : hexToRgba('#1a1f24');
    }
    // Bottom & mid rails
    if (y === 14 || y === 15 || y === 8) return hexToRgba('#363d45');
    // Vertical steel bars
    if (x <= 1 || x >= 14 || x === 5 || x === 10) {
      return (x === 5 || x === 10 || x === 1 || x === 14) ? hexToRgba('#58626d') : hexToRgba('#384049');
    }
    return [0, 0, 0, 0];
  });

  // 34. Cracked Cavern Slate (deep fractured Layer 1 stone)
  const crackedCavernSlate = createBuffer((x, y) => {
    const n = hash2d(x, y, 3401);
    const crack =
      (x + y === 11 && x >= 2 && x <= 8) ||
      (x - y === 3 && x >= 6 && x <= 13) ||
      (y === 10 && x >= 4 && x <= 10) ||
      (x === 5 && y >= 4 && y <= 9);
    if (crack) return hexToRgba('#131619');
    if ((x === 3 && y === 7) || (x === 11 && y === 9)) return hexToRgba('#1e2328');
    if (n > 0.72) return hexToRgba('#333940');
    if (n < 0.25) return hexToRgba('#22272c');
    return hexToRgba('#2b3036');
  });

  // 35. Mossy Bunker Concrete (weathered concrete with creeping cave moss)
  const mossyBunkerConcrete = createBuffer((x, y) => {
    const n = hash2d(x, y, 3501);
    const mossMask =
      hash2d(x, y, 3599) > 0.62 && (y <= 5 || x <= 3 || (x >= 10 && y >= 9));
    if (mossMask) {
      return n > 0.5 ? hexToRgba('#45683d') : hexToRgba('#324d2c');
    }
    if (y === 7 || x === 8) return hexToRgba('#3c4146');
    if (n > 0.7) return hexToRgba('#5e646b');
    if (n < 0.22) return hexToRgba('#454a50');
    return hexToRgba('#52585f');
  });

  // 36. Rusty Metal Beam (corroded structural steel I-beam)
  const rustyMetalBeam = createBuffer((x, y) => {
    const n = hash2d(x, y, 3601);
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#26292d');
    if (n > 0.68) return hexToRgba('#8c4c29'); // Heavy rust patch
    if (n > 0.48) return hexToRgba('#663a24');
    if (y === 2 || y === 13) return hexToRgba('#586069'); // Flange highlight
    return hexToRgba('#42484f');
  });

  // 37. Cave Spore Bulb & Stem (bioluminescent Layer 1 flora)
  const caveSporeBulb = createBuffer((x, y) => {
    const n = hash2d(x, y, 3701);
    const core = Math.abs(x - 7.5) <= 2.5 && y >= 5 && y <= 11;
    if (core) return n > 0.4 ? hexToRgba('#a7f3d0') : hexToRgba('#5eead4');
    if (x <= 1 || x >= 14 || y <= 1 || y >= 14) return hexToRgba('#1b433e');
    if (n > 0.65) return hexToRgba('#34d399');
    return hexToRgba('#237a6f');
  });

  const caveSporeStem = createBuffer((x, y) => {
    const n = hash2d(x, y, 3751);
    if (x <= 2 || x >= 13) return hexToRgba('#1c2623');
    return n > 0.5 ? hexToRgba('#2f443d') : hexToRgba('#253630');
  });

  // 38. Rusty Barrel Side & Top (corroded steel drum)
  const rustyBarrelSide = createBuffer((x, y) => {
    const n = hash2d(x, y, 3801);
    if (y === 0 || y === 15 || y === 5 || y === 10) return hexToRgba('#292d33'); // Hoops
    if (y === 4 || y === 11) return hexToRgba('#5d6670');
    if (n > 0.66) return hexToRgba('#8a4b28'); // Rust streaks
    if (n > 0.45) return hexToRgba('#6b412a');
    return x % 2 === 0 ? hexToRgba('#444b54') : hexToRgba('#3c434b');
  });

  const rustyBarrelTop = createBuffer((x, y) => {
    const n = hash2d(x, y, 3851);
    if (x <= 1 || x >= 14 || y <= 1 || y >= 14) return hexToRgba('#2a2e34');
    if (x >= 10 && x <= 12 && y >= 4 && y <= 6) return hexToRgba('#c27828'); // Brass bung cap
    if (n > 0.7) return hexToRgba('#7d4627');
    return n > 0.4 ? hexToRgba('#4a525b') : hexToRgba('#3e454d');
  });

  // 39. Bleeding Status Effect Icon (16x16 crimson blood drop)
  const bleedingEffect = createBuffer((x, y) => {
    const dx = x - 7.5;
    const dy = y - 10.0;
    const inBulb = y >= 8 && dx * dx + dy * dy <= 18.5;
    const halfWidthAtY = y >= 1 && y <= 9 ? ((y - 1) / 8.0) * 4.2 : 0;
    const inTip = y >= 1 && y <= 9 && Math.abs(dx) <= halfWidthAtY;
    if (!inBulb && !inTip) {
      return [0, 0, 0, 0];
    }
    const dist = Math.hypot(dx, dy);
    const isEdge =
      (y >= 8 && dist >= 3.45) ||
      (y < 8 && Math.abs(dx) >= halfWidthAtY - 0.9);
    if (isEdge) return hexToRgba('#450a0a');
    if (x <= 6 && y >= 7 && y <= 11 && Math.abs(dx + 1.5) < 1.3 && Math.abs(y - 9) < 1.9) {
      return hexToRgba('#fca5a5');
    }
    if (y <= 6 || x < 7) return hexToRgba('#dc2626');
    return hexToRgba('#991b1b');
  });

  // 40. Stumble Status Effect Icon (16x16 tilted boot + red trip shockwave)
  const stumbleEffect = createBuffer((x, y) => {
    // Ground shock sparks near bottom-right
    if ((y === 13 && (x >= 2 && x <= 6)) || (y === 14 && (x >= 8 && x <= 13))) {
      return x % 2 === 0 ? hexToRgba('#ef4444') : hexToRgba('#f97316');
    }
    if ((x === 3 && y === 11) || (x === 12 && y === 12)) {
      return hexToRgba('#fca5a5');
    }
    // Tilted leg/boot falling forward
    const u = (x - 8) * 0.82 + (y - 7) * 0.57;
    const v = -(x - 8) * 0.57 + (y - 7) * 0.82;
    const inShaft = Math.abs(u + 0.5) <= 2.3 && v >= -5.2 && v <= 2.4;
    const inToe = u >= -1.0 && u <= 4.4 && v >= 0.4 && v <= 3.1;
    if (!inShaft && !inToe) {
      return [0, 0, 0, 0];
    }
    const isSole = v >= 2.2 && inToe;
    const isBorder =
      (inShaft && (Math.abs(u + 0.5) >= 1.65 || v <= -4.4)) ||
      (inToe && (u >= 3.6 || v >= 2.45));
    if (isSole) return hexToRgba('#451a03');
    if (isBorder) return hexToRgba('#78350f');
    if (u <= -1.0 || v <= -2.0) return hexToRgba('#fcd34d');
    return hexToRgba('#d97706');
  });

  // 41. Disorientation Status Effect Icon (16x16 scrambled opposing arrows)
  const disorientationEffect = createBuffer((x, y) => {
    // Upper-left -> right arrow (cyan)
    const upperShaft = y >= 4 && y <= 5 && x >= 3 && x <= 11;
    const upperHead = (x === 10 && y >= 3 && y <= 6) || (x === 11 && y >= 4 && y <= 5) || (x === 12 && y === 4);
    const inUpper = upperShaft || upperHead;

    // Lower-right -> left arrow (magenta/violet)
    const lowerShaft = y >= 10 && y <= 11 && x >= 4 && x <= 12;
    const lowerHead = (x === 5 && y >= 9 && y <= 12) || (x === 4 && y >= 10 && y <= 11) || (x === 3 && y === 11);
    const inLower = lowerShaft || lowerHead;

    // Crossed dizzy sparks
    const isSpark = (x === 7 && y === 7) || (x === 8 && y === 8) || (x === 8 && y === 7) || (x === 7 && y === 8);
    if (isSpark) return hexToRgba('#f8fafc');
    if (inUpper) {
      if (y === 4 && x >= 4 && x <= 9) return hexToRgba('#a5f3fc');
      return hexToRgba('#06b6d4');
    }
    if (inLower) {
      if (y === 10 && x >= 6 && x <= 11) return hexToRgba('#f5d0fe');
      return hexToRgba('#a855f7');
    }
    // Subtle dark halo around arrows for readability on HUD
    const dx = x - 7.5;
    const dy = y - 7.5;
    if (dx * dx + dy * dy <= 42 && (x === 2 || x === 13 || y === 2 || y === 13)) {
      return hexToRgba('#312e81');
    }
    return [0, 0, 0, 0];
  });

  // 42. Visual Afterimage Status Effect Icon (16x16 chromatic split overexposed eye)
  const afterimageEffect = createBuffer((x, y) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    // Left red-shifted ghost eye contour
    const leftEye = ((dx + 1.8) * (dx + 1.8)) / 30.0 + (dy * dy) / 14.0 <= 1.0;
    // Right cyan-shifted ghost eye contour
    const rightEye = ((dx - 1.8) * (dx - 1.8)) / 30.0 + (dy * dy) / 14.0 <= 1.0;
    // Center eye contour
    const mainEye = (dx * dx) / 28.0 + (dy * dy) / 13.0 <= 1.0;

    if (mainEye) {
      const dist = Math.hypot(dx, dy);
      // Sharp overexposed vertical slit pupil
      if (Math.abs(dx) <= 0.9 && Math.abs(dy) <= 2.6) {
        return hexToRgba('#0f172a');
      }
      if (dist <= 2.5) {
        return hexToRgba('#ffffff');
      }
      if (dist <= 3.7) {
        return x < 8 ? hexToRgba('#fda4af') : hexToRgba('#67e8f9');
      }
      return hexToRgba('#e2e8f0');
    }
    if (leftEye && !rightEye) return hexToRgba('#f43f5e');
    if (rightEye && !leftEye) return hexToRgba('#22d3ee');
    if (leftEye && rightEye) return hexToRgba('#c084fc');
    return [0, 0, 0, 0];
  });

  // 43. Painkiller Tablets Item (16x16 blister pack of analgesic pills)
  const painkillersItem = createBuffer((x, y) => {
    if (x < 2 || x > 13 || y < 2 || y > 13) return [0, 0, 0, 0];
    if ((x === 2 || x === 13) && (y === 2 || y === 13)) return [0, 0, 0, 0];
    // Silver blister pack rim
    if (x === 2 || x === 13 || y === 2 || y === 13) return hexToRgba('#475569');
    if (x === 3 || y === 3) return hexToRgba('#e2e8f0');

    // 3x2 grid of pills (columns around x=5..6 and x=9..10; rows around y=5, y=8, y=11)
    const pillCols = x === 5 || x === 6 || x === 9 || x === 10;
    const pillRows = y === 5 || y === 8 || y === 11;
    if (pillCols && pillRows) {
      return x === 5 || x === 9 ? hexToRgba('#38bdf8') : hexToRgba('#f8fafc');
    }
    const pillShadow = (x === 5 || x === 6 || x === 9 || x === 10) && (y === 6 || y === 9 || y === 12);
    if (pillShadow) return hexToRgba('#94a3b8');

    // Foil backing
    return (x + y) % 2 === 0 ? hexToRgba('#cbd5e1') : hexToRgba('#b8c4d0');
  });

  // 44. Painkiller Status Effect Icon (16x16 mint-cyan shield capsule)
  const painkillerEffect = createBuffer((x, y) => {
    const dx = Math.abs(x - 7.5);
    const inCapsule =
      (dx <= 3.0 && y >= 3 && y <= 12) ||
      (dx <= 4.0 && y >= 4 && y <= 11);
    if (!inCapsule) return [0, 0, 0, 0];
    if (dx >= 3.2 || y === 3 || y === 12) return hexToRgba('#0f766e');
    // White medical plus in center
    if ((Math.abs(x - 7.5) <= 0.6 && y >= 5 && y <= 10) || (y >= 7 && y <= 8 && dx <= 2.2)) {
      return hexToRgba('#ffffff');
    }
    return y < 8 ? hexToRgba('#2dd4bf') : hexToRgba('#06b6d4');
  });

  // 45. Numbness Status Effect Icon (16x16 obscured slate silhouette with slash)
  const numbnessEffect = createBuffer((x, y) => {
    // Diagonal warning slash from top-left to bottom-right
    if (Math.abs(x - y) <= 0.8 && x >= 2 && x <= 13) {
      return hexToRgba('#cbd5e1');
    }
    // Muted silhouette head + torso behind slash
    const head = x >= 6 && x <= 9 && y >= 2 && y <= 5;
    const torso = x >= 5 && x <= 10 && y >= 7 && y <= 12;
    const arms = (x === 3 || x === 4 || x === 11 || x === 12) && y >= 7 && y <= 11;
    if (head || torso || arms) {
      return (x + y) % 2 === 0 ? hexToRgba('#64748b') : hexToRgba('#475569');
    }
    return [0, 0, 0, 0];
  });

  // 46. Item: Improvised Splint (2 wooden sticks tied with 2 rough cloth wraps)
  const improvisedSplint = createFromAscii(
    [
      '................',
      '...........ww...',
      '..........wllw..',
      '.........wllw...',
      '....cccccccc....',
      '....cmssssmc....',
      '....cccccccc....',
      '......wllw......',
      '.....wllw.wllw..',
      '....wllw.wllw...',
      '....cccccccc....',
      '....cmssssmc....',
      '....cccccccc....',
      '..wllw..wllw....',
      '..ww....ww......',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      w: hexToRgba('#6b4423'),
      l: hexToRgba('#9c6838'),
      c: hexToRgba('#d6cfc2'),
      m: hexToRgba('#aba395'),
      s: hexToRgba('#7a7367'),
    }
  );

  // 47. Item: Medical Splint (teal-white orthopedic brace with 3 velcro straps)
  const medicalSplint = createFromAscii(
    [
      '................',
      '.....bbbbbb.....',
      '....bttttttb....',
      '....bccccccb....',
      '...vvvvvvvvvv...',
      '...vddddddvvv...',
      '....bttwwttb....',
      '...vvvvvvvvvv...',
      '...vddddddvvv...',
      '....bttwwttb....',
      '....bttwwttb....',
      '...vvvvvvvvvv...',
      '...vddddddvvv...',
      '....bccccccb....',
      '.....bbbbbb.....',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      b: hexToRgba('#0f172a'),
      t: hexToRgba('#14b8a6'),
      c: hexToRgba('#2dd4bf'),
      v: hexToRgba('#e2e8f0'),
      d: hexToRgba('#475569'),
      w: hexToRgba('#ef4444'),
    }
  );

  // 48. Pain Status Effect Icon (crimson jagged pain nerve starburst)
  const painEffect = createFromAscii(
    [
      '.......rr.......',
      '..r....rr....r..',
      '...r..rllr..r...',
      '....rrllllrr....',
      '..rrlllwwlllrr..',
      '...rllwwwwllr...',
      '.rrrllwwwwllrrr.',
      'rrllwwwwwwwwllrr',
      'rrllwwwwwwwwllrr',
      '.rrrllwwwwllrrr.',
      '...rllwwwwllr...',
      '..rrlllwwlllrr..',
      '....rrllllrr....',
      '...r..rllr..r...',
      '..r....rr....r..',
      '.......rr.......',
    ],
    {
      '.': [0, 0, 0, 0],
      r: hexToRgba('#991b1b'),
      l: hexToRgba('#ef4444'),
      w: hexToRgba('#fecaca'),
    }
  );

  // 49. Bone Displacement Status Effect Icon (offset/shifted bone halves + amber spark)
  const boneDisplacementEffect = createFromAscii(
    [
      '................',
      '..ww........aa..',
      '.wllw......a..a.',
      '.wllw...........',
      '..wllw..........',
      '...wllw.........',
      '....wllw..aa....',
      '.....ww..a..a...',
      '........ww......',
      '..aa...wllw.....',
      '.a..a...wllw....',
      '.........wllw...',
      '..........wllw..',
      '..........wllw..',
      '...........ww...',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      w: hexToRgba('#cbd5e1'),
      l: hexToRgba('#f8fafc'),
      a: hexToRgba('#f59e0b'),
    }
  );

  // 50. Fracture Status Effect Icon (snapped bone with jagged red crack)
  const fractureEffect = createFromAscii(
    [
      '................',
      '..ww.......ww...',
      '.wllw.....wllw..',
      '.wllw....wllw...',
      '..wllw..wllw....',
      '...wllwwllw.....',
      '....wlrrlw......',
      '....rrccrr......',
      '.....rcrr.......',
      '....wllrwl......',
      '...wllw..wllw...',
      '..wllw....wllw..',
      '..wllw.....wllw.',
      '...ww.......ww..',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      w: hexToRgba('#94a3b8'),
      l: hexToRgba('#f1f5f9'),
      r: hexToRgba('#dc2626'),
      c: hexToRgba('#fca5a5'),
    }
  );

  // 51. Lab Server Rack (front + side)
  const labServerRackFront = createBuffer((x, y) => {
    const n = hash2d(x, y, 5101);
    if (x <= 1 || x >= 14 || y === 0 || y === 15) return hexToRgba('#252b33');
    if (y === 5 || y === 10) return hexToRgba('#1b2026');
    // Blinking/active LED indicators on left side of blades
    if (x === 3 && (y === 2 || y === 7 || y === 12)) return hexToRgba('#22c55e');
    if (x === 5 && y === 2) return hexToRgba('#22d3ee');
    if (x === 5 && y === 7) return hexToRgba('#f59e0b');
    if (x === 5 && y === 12) return hexToRgba('#ef4444');
    // Server blade ventilation slits
    if (x >= 7 && x <= 12 && (y === 2 || y === 3 || y === 7 || y === 8 || y === 12 || y === 13)) {
      return x % 2 === 0 ? hexToRgba('#0f1419') : hexToRgba('#1e262e');
    }
    return n > 0.5 ? hexToRgba('#353d47') : hexToRgba('#2d343d');
  });

  const labServerRackSide = createBuffer((x, y) => {
    const n = hash2d(x, y, 5151);
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#20262d');
    if ((y === 4 || y === 8 || y === 12) && x >= 3 && x <= 12) return hexToRgba('#171c22');
    return n > 0.6 ? hexToRgba('#3b444f') : hexToRgba('#313842');
  });

  // 52. Lab Bio-Containment Tube (cap + translucent glowing fluid glass)
  const labBioTubeCap = createBuffer((x, y) => {
    const n = hash2d(x, y, 5201);
    if (y === 0 || y === 15 || x === 0 || x === 15) return hexToRgba('#262d35');
    if ((x === 3 || x === 12) && (y === 3 || y === 12)) return hexToRgba('#22d3ee');
    return n > 0.55 ? hexToRgba('#4c5763') : hexToRgba('#3c4652');
  });

  const labBioTubeGlass = createBuffer((x, y) => {
    const n = hash2d(x, y, 5251);
    if (x === 0 || x === 15) return hexToRgba('#475569', 225);
    if ((x === 5 && y === 5) || (x === 10 && y === 9) || (x === 7 && y === 12)) {
      return hexToRgba('#ccfbf1', 210); // rising bubbles
    }
    if (n > 0.72) return hexToRgba('#2dd4bf', 155);
    return hexToRgba('#0d9488', 125);
  });

  // 53. Lab Wall Monitor (front CRT/telemetry + side chassis)
  const labWallMonitorFront = createBuffer((x, y) => {
    if (x <= 1 || x >= 14 || y <= 1 || y >= 14) return hexToRgba('#343c47');
    if (x === 2 || x === 13 || y === 2 || y === 13) return hexToRgba('#151a20');
    // Heartbeat / waveform trace across dark cyan screen
    const waveY = x === 6 ? 5 : x === 7 ? 10 : x === 8 ? 6 : 8;
    if (y === waveY && x >= 3 && x <= 12) return hexToRgba('#38bdf8');
    if (x === 11 && y === 4) return hexToRgba('#f59e0b');
    return (x + y) % 2 === 0 ? hexToRgba('#08202c') : hexToRgba('#0b2938');
  });

  const labWallMonitorSide = createBuffer((x, y) => {
    const n = hash2d(x, y, 5351);
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#252b33');
    return n > 0.5 ? hexToRgba('#414a56') : hexToRgba('#363e49');
  });

  // 54. Lab Steel Table (brushed steel top + support frame)
  const labSteelTableTop = createBuffer((x, y) => {
    const n = hash2d(x, y, 5401);
    if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#46505c');
    if ((x === 2 || x === 13) && (y === 2 || y === 13)) return hexToRgba('#2c333b'); // corner screws
    if (x === 8 && y >= 2 && y <= 13) return hexToRgba('#5e6a78'); // seam
    return n > 0.65 ? hexToRgba('#8f9ba8') : n > 0.25 ? hexToRgba('#7c8794') : hexToRgba('#6d7885');
  });

  const labSteelTableSide = createBuffer((x, y) => {
    const n = hash2d(x, y, 5451);
    if (y <= 3) return n > 0.5 ? hexToRgba('#646f7d') : hexToRgba('#525c68');
    return n > 0.5 ? hexToRgba('#39414a') : hexToRgba('#2e353d');
  });

  // 55. Mineral Crystal Cluster (Layer 1 faceted glowing cyan-indigo shards)
  const mineralCrystal = createBuffer((x, y) => {
    const n = hash2d(x, y, 5501);
    if (x <= 1 || x >= 14) return hexToRgba('#1e3a8a');
    if (x >= 5 && x <= 7 && y >= 2 && y <= 12) return hexToRgba('#a5f3fc');
    if (n > 0.68) return hexToRgba('#38bdf8');
    if (n > 0.32) return hexToRgba('#0284c7');
    return hexToRgba('#1d4ed8');
  });

  // 56. Overgrown Bunker Panel (Layer 1 weathered metal panel with creeping dark moss)
  const overgrownBunkerPanel = createBuffer((x, y) => {
    const n = hash2d(x, y, 5601);
    const mossBand = (x <= 5 && y <= 6 && n > 0.25) || (x >= 10 && y >= 9 && n > 0.28) || (y >= 13 && n > 0.35);
    if (mossBand) {
      if (n > 0.68) return hexToRgba('#495e36');
      if (n > 0.32) return hexToRgba('#354728');
      return hexToRgba('#25331d');
    }
    if (x === 0 || x === 15 || y === 0 || y === 15 || y === 8) return hexToRgba('#2b3137');
    if (x >= 6 && x <= 8 && y >= 3 && y <= 5 && n > 0.4) return hexToRgba('#6e4226'); // rust patch
    return n > 0.65 ? hexToRgba('#586068') : hexToRgba('#474f57');
  });

  // 57. Hanging Cables (Layer 1 torn industrial wires with alpha transparency)
  const hangingCables = createFromAscii(
    [
      '..dd..oooo..dd..',
      '..dd..oooo..dd..',
      '..dd...oo...dd..',
      '...d...oo..dd...',
      '...d..ddo..d....',
      '...dd.ddo..d....',
      '....d.do..dd....',
      '....d.do..d.....',
      '....dddd..d.....',
      '.....do...d.....',
      '.....do..dc.....',
      '.....dc..cc.....',
      '.....c..........',
      '.....y..........',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      d: hexToRgba('#1f2429'),
      o: hexToRgba('#c2410c'),
      c: hexToRgba('#b45309'),
      y: hexToRgba('#fbbf24'),
    }
  );

  // 58. Rubble Pile (Layer 1 shattered slate + concrete + rebar)
  const rubblePile = createBuffer((x, y) => {
    const n = hash2d(x, y, 5801);
    if ((x === 3 || x === 11) && y >= 3 && y <= 12) return hexToRgba('#6e3f26'); // rebar stain
    if (n > 0.78) return hexToRgba('#5c636b');
    if (n > 0.45) return hexToRgba('#3d434b');
    if (n > 0.18) return hexToRgba('#2a2f36');
    return hexToRgba('#1f2329');
  });

  // === 10 Decorative Items (Lab 0 & Layer 1) ===
  // 59. Keycard (Access Keycard)
  const keycardItem = createFromAscii(
    [
      '................',
      '................',
      '................',
      '..oooooooooooo..',
      '.owwwwwwwwwwwwb.',
      '.owwwgggwwwwttb.',
      '.owwwgwgwwwwttb.',
      '.obbbbbbbbbbbbb.',
      '.owwwwwwwrrwwwb.',
      '.owwwddddddwwwb.',
      '.owwwwwwwwwwwwb.',
      '..oooooooooooo..',
      '................',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      o: hexToRgba('#334155'),
      b: hexToRgba('#0f172a'),
      w: hexToRgba('#e2e8f0'),
      g: hexToRgba('#f59e0b'),
      t: hexToRgba('#14b8a6'),
      r: hexToRgba('#ef4444'),
      d: hexToRgba('#64748b'),
    }
  );

  // 60. Research Dossier
  const researchDossierItem = createFromAscii(
    [
      '................',
      '...mmmmmm.......',
      '..mllllllmmmm...',
      '..mllbbbbblllm..',
      '..mllllllllllm..',
      '..mllbbbbbbllm..',
      '..mllllrrllllm..',
      '..mllbbbbbbllm..',
      '..mllllllllllm..',
      '..mllbbbbblllm..',
      '..mllllllllllm..',
      '..mllrrrlllllm..',
      '..mllrrrlllllm..',
      '..mmmmmmmmmmmm..',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      m: hexToRgba('#785c38'),
      l: hexToRgba('#d6be96'),
      b: hexToRgba('#1e293b'),
      r: hexToRgba('#dc2626'),
    }
  );

  // 61. Sample Vial
  const sampleVialItem = createFromAscii(
    [
      '................',
      '......gggg......',
      '......mmmm......',
      '.......gg.......',
      '......gwwg......',
      '.....gwccwg.....',
      '.....gwccwg.....',
      '.....gwttwg.....',
      '.....gwttwg.....',
      '.....gcttcg.....',
      '.....gcttcg.....',
      '......gttg......',
      '.......gg.......',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      g: hexToRgba('#475569'),
      m: hexToRgba('#94a3b8'),
      w: hexToRgba('#e2e8f0'),
      c: hexToRgba('#67e8f9'),
      t: hexToRgba('#06b6d4'),
    }
  );

  // 62. Broken Dosimeter
  const brokenDosimeterItem = createFromAscii(
    [
      '................',
      '.........mm.....',
      '.........mm.....',
      '....bbbbbbbb....',
      '...byyyyyyyyb...',
      '...byddddddyb...',
      '...bydggbdyyb...',
      '...byddddddyb...',
      '...byyyyyyyyb...',
      '...bybbyyrrbb...',
      '...byyyyyyyyb...',
      '...byoobboybb...',
      '...byyyyyyyyb...',
      '....bbbbbbbb....',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      b: hexToRgba('#1e293b'),
      m: hexToRgba('#64748b'),
      y: hexToRgba('#eab308'),
      o: hexToRgba('#a16207'),
      d: hexToRgba('#0f172a'),
      g: hexToRgba('#4ade80'),
      r: hexToRgba('#ef4444'),
    }
  );

  // 63. MP3 Player (replaces old audio cassette)
  const audioCassetteItem = createFromAscii(
    [
      '................',
      '.....b....b.....',
      '....bbbbbbbb....',
      '....bddddddbbbb.',
      '....bdccccddssb.',
      '....bdcmmcdbsdb.',
      '....bdcllcdbbbb.',
      '....bdccccdb....',
      '....bdddddddb...',
      '....bddwwwddb...',
      '....bdwoaowdb...',
      '....bddwwwddb...',
      '....bdddddddb...',
      '....bbbbbbbbb...',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      b: hexToRgba('#0f172a'),
      d: hexToRgba('#334155'),
      s: hexToRgba('#64748b'),
      c: hexToRgba('#0f766e'),
      m: hexToRgba('#2dd4bf'),
      l: hexToRgba('#ccfbf1'),
      w: hexToRgba('#cbd5e1'),
      o: hexToRgba('#94a3b8'),
      a: hexToRgba('#f59e0b'),
    }
  );

  // 64. Blown Fuse Cartridge
  const fuseCartridgeItem = createFromAscii(
    [
      '................',
      '................',
      '................',
      '..........mmm...',
      '.........mgggm..',
      '........mggggm..',
      '.......dccccd...',
      '......dcbbccd...',
      '.....dccbbcd....',
      '....dcccccd.....',
      '...mggggm.......',
      '..mgggm.........',
      '..mmm...........',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      m: hexToRgba('#92400e'),
      g: hexToRgba('#d97706'),
      d: hexToRgba('#475569'),
      c: hexToRgba('#cbd5e1'),
      b: hexToRgba('#1e293b'),
    }
  );

  // 65. Copper Wire Coil
  const copperCoilItem = createFromAscii(
    [
      '................',
      '................',
      '.....dddddd.....',
      '...ddccccccdd...',
      '..dccooooooocd..',
      '..dco......ocd..',
      '..dco.bbbb.ocd..',
      '..dco.bddb.ocd..',
      '..dco......ocd..',
      '..dccooooooocd..',
      '...ddccccccdd...',
      '.....dddddd..c..',
      '.............oo.',
      '..............c.',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      d: hexToRgba('#7c2d12'),
      c: hexToRgba('#b45309'),
      o: hexToRgba('#ea580c'),
      b: hexToRgba('#1e293b'),
    }
  );

  // 66. Cavern Spore Sample
  const sporeSampleItem = createFromAscii(
    [
      '................',
      '.......tt.......',
      '.....tcccc......',
      '....tcclcct.....',
      '...tccclccct....',
      '...tccvvvcct....',
      '....ttvvvtt.....',
      '......ddd.......',
      '.....dddd.......',
      '....dddddd......',
      '.....ddpdd......',
      '......ddd.......',
      '................',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      t: hexToRgba('#0f766e'),
      c: hexToRgba('#2dd4bf'),
      l: hexToRgba('#99f6e4'),
      v: hexToRgba('#a855f7'),
      d: hexToRgba('#3f3f46'),
      p: hexToRgba('#4d7c0f'),
    }
  );

  // 67. Slate Shard
  const slateShardItem = createFromAscii(
    [
      '................',
      '........dd......',
      '.......dlll.....',
      '......dlllld....',
      '.....dlmmmml....',
      '....dlmmmmlld...',
      '...dlmmmmmllld..',
      '...dmmmmmmmlld..',
      '....dmmmmmmd....',
      '.....dmmmmd.....',
      '......dmmd......',
      '.......ddd......',
      '................',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      d: hexToRgba('#181c20'),
      m: hexToRgba('#2c333b'),
      l: hexToRgba('#47515c'),
    }
  );

  // 67b. Makeshift Knife (Slate shard + Copper coil + Stick)
  const makeshiftKnifeItem = createFromAscii(
    [
      '................',
      '.............dd.',
      '............dll.',
      '...........dlmd.',
      '..........dlmmd.',
      '.........dlmmd..',
      '........dlmmd...',
      '.......dcommd...',
      '......dcoocd....',
      '.....wcoccd.....',
      '....whhwcd......',
      '...whhww........',
      '..whhw..........',
      '.whhw...........',
      '.ww.............',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      d: hexToRgba('#181c20'),
      m: hexToRgba('#313942'),
      l: hexToRgba('#5e6b78'),
      c: hexToRgba('#b45309'),
      o: hexToRgba('#ea580c'),
      h: hexToRgba('#784c27'),
      w: hexToRgba('#452914'),
    }
  );

  // 68. Empty Ration Tin
  const emptyRationTinItem = createFromAscii(
    [
      '................',
      '................',
      '....oooooooo....',
      '...ollllllllo...',
      '...oddddddddo...',
      '...oggggggggo...',
      '...ogggwwgggo...',
      '...oggrrrgggo...',
      '...oggggggggo...',
      '...ogddddddgo...',
      '...orgggggrgo...',
      '...oggggggggo...',
      '....oooooooo....',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      o: hexToRgba('#272b26'),
      l: hexToRgba('#9ca3af'),
      d: hexToRgba('#4b5563'),
      g: hexToRgba('#4d5e3a'),
      w: hexToRgba('#d1d5db'),
      r: hexToRgba('#7c3d23'),
    }
  );

  // 69. Tactical Flashlight (OFF)
  const flashlightItem = createFromAscii(
    [
      '................',
      '................',
      '.........oooo...',
      '........olgglo..',
      '........olgggl..',
      '.......odmmggo..',
      '......odmmmmdo..',
      '.....odmrmmdo...',
      '....odmmmmdo....',
      '...odmmmmmd.....',
      '..odmmmmmd......',
      '..odmmmmd.......',
      '..oddddo........',
      '...oooo.........',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      o: hexToRgba('#0f172a'),
      d: hexToRgba('#1e293b'),
      m: hexToRgba('#334155'),
      l: hexToRgba('#64748b'),
      g: hexToRgba('#94a3b8'),
      r: hexToRgba('#dc2626'),
    }
  );

  // 70. Tactical Flashlight (ON)
  const flashlightOnItem = createFromAscii(
    [
      '..........yyyy..',
      '.........yyywwy.',
      '........oowwwyy.',
      '........olyyywy.',
      '........olyyyyl.',
      '.......odmmyyyo.',
      '......odmmmmdo..',
      '.....odmrmmdo...',
      '....odmmmmdo....',
      '...odmmmmmd.....',
      '..odmmmmmd......',
      '..odmmmmd.......',
      '..oddddo........',
      '...oooo.........',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      o: hexToRgba('#0f172a'),
      d: hexToRgba('#1e293b'),
      m: hexToRgba('#334155'),
      l: hexToRgba('#94a3b8'),
      r: hexToRgba('#ef4444'),
      y: hexToRgba('#fde047'),
      w: hexToRgba('#fef9c3'),
    }
  );

  // 71. Battery Cell
  const batteryItem = createFromAscii(
    [
      '................',
      '......cccc......',
      '.....cccccc.....',
      '.....dddddd.....',
      '....dyyyyyyd....',
      '....dyyddyyyd...',
      '....dyydyyyd....',
      '....dyyyyyyd....',
      '....dddddddd....',
      '....dmmmmmmd....',
      '....dmlllmmd....',
      '....dmmmmmmd....',
      '....dmmmmmmd....',
      '.....dddddd.....',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      c: hexToRgba('#d97706'),
      d: hexToRgba('#18181b'),
      y: hexToRgba('#facc15'),
      m: hexToRgba('#27272a'),
      l: hexToRgba('#71717a'),
    }
  );

  // 72. Emergency Ration Bar
  const rationBarItem = createFromAscii(
    [
      '................',
      '................',
      '....oooooooo....',
      '...oggggggggo...',
      '...ogllllllgo...',
      '...oggggggggo...',
      '...oorrrrrrro...',
      '...obbbbbbbbo...',
      '...obbwwwwbbo...',
      '...obbbbbbbbo...',
      '...obbbbbbbbo...',
      '...oggggggggo...',
      '....oooooooo....',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      o: hexToRgba('#1c1917'),
      g: hexToRgba('#4d5e3a'),
      l: hexToRgba('#84a98c'),
      r: hexToRgba('#b45309'),
      b: hexToRgba('#78350f'),
      w: hexToRgba('#fef3c7'),
    }
  );

  // 73. Antiseptic Bottle
  const antisepticItem = createFromAscii(
    [
      '................',
      '......wwww......',
      '......wddw......',
      '.......cc.......',
      '.....oooooo.....',
      '....otttttto....',
      '....otwwwwto....',
      '....otwrrwto....',
      '....otwwwwto....',
      '....otttttto....',
      '....otttctto....',
      '....otttttto....',
      '.....oooooo.....',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      w: hexToRgba('#f8fafc'),
      d: hexToRgba('#cbd5e1'),
      c: hexToRgba('#64748b'),
      o: hexToRgba('#0f172a'),
      t: hexToRgba('#0d9488'),
      r: hexToRgba('#ef4444'),
    }
  );

  // 74. Adrenaline Auto-Injector
  const adrenalineShotItem = createFromAscii(
    [
      '................',
      '...........rr...',
      '..........rrro..',
      '.........ooor...',
      '........oaaaa...',
      '.......oawwao...',
      '......oaaaaao...',
      '.....ommmmmo....',
      '....ommllmo.....',
      '...ommmmmo......',
      '..omddmdo.......',
      '..oddo..........',
      '.cc.............',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      r: hexToRgba('#dc2626'),
      o: hexToRgba('#18181b'),
      a: hexToRgba('#f97316'),
      w: hexToRgba('#fed7aa'),
      m: hexToRgba('#e2e8f0'),
      l: hexToRgba('#94a3b8'),
      d: hexToRgba('#475569'),
      c: hexToRgba('#cbd5e1'),
    }
  );

  // 75. Antibiotics Bottle (cyan/white clinical bottle with capsule emblem)
  const antibioticsItem = createFromAscii(
    [
      '................',
      '.....cccccc.....',
      '.....cddddc.....',
      '......oooo......',
      '....oowwwwoo....',
      '...owwbbbbwwo...',
      '...owbccccbwo...',
      '...owbwwwwbwo...',
      '...owbccccbwo...',
      '...owbwwwwbwo...',
      '...owbbbbbbwo...',
      '...oowwwwwwwo...',
      '....oooooooo....',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      c: hexToRgba('#06b6d4'),
      d: hexToRgba('#0e7490'),
      o: hexToRgba('#0f172a'),
      w: hexToRgba('#f8fafc'),
      b: hexToRgba('#22d3ee'),
    }
  );

  // 76. Immunity Pills (emerald-green blister pack of capsules)
  const immunityPillsItem = createBuffer((x, y) => {
    if (x < 2 || x > 13 || y < 2 || y > 13) return [0, 0, 0, 0];
    if ((x === 2 || x === 13) && (y === 2 || y === 13)) return [0, 0, 0, 0];
    if (x === 2 || x === 13 || y === 2 || y === 13) return hexToRgba('#14532d');
    if (x === 3 || y === 3) return hexToRgba('#dcfce7');

    const pillCols = x === 5 || x === 6 || x === 9 || x === 10;
    const pillRows = y === 5 || y === 8 || y === 11;
    if (pillCols && pillRows) {
      return x === 5 || x === 9 ? hexToRgba('#22c55e') : hexToRgba('#fef08a');
    }
    const pillShadow = (x === 5 || x === 6 || x === 9 || x === 10) && (y === 6 || y === 9 || y === 12);
    if (pillShadow) return hexToRgba('#64748b');
    return (x + y) % 2 === 0 ? hexToRgba('#cbd5e1') : hexToRgba('#b8c4d0');
  });

  // 77. Vitamin Complex (amber bottle with emerald-green herbal cross label)
  const vitaminComplexItem = createFromAscii(
    [
      '................',
      '......yyyy......',
      '......yggy......',
      '.......oo.......',
      '.....oaaaoo.....',
      '....oaalllao....',
      '....oaggggao....',
      '....oagwwgao....',
      '....oaggggao....',
      '....oaawwaao....',
      '....oaaaaaao....',
      '....oaaaaado....',
      '.....oooooo.....',
      '................',
      '................',
      '................',
    ],
    {
      '.': [0, 0, 0, 0],
      y: hexToRgba('#fbbf24'),
      g: hexToRgba('#22c55e'),
      o: hexToRgba('#1c1917'),
      a: hexToRgba('#d97706'),
      l: hexToRgba('#fcd34d'),
      d: hexToRgba('#92400e'),
      w: hexToRgba('#f0fdf4'),
    }
  );

  // 78. Infection Status Effect Icon (toxic lime-green spore droplet & hazard core)
  const infectionEffect = createBuffer((x, y) => {
    const dx = x - 7.5;
    const dy = y - 8.5;
    const dist = Math.hypot(dx, dy);
    // Floating satellite spores
    if ((x === 3 && y === 3) || (x === 12 && y === 4) || (x === 2 && y === 11) || (x === 13 && y === 12)) {
      return hexToRgba('#a3e635');
    }
    const inCore = dist <= 5.2 || (y >= 2 && y <= 5 && Math.abs(dx) <= (y - 1.5) * 0.65);
    if (!inCore) return [0, 0, 0, 0];
    if (dist >= 4.2 && y > 5) return hexToRgba('#1a2e05');
    // Toxic split eyes / bio-core
    if ((x === 5 || x === 6 || x === 9 || x === 10) && (y === 8 || y === 9)) {
      return hexToRgba('#14532d');
    }
    if (Math.abs(dx) <= 1.1 && y >= 10 && y <= 11) return hexToRgba('#ecfccb');
    if (y <= 6 || x < 7) return hexToRgba('#84cc16');
    return hexToRgba('#4d7c0f');
  });

  // 79. Antibiotics Status Effect Icon (cyan protective shield with white pill)
  const antibioticsEffect = createBuffer((x, y) => {
    const dx = Math.abs(x - 7.5);
    const inShield =
      (y >= 2 && y <= 8 && dx <= 5.2) ||
      (y > 8 && y <= 13 && dx <= 5.2 - (y - 8) * 0.95);
    if (!inShield) return [0, 0, 0, 0];
    const border =
      y === 2 ||
      dx >= 4.4 ||
      (y > 8 && dx >= 4.3 - (y - 8) * 0.95);
    if (border) return hexToRgba('#164e63');
    // White-cyan capsule diagonally in center
    if (Math.abs(x + y - 15) <= 1.2 && x >= 5 && x <= 10 && y >= 5 && y <= 10) {
      return x < 8 ? hexToRgba('#f8fafc') : hexToRgba('#22d3ee');
    }
    return y < 7 ? hexToRgba('#06b6d4') : hexToRgba('#0891b2');
  });

  // 80. Immune Boost Status Effect Icon (emerald shield with golden upward chevron)
  const immuneBoostEffect = createBuffer((x, y) => {
    const dx = Math.abs(x - 7.5);
    const inShield =
      (y >= 2 && y <= 8 && dx <= 5.2) ||
      (y > 8 && y <= 13 && dx <= 5.2 - (y - 8) * 0.95);
    if (!inShield) return [0, 0, 0, 0];
    const border =
      y === 2 ||
      dx >= 4.4 ||
      (y > 8 && dx >= 4.3 - (y - 8) * 0.95);
    if (border) return hexToRgba('#14532d');
    // Bright upward arrow/chevron inside shield
    const inArrowTip = y >= 4 && y <= 7 && Math.abs(dx - (y - 4)) <= 1.0;
    const inArrowStem = y >= 7 && y <= 11 && dx <= 0.8;
    if (inArrowTip || inArrowStem) return hexToRgba('#fef08a');
    return y < 7 ? hexToRgba('#22c55e') : hexToRgba('#16a34a');
  });

  return [
    {
      id: 'cavern_slate',
      label: 'Печерний сланець (чистий камінь)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/cavern_slate.png',
      width: 16,
      height: 16,
      pixels: cavernSlate,
    },
    {
      id: 'overgrown_slate_side',
      label: 'Зарослий сланець (бік)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/overgrown_slate_side.png',
      width: 16,
      height: 16,
      pixels: overgrownSlateSide,
    },
    {
      id: 'overgrown_slate_top',
      label: 'Зарослий сланець (верх)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/overgrown_slate_top.png',
      width: 16,
      height: 16,
      pixels: overgrownSlateTop,
    },
    {
      id: 'overgrown_slate_bottom',
      label: 'Зарослий сланець (низ)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/overgrown_slate_bottom.png',
      width: 16,
      height: 16,
      pixels: overgrownSlateBottom,
    },
    {
      id: 'bunker_concrete',
      label: 'Бункерний бетон',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/bunker_concrete.png',
      width: 16,
      height: 16,
      pixels: bunkerConcrete,
    },
    {
      id: 'corroded_grate',
      label: 'Проржавіла решітка',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/corroded_grate.png',
      width: 16,
      height: 16,
      pixels: corrodedGrate,
    },
    {
      id: 'geotree_foliage',
      label: 'Гео-дерево (крона)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/geotree_foliage.png',
      width: 16,
      height: 16,
      pixels: geotreeFoliage,
    },
    {
      id: 'geotree_bark',
      label: 'Гео-дерево (стовбур)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/geotree_bark.png',
      width: 16,
      height: 16,
      pixels: geotreeBark,
    },
    {
      id: 'geotree_fruit',
      label: 'Гео-дерево (плоди)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/geotree_fruit.png',
      width: 16,
      height: 16,
      pixels: geotreeFruit,
    },
    {
      id: 'pale_lichen_cap',
      label: 'Блідий лишайник (шапка)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/pale_lichen_cap.png',
      width: 16,
      height: 16,
      pixels: paleLichenCap,
    },
    {
      id: 'pale_lichen_stem',
      label: 'Блідий лишайник (ніжка)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/pale_lichen_stem.png',
      width: 16,
      height: 16,
      pixels: paleLichenStem,
    },
    {
      id: 'scavenge_crate_side',
      label: 'Ящик припасів (бік)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/scavenge_crate_side.png',
      width: 16,
      height: 16,
      pixels: scavengeCrateSide,
    },
    {
      id: 'scavenge_crate_front',
      label: 'Ящик припасів (перед)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/scavenge_crate_front.png',
      width: 16,
      height: 16,
      pixels: scavengeCrateFront,
    },
    {
      id: 'scavenge_crate_top',
      label: 'Ящик припасів (верх)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/scavenge_crate_top.png',
      width: 16,
      height: 16,
      pixels: scavengeCrateTop,
    },
    {
      id: 'lab_tile',
      label: 'Лабораторна плитка',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_tile.png',
      width: 16,
      height: 16,
      pixels: labTile,
    },
    {
      id: 'lab_hazard_trim',
      label: 'Лабораторна панель із розміткою (бік)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_hazard_trim.png',
      width: 16,
      height: 16,
      pixels: labHazardTrim,
    },
    {
      id: 'lab_hazard_trim_top',
      label: 'Лабораторна панель із розміткою (верх/низ)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_hazard_trim_top.png',
      width: 16,
      height: 16,
      pixels: labHazardTrimTop,
    },
    {
      id: 'lab_glass',
      label: 'Лабораторне скло',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_glass.png',
      width: 16,
      height: 16,
      pixels: labGlass,
    },
    {
      id: 'cracked_lab_glass',
      label: 'Потріскане лабораторне скло',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/cracked_lab_glass.png',
      width: 16,
      height: 16,
      pixels: crackedLabGlass,
    },
    {
      id: 'lab_console_front',
      label: 'Лабораторний термінал (екран)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_console_front.png',
      width: 16,
      height: 16,
      pixels: labConsoleFront,
    },
    {
      id: 'lab_console_side',
      label: 'Лабораторний термінал (корпус)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_console_side.png',
      width: 16,
      height: 16,
      pixels: labConsoleSide,
    },
    {
      id: 'lab_lamp_frame',
      label: 'Світильник (корпус)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_lamp_frame.png',
      width: 16,
      height: 16,
      pixels: labLampFrame,
    },
    {
      id: 'lab_lamp_glow',
      label: 'Світильник (лампа)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_lamp_glow.png',
      width: 16,
      height: 16,
      pixels: labLampGlow,
    },
    {
      id: 'vent_duct',
      label: 'Вентиляційний люк',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/vent_duct.png',
      width: 16,
      height: 16,
      pixels: ventDuct,
    },
    {
      id: 'lab_wall_panel',
      label: 'Лаб. стінова панель',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_wall_panel.png',
      width: 16,
      height: 16,
      pixels: labWallPanel,
    },
    {
      id: 'lab_dark_floor',
      label: 'Темна техпідлога',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_dark_floor.png',
      width: 16,
      height: 16,
      pixels: labDarkFloor,
    },
    {
      id: 'lab_pipe_side',
      label: 'Лаб. труба (бік)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_pipe_side.png',
      width: 16,
      height: 16,
      pixels: labPipeSide,
    },
    {
      id: 'lab_pipe_end',
      label: 'Лаб. труба (зріз)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_pipe_end.png',
      width: 16,
      height: 16,
      pixels: labPipeEnd,
    },
    {
      id: 'lab_emergency_frame',
      label: 'Аварійна лампа (корпус)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_emergency_frame.png',
      width: 16,
      height: 16,
      pixels: labEmergencyFrame,
    },
    {
      id: 'lab_emergency_glow',
      label: 'Аварійна лампа (маячок)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_emergency_glow.png',
      width: 16,
      height: 16,
      pixels: labEmergencyGlow,
    },
    {
      id: 'containment_barricade',
      label: 'Загородження ізолятора',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/containment_barricade.png',
      width: 16,
      height: 16,
      pixels: containmentBarricade,
    },
    {
      id: 'cracked_cavern_slate',
      label: 'Потрісканий печерний сланець',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/cracked_cavern_slate.png',
      width: 16,
      height: 16,
      pixels: crackedCavernSlate,
    },
    {
      id: 'mossy_bunker_concrete',
      label: 'Замшілий бункерний бетон',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/mossy_bunker_concrete.png',
      width: 16,
      height: 16,
      pixels: mossyBunkerConcrete,
    },
    {
      id: 'rusty_metal_beam',
      label: 'Іржава металева балка',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/rusty_metal_beam.png',
      width: 16,
      height: 16,
      pixels: rustyMetalBeam,
    },
    {
      id: 'cave_spore_bulb',
      label: 'Спорова цибулина (капсула)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/cave_spore_bulb.png',
      width: 16,
      height: 16,
      pixels: caveSporeBulb,
    },
    {
      id: 'cave_spore_stem',
      label: 'Спорова цибулина (стебло)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/cave_spore_stem.png',
      width: 16,
      height: 16,
      pixels: caveSporeStem,
    },
    {
      id: 'rusty_barrel_side',
      label: 'Іржава бочка (бік)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/rusty_barrel_side.png',
      width: 16,
      height: 16,
      pixels: rustyBarrelSide,
    },
    {
      id: 'rusty_barrel_top',
      label: 'Іржава бочка (верх)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/rusty_barrel_top.png',
      width: 16,
      height: 16,
      pixels: rustyBarrelTop,
    },
    {
      id: 'geofruit',
      label: 'Гео-фрукт (заготовка)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/geofruit.png',
      width: 16,
      height: 16,
      pixels: geofruit,
    },
    {
      id: 'cloth',
      label: 'Тканина',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/cloth.png',
      width: 16,
      height: 16,
      pixels: cloth,
    },
    {
      id: 'crude_bandage',
      label: 'Грубий бинт',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/crude_bandage.png',
      width: 16,
      height: 16,
      pixels: crudeBandage,
    },
    {
      id: 'leather_bandage',
      label: 'Шкіряний бинт',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/leather_bandage.png',
      width: 16,
      height: 16,
      pixels: leatherBandage,
    },
    {
      id: 'rusty_scrap',
      label: 'Іржавий металобрухт',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/rusty_scrap.png',
      width: 16,
      height: 16,
      pixels: rustyScrap,
    },
    {
      id: 'plastic_bag',
      label: 'Пакет (4 слоти)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/plastic_bag.png',
      width: 16,
      height: 16,
      pixels: plasticBag,
    },
    {
      id: 'small_backpack',
      label: 'Малий рюкзак (11 слотів)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/small_backpack.png',
      width: 16,
      height: 16,
      pixels: smallBackpack,
    },
    {
      id: 'large_backpack',
      label: 'Великий рюкзак (20 слотів)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/large_backpack.png',
      width: 16,
      height: 16,
      pixels: largeBackpack,
    },
    {
      id: 'bleeding_effect',
      label: 'Ефект: Кровотеча',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/bleeding.png',
      width: 16,
      height: 16,
      pixels: bleedingEffect,
    },
    {
      id: 'stumble_effect',
      label: 'Ефект: Спотикання',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/stumble.png',
      width: 16,
      height: 16,
      pixels: stumbleEffect,
    },
    {
      id: 'disorientation_effect',
      label: 'Ефект: Дезорієнтація',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/disorientation.png',
      width: 16,
      height: 16,
      pixels: disorientationEffect,
    },
    {
      id: 'afterimage_effect',
      label: 'Ефект: Контузія зору',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/afterimage.png',
      width: 16,
      height: 16,
      pixels: afterimageEffect,
    },
    {
      id: 'painkillers',
      label: 'Знеболюючі таблетки',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/painkillers.png',
      width: 16,
      height: 16,
      pixels: painkillersItem,
    },
    {
      id: 'painkiller_effect',
      label: 'Ефект: Знеболення',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/painkiller.png',
      width: 16,
      height: 16,
      pixels: painkillerEffect,
    },
    {
      id: 'numbness_effect',
      label: 'Ефект: Оніміння (прихований стан)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/numbness.png',
      width: 16,
      height: 16,
      pixels: numbnessEffect,
    },
    {
      id: 'improvised_splint',
      label: 'Саморобна шина',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/improvised_splint.png',
      width: 16,
      height: 16,
      pixels: improvisedSplint,
    },
    {
      id: 'medical_splint',
      label: 'Медична шина',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/medical_splint.png',
      width: 16,
      height: 16,
      pixels: medicalSplint,
    },
    {
      id: 'pain_effect',
      label: 'Ефект: Біль',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/pain.png',
      width: 16,
      height: 16,
      pixels: painEffect,
    },
    {
      id: 'bone_displacement_effect',
      label: 'Ефект: Зміщення кістки',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/bone_displacement.png',
      width: 16,
      height: 16,
      pixels: boneDisplacementEffect,
    },
    {
      id: 'fracture_effect',
      label: 'Ефект: Перелом',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/fracture.png',
      width: 16,
      height: 16,
      pixels: fractureEffect,
    },
    {
      id: 'lab_server_rack_front',
      label: 'Серверна стійка (перед)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_server_rack_front.png',
      width: 16,
      height: 16,
      pixels: labServerRackFront,
    },
    {
      id: 'lab_server_rack_side',
      label: 'Серверна стійка (бік)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_server_rack_side.png',
      width: 16,
      height: 16,
      pixels: labServerRackSide,
    },
    {
      id: 'lab_bio_tube_cap',
      label: 'Біокапсула (кришка/база)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_bio_tube_cap.png',
      width: 16,
      height: 16,
      pixels: labBioTubeCap,
    },
    {
      id: 'lab_bio_tube_glass',
      label: 'Біокапсула (скло й рідина)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_bio_tube_glass.png',
      width: 16,
      height: 16,
      pixels: labBioTubeGlass,
    },
    {
      id: 'lab_wall_monitor_front',
      label: 'Настінний монітор (екран)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_wall_monitor_front.png',
      width: 16,
      height: 16,
      pixels: labWallMonitorFront,
    },
    {
      id: 'lab_wall_monitor_side',
      label: 'Настінний монітор (корпус)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_wall_monitor_side.png',
      width: 16,
      height: 16,
      pixels: labWallMonitorSide,
    },
    {
      id: 'lab_steel_table_top',
      label: 'Лабораторний стіл (верх)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_steel_table_top.png',
      width: 16,
      height: 16,
      pixels: labSteelTableTop,
    },
    {
      id: 'lab_steel_table_side',
      label: 'Лабораторний стіл (каркас)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/lab_steel_table_side.png',
      width: 16,
      height: 16,
      pixels: labSteelTableSide,
    },
    {
      id: 'mineral_crystal',
      label: 'Мінеральний кристал (грані)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/mineral_crystal.png',
      width: 16,
      height: 16,
      pixels: mineralCrystal,
    },
    {
      id: 'overgrown_bunker_panel',
      label: 'Заросла панель бункера',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/overgrown_bunker_panel.png',
      width: 16,
      height: 16,
      pixels: overgrownBunkerPanel,
    },
    {
      id: 'hanging_cables',
      label: 'Звисаючі кабелі',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/hanging_cables.png',
      width: 16,
      height: 16,
      pixels: hangingCables,
    },
    {
      id: 'rubble_pile',
      label: 'Купа уламків',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/rubble_pile.png',
      width: 16,
      height: 16,
      pixels: rubblePile,
    },
    {
      id: 'keycard',
      label: 'Ключ-картка доступу',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/keycard.png',
      width: 16,
      height: 16,
      pixels: keycardItem,
    },
    {
      id: 'research_dossier',
      label: 'Досьє досліджень',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/research_dossier.png',
      width: 16,
      height: 16,
      pixels: researchDossierItem,
    },
    {
      id: 'sample_vial',
      label: 'Пробірка зі зразком',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/sample_vial.png',
      width: 16,
      height: 16,
      pixels: sampleVialItem,
    },
    {
      id: 'broken_dosimeter',
      label: 'Зламаний дозиметр',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/broken_dosimeter.png',
      width: 16,
      height: 16,
      pixels: brokenDosimeterItem,
    },
    {
      id: 'audio_cassette',
      label: 'МП3-плеєр',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/audio_cassette.png',
      width: 16,
      height: 16,
      pixels: audioCassetteItem,
    },
    {
      id: 'makeshift_knife',
      label: 'Саморобний ніж',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/makeshift_knife.png',
      width: 16,
      height: 16,
      pixels: makeshiftKnifeItem,
    },
    {
      id: 'fuse_cartridge',
      label: 'Згорілий запобіжник',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/fuse_cartridge.png',
      width: 16,
      height: 16,
      pixels: fuseCartridgeItem,
    },
    {
      id: 'copper_coil',
      label: 'Обмотка дроту',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/copper_coil.png',
      width: 16,
      height: 16,
      pixels: copperCoilItem,
    },
    {
      id: 'spore_sample',
      label: 'Спора печери',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/spore_sample.png',
      width: 16,
      height: 16,
      pixels: sporeSampleItem,
    },
    {
      id: 'slate_shard',
      label: 'Уламок сланцю',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/slate_shard.png',
      width: 16,
      height: 16,
      pixels: slateShardItem,
    },
    {
      id: 'empty_ration_tin',
      label: 'Порожня бляшанка',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/empty_ration_tin.png',
      width: 16,
      height: 16,
      pixels: emptyRationTinItem,
    },
    {
      id: 'flashlight',
      label: 'Ліхтарик (вимкнений)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/flashlight.png',
      width: 16,
      height: 16,
      pixels: flashlightItem,
    },
    {
      id: 'flashlight_on',
      label: 'Ліхтарик (увімкнений)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/flashlight_on.png',
      width: 16,
      height: 16,
      pixels: flashlightOnItem,
    },
    {
      id: 'battery',
      label: 'Батарейка',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/battery.png',
      width: 16,
      height: 16,
      pixels: batteryItem,
    },
    {
      id: 'ration_bar',
      label: 'Енергетичний сухпайок',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/ration_bar.png',
      width: 16,
      height: 16,
      pixels: rationBarItem,
    },
    {
      id: 'antiseptic',
      label: 'Антисептик',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/antiseptic.png',
      width: 16,
      height: 16,
      pixels: antisepticItem,
    },
    {
      id: 'adrenaline_shot',
      label: 'Автоінжектор адреналіну',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/adrenaline_shot.png',
      width: 16,
      height: 16,
      pixels: adrenalineShotItem,
    },
    {
      id: 'antibiotics',
      label: 'Антибіотики (3 дози)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/antibiotics.png',
      width: 16,
      height: 16,
      pixels: antibioticsItem,
    },
    {
      id: 'immunity_pills',
      label: 'Імунні таблетки (4 дози)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/immunity_pills.png',
      width: 16,
      height: 16,
      pixels: immunityPillsItem,
    },
    {
      id: 'vitamin_complex',
      label: 'Вітамінний комплекс',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/vitamin_complex.png',
      width: 16,
      height: 16,
      pixels: vitaminComplexItem,
    },
    {
      id: 'infection_effect',
      label: 'Ефект: Зараження (Стадія II–III)',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/infection.png',
      width: 16,
      height: 16,
      pixels: infectionEffect,
    },
    {
      id: 'antibiotics_effect',
      label: 'Ефект: Антибіотики',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/antibiotics.png',
      width: 16,
      height: 16,
      pixels: antibioticsEffect,
    },
    {
      id: 'immune_boost_effect',
      label: 'Ефект: Посилення імунітету',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/mob_effect/immune_boost.png',
      width: 16,
      height: 16,
      pixels: immuneBoostEffect,
    },
    {
      id: 'glow_plant',
      label: 'Світноцвіт (квітка печери)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/glow_plant.png',
      width: 32,
      height: 32,
      pixels: rgbaFromBase64(
        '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'
      ),
    },
    {
      id: 'glow_plant_fruit',
      label: 'Світний фрукт',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/glow_plant_fruit.png',
      width: 16,
      height: 16,
      pixels: rgbaFromBase64(
        'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMDerf/A3q3/sc2e/7HNnv8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADA3q3/wN6t/7HNnv+xzZ7/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACx2aL/sdmi/7XXov+116L/2Nq+/9javv/k7Mf/5OzH/7jhqf+44an/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsdmi/7HZov+116L/tdei/9javv/Y2r7/5OzH/+Tsx/+44an/uOGp/wAAAAAAAAAAAAAAAAAAAACy1qD/stag/+fsuf/n7Ln/5OvL/+Try//n473/5+O9/97pxP/e6cT/u9uk/7vbpP8AAAAAAAAAAAAAAAAAAAAAstag/7LWoP/n7Ln/5+y5/+Try//k68v/5+O9/+fjvf/e6cT/3unE/7vbpP+726T/AAAAAAAAAAC12Jz/tdic/+nryP/p68j//PjL//z4y//v6cH/7+nB//XsxP/17MT/5u7I/+buyP+41J7/uNSe/wAAAAAAAAAAtdic/7XYnP/p68j/6evI//z4y//8+Mv/7+nB/+/pwf/17MT/9ezE/+buyP/m7sj/uNSe/7jUnv+v053/r9Od/93hwP/d4cD/9u7D//buw//n4r3/5+K9//LrwP/y68D/4enF/+Hpxf/C4qb/wuKm/wAAAAAAAAAAr9Od/6/Tnf/d4cD/3eHA//buw//27sP/5+K9/+fivf/y68D/8uvA/+Hpxf/h6cX/wuKm/8Lipv8AAAAAAAAAAMDjr//A46//5OnH/+Tpx//n5bf/5+W3/+XwzP/l8Mz/4+HC/+Phwv/e5cP/3uXD/7TWpP+01qT/AAAAAAAAAADA46//wOOv/+Tpx//k6cf/5+W3/+flt//l8Mz/5fDM/+Phwv/j4cL/3uXD/97lw/+01qT/tNak/wAAAAAAAAAAAAAAAAAAAAC96Kr/veiq/9PXtf/T17X/3OPC/9zjwv/Z4cD/2eHA/7bYov+22KL/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAveiq/73oqv/T17X/09e1/9zjwv/c48L/2eHA/9nhwP+22KL/ttii/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAt9em/7fXpv/D4q3/w+Kt/8Hlqv/B5ar/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALfXpv+316b/w+Kt/8Pirf/B5ar/weWq/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='
      ),
    },
    {
      id: 'glow_plant_stem',
      label: 'Світноцвіт (стебло й мох)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/glow_plant_stem.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 911);
        const ridge = (x + Math.floor(y / 3)) % 4 === 0;
        if (x === 0 || x === 15 || (y % 7 === 0 && n > 0.72)) {
          return hexToRgba('#1d3544');
        }
        if (ridge && n > 0.45) {
          return hexToRgba('#5ca686');
        }
        if (n > 0.68) return hexToRgba('#488a7a');
        if (n > 0.34) return hexToRgba('#386f67');
        return hexToRgba('#284f53');
      }),
    },
    {
      id: 'glow_plant_blossom',
      label: 'Світноцвіт (світний бутон)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/glow_plant_blossom.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const dx = (x - 7.5) / 7.5;
        const dy = (y - 7.5) / 7.5;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const n = hash2d(x, y, 923);
        if (dist > 0.96) return hexToRgba('#4c8276');
        if (dist > 0.78) return hexToRgba(n > 0.5 ? '#7bb895' : '#659e84');
        if (dist > 0.52) return hexToRgba(n > 0.45 ? '#cbe4ac' : '#add69c');
        if (dist > 0.28) return hexToRgba('#f2f0b8');
        return hexToRgba(n > 0.4 ? '#fcfad6' : '#f7f3c4');
      }),
    },
    // === Нові блоки, пастки й компоненти для Першого шару ===
    {
      id: 'bear_trap_metal',
      label: 'Капкан (іржаві зубці й рама)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/bear_trap_metal.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 7101);
        if (x === 0 || x === 15 || y === 0 || y === 15) return hexToRgba('#181c20');
        if (y === 4 || y === 11) return hexToRgba(n > 0.5 ? '#7c3c1e' : '#3a4148');
        if (n > 0.82) return hexToRgba('#8f4623');
        if (n > 0.55) return hexToRgba('#545d66');
        if (n > 0.25) return hexToRgba('#383f46');
        return hexToRgba('#252a30');
      }),
    },
    {
      id: 'bear_trap_plate',
      label: 'Капкан (натискна пластина)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/bear_trap_plate.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 7113);
        const rim = x <= 1 || x >= 14 || y <= 1 || y >= 14;
        if (rim) return hexToRgba('#262b30');
        if (x >= 6 && x <= 9 && y >= 6 && y <= 9) {
          return hexToRgba(n > 0.5 ? '#b91c1c' : '#991b1b');
        }
        if (n > 0.72) return hexToRgba('#7a4124');
        return hexToRgba(n > 0.35 ? '#485058' : '#343a40');
      }),
    },
    {
      id: 'jump_pad_top',
      label: 'Джам пад (верхня платформа)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/jump_pad_top.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const border = x <= 1 || x >= 14 || y <= 1 || y >= 14;
        if (border) return hexToRgba('#222830');
        const ring = x === 2 || x === 13 || y === 2 || y === 13;
        if (ring) return hexToRgba((x + y) % 2 === 0 ? '#d97706' : '#2b3138');
        const dx = Math.abs(x - 7.5);
        const dy = Math.abs(y - 7.5);
        if (dx + dy <= 4.2 && dx + dy >= 2.2) return hexToRgba('#38bdf8');
        if (dx <= 1.2 && dy <= 1.2) return hexToRgba('#7dd3fc');
        return hexToRgba((x + y) % 3 === 0 ? '#3b444f' : '#2d343d');
      }),
    },
    {
      id: 'jump_pad_side',
      label: 'Джам пад (корпус і пружини)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/jump_pad_side.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 7129);
        if (y <= 3 || y >= 13) return hexToRgba('#2b323a');
        if ((x === 3 || x === 4 || x === 11 || x === 12) && y > 3 && y < 13) {
          return hexToRgba(y % 2 === 0 ? '#c2651a' : '#78350f');
        }
        if (x >= 6 && x <= 9 && y >= 5 && y <= 10) return hexToRgba('#0ea5e9');
        return hexToRgba(n > 0.5 ? '#3c4550' : '#232930');
      }),
    },
    {
      id: 'cavern_stalagmite',
      label: 'Сланцевий сталагміт',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/cavern_stalagmite.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 7141);
        if (y <= 3 && n > 0.45) return hexToRgba('#5e6974');
        if (y >= 12 && n > 0.5) return hexToRgba('#2e4532');
        if (n > 0.72) return hexToRgba('#48525c');
        if (n > 0.32) return hexToRgba('#2b3138');
        return hexToRgba('#1d2126');
      }),
    },
    {
      id: 'rust_grate_trap',
      label: 'Прогнила решітка-пастка',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/rust_grate_trap.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 7159);
        const frame = x <= 1 || x >= 14 || y <= 1 || y >= 14;
        const barX = x === 5 || x === 10;
        const barY = y === 5 || y === 10;
        if (!frame && !barX && !barY) {
          // broken gap
          return [0, 0, 0, 0];
        }
        if ((x === 5 && y >= 7 && y <= 10) || (y === 10 && x >= 7 && x <= 9)) {
          return [0, 0, 0, 0]; // snapped corroded bar
        }
        if (n > 0.55) return hexToRgba('#7c3a1d');
        if (n > 0.25) return hexToRgba('#495058');
        return hexToRgba('#2c3138');
      }),
    },
    {
      id: 'mossy_slate_bricks',
      label: 'Заросла сланцева цегла',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/mossy_slate_bricks.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 7177);
        const mortarY = y === 0 || y === 8;
        const rowShift = y < 8 ? 0 : 4;
        const mortarX = (x + rowShift) % 8 === 0;
        if (mortarY || mortarX) {
          return hexToRgba(n > 0.65 ? '#35562c' : '#161a1e');
        }
        if ((y <= 2 || y === 9) && n > 0.42) return hexToRgba('#466f38');
        if (n > 0.78) return hexToRgba('#454e57');
        if (n > 0.38) return hexToRgba('#2d333a');
        return hexToRgba('#21262c');
      }),
    },
    {
      id: 'cracked_slate_pillar_side',
      label: 'Тріснута сланцева колона (бік)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/cracked_slate_pillar_side.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 7193);
        const crack = (x === 6 && y >= 4 && y <= 10) || (x === 7 && y >= 9 && y <= 13);
        if (crack) return hexToRgba('#121518');
        if (y === 2 || y === 13) return hexToRgba('#454e57');
        if (x % 3 === 1) return hexToRgba(n > 0.5 ? '#39414a' : '#2b3138');
        return hexToRgba(n > 0.5 ? '#262b31' : '#1e2328');
      }),
    },
    {
      id: 'cracked_slate_pillar_top',
      label: 'Тріснута сланцева колона (зріз)',
      category: 'block',
      path: 'src/main/resources/assets/mine_cu/textures/block/cracked_slate_pillar_top.png',
      width: 16,
      height: 16,
      pixels: createBuffer((x, y) => {
        const n = hash2d(x, y, 7207);
        const edge = x <= 1 || x >= 14 || y <= 1 || y >= 14;
        const ring = x === 4 || x === 11 || y === 4 || y === 11;
        if (edge) return hexToRgba('#384048');
        if (ring && x >= 4 && x <= 11 && y >= 4 && y <= 11) return hexToRgba('#181c20');
        return hexToRgba(n > 0.55 ? '#2d333b' : '#22272e');
      }),
    },
    {
      id: 'scrap_metal',
      label: 'Металолом',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/scrap_metal.png',
      width: 16,
      height: 16,
      pixels: createFromAscii(
        [
          '................',
          '..........dd....',
          '.........dllld..',
          '....ddd..dlmld..',
          '...dllld.dlrld..',
          '..dlmmldddmrld..',
          '..dlrmmmmmmrdd..',
          '...dmmmmmrmld...',
          '...dmmmmrmlld...',
          '..ddmrmmmdld....',
          '.dlrmmmldd......',
          '.dllmmld........',
          '..dddd..........',
          '................',
          '................',
          '................',
        ],
        {
          '.': [0, 0, 0, 0],
          d: hexToRgba('#1c2024'),
          m: hexToRgba('#56606b'),
          l: hexToRgba('#8e9aa6'),
          r: hexToRgba('#9a4822'),
        }
      ),
    },
    {
      id: 'gear',
      label: 'Шестерня',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/gear.png',
      width: 16,
      height: 16,
      pixels: createFromAscii(
        [
          '................',
          '......dddd......',
          '.....dmmmmb.....',
          '..dd.dmllmd.dd..',
          '.dmmddmllmdmmbd.',
          '.dmlmmmmmmmllmd.',
          '..ddmllbbllmd...',
          '..ddmlbooblmdd..',
          '..ddmlbooblmdd..',
          '...dmlbbbllmd...',
          '.dmlmmmmmmmllmd.',
          '.dmmbdmllmdmmbd.',
          '..dd.dmllmd.dd..',
          '.....dmmmmb.....',
          '......dddd......',
          '................',
        ],
        {
          '.': [0, 0, 0, 0],
          d: hexToRgba('#1e242b'),
          b: hexToRgba('#11161b'),
          m: hexToRgba('#6b7580'),
          l: hexToRgba('#a3aeb9'),
          o: hexToRgba('#b45309'),
        }
      ),
    },
    {
      id: 'steel_plate',
      label: 'Пластина сталі',
      category: 'item',
      path: 'src/main/resources/assets/mine_cu/textures/item/steel_plate.png',
      width: 16,
      height: 16,
      pixels: createFromAscii(
        [
          '................',
          '................',
          '...bbbbbbbbbb...',
          '..bllllllllllb..',
          '..blwmmmmmmwlb..',
          '..blmmmmmmmmmb..',
          '..blmmmmlllmmb..',
          '..blmmmllllmmb..',
          '..blmmllllmmmb..',
          '..blmmmmmmmmmb..',
          '..blwmmmmmmwlb..',
          '..bddddddddddb..',
          '...bbbbbbbbbb...',
          '................',
          '................',
          '................',
        ],
        {
          '.': [0, 0, 0, 0],
          b: hexToRgba('#1b2127'),
          d: hexToRgba('#49535e'),
          m: hexToRgba('#7a8794'),
          l: hexToRgba('#adb8c4'),
          w: hexToRgba('#e2e8f0'),
        }
      ),
    },
  ];
}

export const INITIAL_TEXTURES: TextureAsset[] = buildInitialTextures();

export function createInitialTextureMap(): Record<string, TextureAsset> {
  const map: Record<string, TextureAsset> = {};
  for (const t of INITIAL_TEXTURES) {
    map[t.id] = {
      ...t,
      pixels: new Uint8ClampedArray(t.pixels),
    };
  }
  return map;
}

export function pixelsToCanvas(asset: TextureAsset): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = asset.width;
  canvas.height = asset.height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = new ImageData(new Uint8ClampedArray(asset.pixels), asset.width, asset.height);
    ctx.putImageData(imgData, 0, 0);
  }
  return canvas;
}

export function pixelsToDataUrl(asset: TextureAsset): string {
  return pixelsToCanvas(asset).toDataURL('image/png');
}

export function pixelsToPngBlob(asset: TextureAsset): Promise<Blob> {
  const canvas = pixelsToCanvas(asset);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(`Failed to encode PNG for ${asset.id}`));
    }, 'image/png');
  });
}
