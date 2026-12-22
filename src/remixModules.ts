// Sanctum Realms (Atmosphere, Lighting, Flame, Piece & Trail Presets)
// + Multi-Tier Alpha-Beta Chess AI & SAN Notation Helpers

export type RealmId = 'obsidian' | 'astral' | 'emerald' | 'crimson';
export type DifficultyId = 'novice' | 'tactician' | 'grandmaster' | 'local2p';

export interface RealmConfig {
  id: RealmId;
  name: string;
  subtitle: string;
  description: string;
  moodNotes: string;
  swatch: string;
  accentHex: string;
  background: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  rimIntensity: number;
  southColor: number;
  southIntensity: number;
  hearthLightColor: number;
  hearthIntensity: number;
  chandelierLightColor: number;
  chandelierIntensity: number;
  windowLightColor: number;
  windowIntensity: number;
  windowGlassEmissive: number;
  candleFlameColor: number;
  emberColor: number;
  whitePiece: { color: number; roughness: number; metalness: number };
  blackPiece: { color: number; roughness: number; metalness: number };
  goldTrim: { color: number; roughness: number; metalness: number };
  silverTrim: { color: number; roughness: number; metalness: number };
  lightTile: { color: number; roughness: number; metalness: number };
  darkTile: { color: number; roughness: number; metalness: number };
  stoneTint: [number, number, number];
  floorTint: [number, number, number];
  timberTint: [number, number, number];
  trailPalette: {
    whitePiece: { wisp: number; primary: number; glint: number };
    blackPiece: { wisp: number; primary: number; glint: number };
  };
  pathPalette: {
    whitePiece: { core: number; rim: number; tileFrom: number; tileTo: number; beam: number };
    blackPiece: { core: number; rim: number; tileFrom: number; tileTo: number; beam: number };
  };
}

export const SANCTUM_REALMS: Record<RealmId, RealmConfig> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian',
    subtitle: 'El Dorado Gold & Brushed Silver',
    description: 'Monumental El Dorado golden war hall inlaid with brushed silver heraldry and ablaze with royal battle braziers.',
    moodNotes: 'El Dorado gold · Brushed silver trim · War-zone hearthlight',
    swatch: '#e8bf4c',
    accentHex: '#e8bf4c',
    background: 0x160f06,
    fogColor: 0x1c1308,
    fogDensity: 0.0135,
    exposure: 1.28,
    hemiSky: 0xffefc6,
    hemiGround: 0x3b2a0c,
    hemiIntensity: 0.84,
    keyColor: 0xfff3d4,
    keyIntensity: 2.75,
    rimColor: 0xdce4f0,
    rimIntensity: 0.95,
    southColor: 0xf7df9e,
    southIntensity: 0.72,
    hearthLightColor: 0xf7cf6d,
    hearthIntensity: 5.8,
    chandelierLightColor: 0xfae4a2,
    chandelierIntensity: 5.0,
    windowLightColor: 0xffe8b2,
    windowIntensity: 4.2,
    windowGlassEmissive: 0xf5cb6c,
    candleFlameColor: 0xfae29c,
    emberColor: 0xf4c856,
    whitePiece: { color: 0xf4f3ef, roughness: 0.28, metalness: 0.08 },
    blackPiece: { color: 0x141518, roughness: 0.22, metalness: 0.32 },
    goldTrim: { color: 0xebc34e, roughness: 0.20, metalness: 0.92 },
    silverTrim: { color: 0xd9e0ec, roughness: 0.22, metalness: 0.91 },
    lightTile: { color: 0xdcdde0, roughness: 0.32, metalness: 0.07 },
    darkTile: { color: 0x111216, roughness: 0.24, metalness: 0.22 },
    stoneTint: [1.04, 0.98, 0.88],
    floorTint: [1.02, 0.97, 0.90],
    timberTint: [1.04, 0.96, 0.84],
    trailPalette: {
      whitePiece: { wisp: 0x101115, primary: 0x312a1c, glint: 0xf0c650 },
      blackPiece: { wisp: 0xecf0f6, primary: 0xfff9e8, glint: 0xf7da7e }
    },
    pathPalette: {
      whitePiece: { core: 0x121318, rim: 0xe5be4e, tileFrom: 0x18191f, tileTo: 0xd4aa38, beam: 0x1b1c22 },
      blackPiece: { core: 0xf6f8fb, rim: 0xd8dee8, tileFrom: 0xdbe0e8, tileTo: 0xfffcf2, beam: 0xf4f6f9 }
    }
  },
  astral: {
    id: 'astral',
    name: 'Astral',
    subtitle: 'Moonlit Silver & Alabaster',
    description: 'High leaded windows pour luminous silver moonlight across pale stone arches and polished platinum metalwork.',
    moodNotes: 'Silver window radiance · Bright limestone · Mirror platinum',
    swatch: '#d5dbe4',
    accentHex: '#d5dbe4',
    background: 0x0e1014,
    fogColor: 0x12151a,
    fogDensity: 0.013,
    exposure: 1.28,
    hemiSky: 0xf4f6f9,
    hemiGround: 0x24272d,
    hemiIntensity: 0.78,
    keyColor: 0xffffff,
    keyIntensity: 2.62,
    rimColor: 0xe4e8ee,
    rimIntensity: 0.90,
    southColor: 0xe9edf3,
    southIntensity: 0.64,
    hearthLightColor: 0xede8dc,
    hearthIntensity: 4.0,
    chandelierLightColor: 0xf5f7fa,
    chandelierIntensity: 4.4,
    windowLightColor: 0xffffff,
    windowIntensity: 5.4,
    windowGlassEmissive: 0xf6f8fb,
    candleFlameColor: 0xf8f4e8,
    emberColor: 0xdfe4ec,
    whitePiece: { color: 0xf8f9fb, roughness: 0.24, metalness: 0.14 },
    blackPiece: { color: 0x1e2127, roughness: 0.23, metalness: 0.34 },
    goldTrim: { color: 0xd8dee6, roughness: 0.18, metalness: 0.94 },
    silverTrim: { color: 0xe8edf4, roughness: 0.16, metalness: 0.95 },
    lightTile: { color: 0xedeff3, roughness: 0.30, metalness: 0.10 },
    darkTile: { color: 0x1b1e24, roughness: 0.24, metalness: 0.25 },
    stoneTint: [1.04, 1.02, 0.98],
    floorTint: [1.02, 1.01, 0.98],
    timberTint: [1.0, 0.98, 0.94],
    trailPalette: {
      whitePiece: { wisp: 0x171a20, primary: 0x3b414c, glint: 0xd6dee9 },
      blackPiece: { wisp: 0xe4eaf2, primary: 0xffffff, glint: 0xf5f8fc }
    },
    pathPalette: {
      whitePiece: { core: 0x181b21, rim: 0xd2dae6, tileFrom: 0x20242c, tileTo: 0x626b7a, beam: 0x252a33 },
      blackPiece: { core: 0xffffff, rim: 0xd8e0ec, tileFrom: 0xe0e5ed, tileTo: 0xffffff, beam: 0xf5f8fc }
    }
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald',
    subtitle: 'Verdant Cloister & Pewter Stone',
    description: 'Weathered grey cloister stone bathed in restrained emerald-tinted twilight through tall Gothic tracery.',
    moodNotes: 'Cloister twilight · Mossy grey stone · Antique silver & gold',
    swatch: '#789684',
    accentHex: '#c8be86',
    background: 0x070a09,
    fogColor: 0x0a0f0d,
    fogDensity: 0.015,
    exposure: 1.23,
    hemiSky: 0xd8e4dc,
    hemiGround: 0x151b18,
    hemiIntensity: 0.66,
    keyColor: 0xf2f7f2,
    keyIntensity: 2.54,
    rimColor: 0xc2d4c8,
    rimIntensity: 0.84,
    southColor: 0xdce5dd,
    southIntensity: 0.54,
    hearthLightColor: 0xdcd8b4,
    hearthIntensity: 4.4,
    chandelierLightColor: 0xe6eee4,
    chandelierIntensity: 4.1,
    windowLightColor: 0xd5e8dc,
    windowIntensity: 4.6,
    windowGlassEmissive: 0xc7ded0,
    candleFlameColor: 0xecf0d8,
    emberColor: 0xbdd0c2,
    whitePiece: { color: 0xf0f2ee, roughness: 0.28, metalness: 0.09 },
    blackPiece: { color: 0x141816, roughness: 0.24, metalness: 0.30 },
    goldTrim: { color: 0xcbb776, roughness: 0.23, metalness: 0.90 },
    silverTrim: { color: 0xc8d2cc, roughness: 0.21, metalness: 0.92 },
    lightTile: { color: 0xdce0dc, roughness: 0.33, metalness: 0.07 },
    darkTile: { color: 0x131816, roughness: 0.25, metalness: 0.22 },
    stoneTint: [0.98, 0.98, 0.88],
    floorTint: [0.96, 0.96, 0.88],
    timberTint: [0.98, 0.96, 0.86],
    trailPalette: {
      whitePiece: { wisp: 0x111614, primary: 0x2a352f, glint: 0xd8cd96 },
      blackPiece: { wisp: 0xdfe7e2, primary: 0xf7faf7, glint: 0xd8e6dc }
    },
    pathPalette: {
      whitePiece: { core: 0x131816, rim: 0xcfb97a, tileFrom: 0x181f1c, tileTo: 0x5c6b62, beam: 0x1c2420 },
      blackPiece: { core: 0xf3f6f4, rim: 0xcbd5ce, tileFrom: 0xd6ded9, tileTo: 0xf8fbf9, beam: 0xedf2ef }
    }
  },
  crimson: {
    id: 'crimson',
    name: 'Crimson',
    subtitle: 'Sovereign Hearth & Burnished Gold',
    description: 'Deep cathedral shadows warmed by an ember-red great fireplace and gleaming sovereign gold borders.',
    moodNotes: 'Crimson hearth embers · Charcoal masonry · Sovereign gold',
    swatch: '#8f252c',
    accentHex: '#d4af37',
    background: 0x0a0708,
    fogColor: 0x0f0a0b,
    fogDensity: 0.016,
    exposure: 1.24,
    hemiSky: 0xe2d8d8,
    hemiGround: 0x1d1415,
    hemiIntensity: 0.60,
    keyColor: 0xfaf0eb,
    keyIntensity: 2.58,
    rimColor: 0xd4c4c4,
    rimIntensity: 0.78,
    southColor: 0xe6d2cb,
    southIntensity: 0.50,
    hearthLightColor: 0xe88672,
    hearthIntensity: 5.8,
    chandelierLightColor: 0xf2d3be,
    chandelierIntensity: 4.4,
    windowLightColor: 0xe4dfe0,
    windowIntensity: 3.4,
    windowGlassEmissive: 0xd8cfd0,
    candleFlameColor: 0xf8d4a4,
    emberColor: 0xe09074,
    whitePiece: { color: 0xf4f0ec, roughness: 0.28, metalness: 0.08 },
    blackPiece: { color: 0x171314, roughness: 0.22, metalness: 0.30 },
    goldTrim: { color: 0xd6ae40, roughness: 0.22, metalness: 0.92 },
    silverTrim: { color: 0xcfc8c8, roughness: 0.22, metalness: 0.90 },
    lightTile: { color: 0xe2dddc, roughness: 0.33, metalness: 0.07 },
    darkTile: { color: 0x171213, roughness: 0.24, metalness: 0.23 },
    stoneTint: [1.04, 0.95, 0.86],
    floorTint: [1.02, 0.94, 0.86],
    timberTint: [1.02, 0.92, 0.82],
    trailPalette: {
      whitePiece: { wisp: 0x151011, primary: 0x382524, glint: 0xe5bc52 },
      blackPiece: { wisp: 0xeee8e6, primary: 0xfff8f2, glint: 0xf4d282 }
    },
    pathPalette: {
      whitePiece: { core: 0x161112, rim: 0xdfb64a, tileFrom: 0x1f1617, tileTo: 0xb88f30, beam: 0x221718 },
      blackPiece: { core: 0xf7f4f2, rim: 0xd8d0ce, tileFrom: 0xdfd9d7, tileTo: 0xfffaf6, beam: 0xf3eeec }
    }
  }
};

export function normalizeRealmId(id?: string | null): RealmId {
  if (id === 'obsidian' || id === 'astral' || id === 'emerald' || id === 'crimson') {
    return id;
  }
  // Legacy finish aliases map seamlessly to the 4 Sanctum Realms
  if (id === 'sterling' || id === 'noir') return 'astral';
  return 'obsidian';
}

export const REALM_LIST: RealmConfig[] = [
  SANCTUM_REALMS.obsidian,
  SANCTUM_REALMS.astral,
  SANCTUM_REALMS.emerald,
  SANCTUM_REALMS.crimson
];

export const DIFFICULTY_LIST: { id: DifficultyId; label: string; shortLabel: string; description: string }[] = [
  { id: 'novice', label: 'Novice AI', shortLabel: 'Novice', description: 'Forgiving tactical depth ideal for relaxed matches.' },
  { id: 'tactician', label: 'Tactician AI', shortLabel: 'Tactician', description: 'Balanced positional play with sharp capture threats.' },
  { id: 'grandmaster', label: 'Master AI', shortLabel: 'Master', description: 'Deep alpha-beta search with ruthless endgame precision.' },
  { id: 'local2p', label: 'Local Multiplayer', shortLabel: '2P Local', description: 'Two players share the board in pass-and-play mode.' }
];

// Piece-square tables (White perspective, r=0 is rank 8, r=7 is rank 1)
const PST_PAWN = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 22, 22, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0]
];

const PST_KNIGHT = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50]
];

const PST_BISHOP = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20]
];

const PST_ROOK = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0]
];

const PST_QUEEN = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20]
];

const PST_KING = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20]
];

const PIECE_VALUES: Record<string, number> = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 20000
};

const PST_MAP: Record<string, number[][]> = {
  pawn: PST_PAWN,
  knight: PST_KNIGHT,
  bishop: PST_BISHOP,
  rook: PST_ROOK,
  queen: PST_QUEEN,
  king: PST_KING
};

export interface BoardCell {
  type: string;
  color: 'w' | 'b';
  hasMoved?: boolean;
}

export interface SimpleMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  capture?: boolean;
}

export function evaluateVirtualBoard(vBoard: (BoardCell | null)[][], perspectiveColor: 'w' | 'b'): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = vBoard[r][c];
      if (!p) continue;
      const base = PIECE_VALUES[p.type] || 0;
      const pst = PST_MAP[p.type];
      const posBonus = pst ? pst[p.color === 'w' ? r : 7 - r][c] : 0;
      const val = base + posBonus;
      score += p.color === perspectiveColor ? val : -val;
    }
  }
  return score;
}

export function formatMoveSAN(
  pieceType: string,
  fromR: number,
  fromC: number,
  toR: number,
  toC: number,
  isCapture: boolean,
  isCheck: boolean,
  isCheckmate: boolean,
  isCastling = false
): string {
  const files = 'abcdefgh';
  const toSq = `${files[toC]}${8 - toR}`;
  let san = '';
  if (isCastling) {
    san = toC > fromC ? 'O-O' : 'O-O-O';
  } else {
    const letterMap: Record<string, string> = {
      king: 'K',
      queen: 'Q',
      rook: 'R',
      bishop: 'B',
      knight: 'N',
      pawn: ''
    };
    const prefix = letterMap[pieceType] ?? '';
    if (pieceType === 'pawn' && isCapture) {
      san = `${files[fromC]}x${toSq}`;
    } else {
      san = `${prefix}${isCapture ? 'x' : ''}${toSq}`;
    }
  }
  if (isCheckmate) san += '#';
  else if (isCheck) san += '+';
  return san;
}

export const PIECE_GLYPHS: Record<string, { w: string; b: string }> = {
  king: { w: '♔', b: '♚' },
  queen: { w: '♕', b: '♛' },
  rook: { w: '♖', b: '♜' },
  bishop: { w: '♗', b: '♝' },
  knight: { w: '♘', b: '♞' },
  pawn: { w: '♙', b: '♟' }
};

export const PIECE_MATERIAL_POINTS: Record<string, number> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 0
};
