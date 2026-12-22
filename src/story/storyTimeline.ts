import type { ChessPieceType, SurvivingPieceSummary } from '../types/gameFlow';

export type StorySceneId =
  | 'scene_01_war_declaration'
  | 'scene_02_spy_discovers_reason'
  | 'scene_03_blood_moon_message'
  | 'scene_04_pigeon_arrives'
  | 'scene_05_kings_reply'
  | 'scene_06_spy_return_discovered'
  | 'scene_07_spy_returns_crowned'
  | 'scene_08_king_orders_mobilization'
  | 'scene_09_first_army_advances'
  | 'scene_10_sunrise_armies_meet'
  | 'scene_11_chessboard_transformation';

export type CeasefireSceneId =
  | 'ceasefire_01_board_return'
  | 'ceasefire_02_survivors_face'
  | 'ceasefire_03_royal_handshake'
  | 'ceasefire_04_peace_dawn';

export interface StorySceneDefinition {
  id: StorySceneId;
  index: number;
  chapterNumeral: string;
  title: string;
  purpose: string;
  location: string;
  startTime: number;
  endTime: number;
  startCondition: string;
  completionCondition: string;
  requiredProps: string[];
  cameraShots: string[];
  nextTransition: string;
}

export interface StoryCaptionBeat {
  start: number;
  end: number;
  text: string;
}

export const EXACT_STORY_COPY = {
  kingsReplyMessage:
    'Return to the crown immediately. Your mission is complete. Return safely.',
  kingsMobilizationOrder:
    'Mobilize the army. March to the battlefield. Protect the crown and minimize unnecessary losses.',
  gameplayOpeningCommand:
    'Your kingdom stands at the edge of war. March forward, protect your comrades, and preserve your army. Victory matters — but avoid unnecessary casualties.',
  ceasefireFinalMessage:
    'The battle is over. The cost of victory is remembered. Let this ceasefire be the beginning of peace.',
} as const;

export const OPENING_SCENES: StorySceneDefinition[] = [
  {
    id: 'scene_01_war_declaration',
    index: 1,
    chapterNumeral: 'I',
    title: 'The War Declaration',
    purpose: 'First Kingdom receives the sealed war declaration scroll and begins war preparations.',
    location: 'First Kingdom Royal Castle & Great Hall',
    startTime: 0.0,
    endTime: 13.0,
    startCondition: 'Establishing exterior reveal followed by court assembly in Kingdom 1 Great Hall.',
    completionCondition: 'Messenger transfers scroll, King unrolls/reads contents, court reacts, scroll re-rolled.',
    requiredProps: ['royal_war_scroll'],
    cameraShots: ['exterior_establishing', 'hall_entry_track', 'scroll_transfer', 'seal_closeup', 'scroll_read_cu', 'court_reaction'],
    nextTransition: 'Soft fade after scroll is rolled and preparations begin',
  },
  {
    id: 'scene_02_spy_discovers_reason',
    index: 2,
    chapterNumeral: 'II',
    title: 'The Spy Discovers the Reason',
    purpose: 'Opposing-kingdom spy observes Kingdom 1 military activity and uncovers the real cause of war.',
    location: 'Opposing Border Overwatch near First Kingdom',
    startTime: 13.0,
    endTime: 21.5,
    startCondition: 'Concealed border ridge overlooking Kingdom 1 assembly camp.',
    completionCondition: 'Spy witnesses military preparations, uncovers war cause, records intelligence.',
    requiredProps: ['spy_field_dossier', 'military_camp_props'],
    cameraShots: ['overwatch_establishing', 'spy_concealed_cu', 'camp_telemetry_pov', 'spy_record_note'],
    nextTransition: 'Dusk-to-night Blood Moon lighting transition',
  },
  {
    id: 'scene_03_blood_moon_message',
    index: 3,
    chapterNumeral: 'III',
    title: 'The Blood Moon Message',
    purpose: 'Spy writes the intelligence report under the Blood Moon, fastens it to a pigeon, and tracks its flight.',
    location: 'Borderland Night Sky under Full Blood Moon',
    startTime: 21.5,
    endTime: 32.5,
    startCondition: 'Blood Moon rises crimson above border battlements.',
    completionCondition: 'Message written, folded, tied to pigeon leg, and tracked continuously in flight toward Kingdom 2.',
    requiredProps: ['pigeon_message_spy', 'carrier_pigeon', 'blood_moon_sky'],
    cameraShots: ['blood_moon_establish', 'write_fold_cu', 'leg_attachment_cu', 'pigeon_launch', 'continuous_flight_track'],
    nextTransition: 'Continuous tracking approach into Kingdom 2 castle window',
  },
  {
    id: 'scene_04_pigeon_arrives',
    index: 4,
    chapterNumeral: 'IV',
    title: 'The Pigeon Arrives',
    purpose: 'Carrier pigeon delivers the report through the blood-moon chamber to the Second King.',
    location: 'Second Kingdom Castle & Throne Chamber',
    startTime: 32.5,
    endTime: 44.5,
    startCondition: 'Pigeon glides through Kingdom 2 arched window lit by the Full Blood Moon.',
    completionCondition: 'Pigeon lands on guard, message removed from leg, delivered, unfolded, read by King, court reacts.',
    requiredProps: ['carrier_pigeon', 'pigeon_message_spy', 'blood_moon_window_light'],
    cameraShots: ['window_blood_moon_entry', 'pigeon_land_guard', 'leg_remove_cu', 'deliver_to_king', 'message_unfold_read_cu', 'court_grave_reaction'],
    nextTransition: 'Match-cut onto the royal writing desk in Kingdom 2 chamber',
  },
  {
    id: 'scene_05_kings_reply',
    index: 5,
    chapterNumeral: 'V',
    title: "The King's Reply",
    purpose: 'Second King writes, approves, and dispatches the recall order to the spy via carrier pigeon.',
    location: 'Second Kingdom Throne Chamber & Night Sky',
    startTime: 44.5,
    endTime: 55.0,
    startCondition: 'King commands the royal recall message to be inscribed.',
    completionCondition: 'Reply written, approved, folded, tied to pigeon leg, released, and tracked back toward spy.',
    requiredProps: ['pigeon_message_reply', 'carrier_pigeon', 'blood_moon_sky'],
    cameraShots: ['reply_writing_cu', 'king_approval', 'fold_and_tie_cu', 'window_release', 'return_flight_track'],
    nextTransition: 'Continuous descent tracking shot into First Kingdom assembly outskirts',
  },
  {
    id: 'scene_06_spy_return_discovered',
    index: 6,
    chapterNumeral: 'VI',
    title: "The Spy's Return Discovered",
    purpose: 'Spy receives the recall order, prepares to depart, and is spotted by a Kingdom 1 soldier who alerts the Knight.',
    location: 'First Kingdom Military Assembly Area',
    startTime: 55.0,
    endTime: 65.5,
    startCondition: 'Pigeon descends to the concealed spy beside Kingdom 1 assembly camp.',
    completionCondition: 'Spy reads reply, packs to leave; witness soldier alerts Knight commander who rallies army urgency.',
    requiredProps: ['carrier_pigeon', 'pigeon_message_reply', 'military_camp_props'],
    cameraShots: ['pigeon_return_spy', 'spy_reads_reply', 'witness_soldier_spot', 'report_to_knight', 'knight_turns_army'],
    nextTransition: 'Cross-fade after Knight alerts command',
  },
  {
    id: 'scene_07_spy_returns_crowned',
    index: 7,
    chapterNumeral: 'VII',
    title: 'Knighting of the Spy',
    purpose: 'Spy returns to Kingdom 2, reports mission completion, and is formally appointed Royal Knight.',
    location: 'Second Kingdom Throne Chamber',
    startTime: 65.5,
    endTime: 76.0,
    startCondition: 'Spy approaches Kingdom 2 throne and kneels before the King and court.',
    completionCondition: 'King acknowledges service, bestows Royal Knight insignia & blade; spy rises as Royal Knight.',
    requiredProps: ['knight_insignia_blade', 'spy_knight_rig'],
    cameraShots: ['spy_approach_throne', 'king_acknowledges', 'insignia_bestowal_cu', 'knight_rise_salute', 'court_recognition'],
    nextTransition: 'Smooth dolly pullback into Kingdom 2 war council mobilization',
  },
  {
    id: 'scene_08_king_orders_mobilization',
    index: 8,
    chapterNumeral: 'VIII',
    title: 'The Royal Mobilization',
    purpose: 'Second King orders Bishop, Rook, newly knighted Spy, and soldiers to mobilize and minimize losses.',
    location: 'Second Kingdom Throne Chamber & Gates',
    startTime: 76.0,
    endTime: 85.5,
    startCondition: 'Newly appointed Spy-Knight stands beside Bishop, Rook, and Pawns in formation.',
    completionCondition: 'King rises, delivers mobilization order, ranks equip and march out through castle gates.',
    requiredProps: ['spy_knight_rig', 'military_banners'],
    cameraShots: ['court_command_wide', 'spy_knight_continuity_ms', 'king_order_hero', 'army_march_gates'],
    nextTransition: 'Soft cut to First Kingdom throne room as Knight delivers spy report',
  },
  {
    id: 'scene_09_first_army_advances',
    index: 9,
    chapterNumeral: 'IX',
    title: 'The First Army Advances',
    purpose: 'First Kingdom Knight reports the spy breach; First King launches his army to the border.',
    location: 'First Kingdom Throne Chamber & War Gates',
    startTime: 85.5,
    endTime: 94.5,
    startCondition: 'Kingdom 1 Knight commander kneels before First King with intelligence breach report.',
    completionCondition: 'First King commands Bishop, Rook, mounted Knights, and Pawns; army advances out the gates.',
    requiredProps: ['military_banners'],
    cameraShots: ['knight_report_first_king', 'court_mounts_up', 'first_army_gate_march'],
    nextTransition: 'Fade through golden dawn mist onto the open border battlefield',
  },
  {
    id: 'scene_10_sunrise_armies_meet',
    index: 10,
    chapterNumeral: 'X',
    title: 'Sunrise: Armies Meet',
    purpose: 'Blood Moon fades to golden sunrise; both armies arrive in unified gold facing each other.',
    location: 'Border Battlefield at Sunrise',
    startTime: 94.5,
    endTime: 104.5,
    startCondition: 'Wide aerial view of golden sunrise over the border plain as Blood Moon vanishes.',
    completionCondition: 'Both unified-gold armies form facing lines; close-ups of every rank; two Kings lock gazes.',
    requiredProps: ['sunrise_battlefield_sky', 'unified_gold_armies'],
    cameraShots: ['sunrise_aerial_wide', 'opposing_march_glide', 'rank_closeups', 'two_kings_faceoff'],
    nextTransition: 'Seamless rising crane shot initiating the sacred transformation',
  },
  {
    id: 'scene_11_chessboard_transformation',
    index: 11,
    chapterNumeral: 'XI',
    title: 'The Sacred Transformation',
    purpose: 'Battlefield becomes the Obsidian Altar chessboard inside the Great Hall as 32 golden warriors morph into chess pieces.',
    location: 'Great Hall & Obsidian Altar',
    startTime: 104.5,
    endTime: 116.0,
    startCondition: 'Camera cranes upward above the 32 unified golden warriors on the sunrise field.',
    completionCondition: 'Grid, golden runes, A–H/1–8 coordinates & Great Hall emerge; all 32 morph into White/Black chess pieces.',
    requiredProps: ['unified_gold_armies', 'obsidian_altar_grid'],
    cameraShots: ['rising_transformation_crane', 'shockwave_morph_orbit', 'final_match_handover'],
    nextTransition: 'Handover into configured chess match or Main Menu showcase',
  },
];

export const STORY_TOTAL_DURATION = OPENING_SCENES[OPENING_SCENES.length - 1].endTime; // 116.0s
export const CEASEFIRE_TOTAL_DURATION = 24.0;

export const OPENING_CAPTIONS: StoryCaptionBeat[] = [
  { start: 0.4, end: 3.4, text: 'At the edge of twilight, two proud kingdoms stand divided across the border chasm.' },
  { start: 3.6, end: 7.2, text: 'Within the First Kingdom’s Great Hall, a royal courier bears a sealed edict of war.' },
  { start: 7.3, end: 11.0, text: '“By seal and sovereign decree, the border dispute is answered with steel.”' },
  { start: 11.1, end: 13.0, text: 'The court rises in grim resolve as banners stir for mobilization.' },

  { start: 13.3, end: 17.2, text: 'Beyond the ridge, a lone spy of the opposing crown watches the war camp gather.' },
  { start: 17.3, end: 21.3, text: 'Beneath the supply convoys, the spy uncovers the hidden pretext behind the invasion.' },

  { start: 21.8, end: 26.2, text: 'Under a crimson Blood Moon, every detail is inscribed and bound to a swift courier.' },
  { start: 26.3, end: 32.3, text: 'Released into the night sky, the carrier pigeon wings across the borderland toward home.' },

  { start: 32.8, end: 36.8, text: 'Through the moonlit lancets of the Second Citadel, the winged messenger arrives.' },
  { start: 36.9, end: 41.2, text: 'A sentinel retrieves the dispatch and places the spy’s warning in the King’s hands.' },
  { start: 41.3, end: 44.3, text: 'Reading the true cause of the march, the Second King sees war cannot be avoided.' },

  { start: 44.8, end: 49.4, text: `“${EXACT_STORY_COPY.kingsReplyMessage}”` },
  { start: 49.5, end: 54.8, text: 'Sealed and fastened once more, the pigeon carries the royal recall back through the night.' },

  { start: 55.3, end: 59.6, text: 'At the enemy camp’s edge, the spy reads the King’s command and prepares to slip away.' },
  { start: 59.7, end: 65.3, text: 'A sharp-eyed sentinel witnesses the exchange—and hastens to alert his Knight commander.' },

  { start: 65.8, end: 70.6, text: 'Returned safely to the throne, the faithful spy kneels before the opposing crown.' },
  { start: 70.7, end: 75.8, text: 'For loyalty and service, the King bestows the crest and blade of a Royal Knight.' },

  { start: 76.2, end: 81.4, text: `“${EXACT_STORY_COPY.kingsMobilizationOrder}”` },
  { start: 81.5, end: 85.3, text: 'Led by their newly knighted sentinel, the Second Kingdom’s legions march through the gates.' },

  { start: 85.8, end: 90.2, text: 'Informed of the spy’s escape, the First King orders his mounted vanguard to advance.' },
  { start: 90.3, end: 94.3, text: 'Warhorns echo through stone arches as the First Kingdom’s host takes the field.' },

  { start: 94.8, end: 99.6, text: 'The Blood Moon fades into golden dawn. Two armies meet clad in shared royal gold.' },
  { start: 99.7, end: 104.3, text: 'King, Queen, Bishop, Knight, Rook, and Pawn stand poised as two sovereigns lock gazes.' },

  { start: 104.8, end: 110.2, text: 'Gold awakens stone—the Obsidian Altar rises and sixty-four sacred squares ignite.' },
  { start: 110.3, end: 115.6, text: 'Thirty-two warriors take their timeless forms. Command wisely—and spare your realm.' },
];

export const CEASEFIRE_CAPTIONS: StoryCaptionBeat[] = [
  { start: 0.3, end: 5.8, text: 'The clash of stone subsides. The Obsidian Altar returns the surviving host to the open plain.' },
  { start: 6.0, end: 11.6, text: 'Amidst fallen comrades, the highest surviving champions step forward for both crowns.' },
  { start: 11.8, end: 17.8, text: 'Across the border line, rivals clasp hands in formal truce—honoring valor over slaughter.' },
  { start: 18.0, end: 24.0, text: EXACT_STORY_COPY.ceasefireFinalMessage },
];

export const PIECE_RANK_VALUE: Record<ChessPieceType, number> = {
  queen: 9,
  rook: 5,
  bishop: 3.3,
  knight: 3,
  pawn: 1,
  king: 0,
};

/**
 * Selects the highest-value surviving non-King piece for a given side.
 * Falls back to 'king' only if no surviving non-King piece remains on the board.
 */
export function selectCeasefireRepresentative(
  survivingPieces: SurvivingPieceSummary[],
  side: 'w' | 'b'
): SurvivingPieceSummary {
  const candidates = survivingPieces.filter((p) => p.color === side && p.type !== 'king');
  if (candidates.length === 0) {
    const survivingKing = survivingPieces.find((p) => p.color === side && p.type === 'king');
    return (
      survivingKing ?? {
        type: 'king',
        color: side,
        row: side === 'w' ? 7 : 0,
        col: 4,
      }
    );
  }
  let best = candidates[0];
  let bestVal = PIECE_RANK_VALUE[best.type] ?? 0;
  for (let i = 1; i < candidates.length; i++) {
    const val = PIECE_RANK_VALUE[candidates[i].type] ?? 0;
    if (val > bestVal) {
      best = candidates[i];
      bestVal = val;
    }
  }
  return best;
}

export function formatMatchDurationLabel(minutes: number): string {
  if (!minutes || minutes <= 0) return 'Unlimited';
  return `${minutes} min`;
}

export function getOpeningSceneForTime(t: number): StorySceneDefinition {
  for (let i = OPENING_SCENES.length - 1; i >= 0; i--) {
    if (t >= OPENING_SCENES[i].startTime) {
      return OPENING_SCENES[i];
    }
  }
  return OPENING_SCENES[0];
}
