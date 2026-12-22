import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

test('Minimal Fallen Kingdom HUD in src/App.tsx & Consolidated 8-Section OptionsModal exclude bloated cards, speed sliders, and lobby', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const optionsTsx = fs.readFileSync(path.join(ROOT, 'src/components/OptionsModal.tsx'), 'utf-8');

  // Minimal Gameplay HUD: Status plate + single Options button + collapsible Camera selector
  for (const requiredId of [
    'status-pill',
    'btn-options',
    'btn-cam-collapse',
    'controls-hint',
    'btn-cam-player',
    'btn-cam-top',
    'btn-cam-side',
    'btn-cam-wide'
  ]) {
    assert.ok(appTsx.includes(`id="${requiredId}"`), `Missing required minimal HUD control #${requiredId}`);
  }

  // Legacy cluttered gameplay HUD drawers/trays must remain removed from App.tsx
  for (const removedId of [
    'captured-tray',
    'wc-move-drawer',
    'btn-pause',
    'cam-speed-wrap',
    'input-cam-speed',
    'rot-speed-wrap',
    'input-rot-speed',
    'script-bar',
    'btn-script-modal',
    'btn-script-prev',
    'btn-script-next',
    'btn-lobby',
    'lobby-modal',
    'room-pill',
    'btn-checkmate-stepback'
  ]) {
    assert.ok(!appTsx.includes(removedId), `Deprecated/forbidden UI element #${removedId} found in App.tsx`);
  }

  // Consolidated OptionsModal hosts all 8 sections & gameplay controls
  for (const sectionId of [
    "id: 'match'",
    "id: 'players'",
    "id: 'gameplay'",
    "id: 'camera'",
    "id: 'audio'",
    "id: 'visuals'",
    "id: 'accessibility'",
    "id: 'controls'"
  ]) {
    assert.ok(optionsTsx.includes(sectionId), `OptionsModal missing section ${sectionId}`);
  }
  for (const optCtrl of ['btn-side-toggle', 'btn-ai-move', 'btn-reset', 'btn-hide-ui', 'btn-undo', 'btn-hint']) {
    assert.ok(optionsTsx.includes(`id="${optCtrl}"`), `OptionsModal missing consolidated control #${optCtrl}`);
  }
  assert.ok(optionsTsx.includes('storyMusicVolume'), 'OptionsModal Audio section must include separate Story Mode Music Volume slider');
});

test('All 7 compressed 3D assets (.glb.gz.b64) decode and gunzip to valid glTF 2.0 binary models', () => {
  const expectedModels = [
    'option8_cathedral',
    'pawn_white',
    'rook_white',
    'knight_white',
    'bishop_white',
    'queen_white',
    'king_white'
  ];

  for (const name of expectedModels) {
    const b64Path = path.join(ROOT, 'public/assets/glb', `${name}.glb.gz.b64`);
    assert.ok(fs.existsSync(b64Path), `Missing 3D asset ${b64Path}`);
    const b64Text = fs.readFileSync(b64Path, 'utf-8').trim();
    assert.ok(b64Text.length > 1000, `Asset ${name}.glb.gz.b64 is unexpectedly small`);

    const gzBuf = Buffer.from(b64Text, 'base64');
    const glbBuf = zlib.gunzipSync(gzBuf);

    const magic = glbBuf.toString('ascii', 0, 4);
    const version = glbBuf.readUInt32LE(4);
    const totalLen = glbBuf.readUInt32LE(8);
    assert.equal(magic, 'glTF', `Invalid glTF magic header for ${name}`);
    assert.equal(version, 2, `Invalid glTF version for ${name}`);
    assert.equal(totalLen, glbBuf.length, `Mismatched glTF byte length for ${name}`);
  }
});

test('Story timeline enforces 11 non-duplicated chronological scenes, separate scroll/pigeon props, and exact required quotes', () => {
  const timelineSrc = fs.readFileSync(path.join(ROOT, 'src/story/storyTimeline.ts'), 'utf-8');
  const directorSrc = fs.readFileSync(path.join(ROOT, 'src/story/storyDirector.ts'), 'utf-8');
  const overlaySrc = fs.readFileSync(path.join(ROOT, 'src/components/StoryOverlay.tsx'), 'utf-8');

  // Verify 11 distinct chronological scene IDs exist
  const expectedIds = [
    'scene_01_war_declaration',
    'scene_02_spy_discovers_reason',
    'scene_03_blood_moon_message',
    'scene_04_pigeon_arrives',
    'scene_05_kings_reply',
    'scene_06_spy_return_discovered',
    'scene_07_spy_returns_crowned',
    'scene_08_king_orders_mobilization',
    'scene_09_first_army_advances',
    'scene_10_sunrise_armies_meet',
    'scene_11_chessboard_transformation'
  ];
  for (const id of expectedIds) {
    assert.ok(timelineSrc.includes(id), `Missing scene ${id} in storyTimeline.ts`);
  }

  // Exact mandatory narrative lines
  assert.ok(
    timelineSrc.includes('Return to the crown immediately. Your mission is complete. Return safely.'),
    'Missing exact King reply quote'
  );
  assert.ok(
    timelineSrc.includes('Mobilize the army. March to the battlefield. Protect the crown and minimize unnecessary losses.'),
    'Missing exact King mobilization quote'
  );
  assert.ok(
    timelineSrc.includes('Your kingdom stands at the edge of war. March forward, protect your comrades, and preserve your army. Victory matters — but avoid unnecessary casualties.'),
    'Missing exact gameplay opening directive'
  );
  assert.ok(
    timelineSrc.includes('The battle is over. The cost of victory is remembered. Let this ceasefire be the beginning of peace.'),
    'Missing exact ceasefire final message'
  );

  // Zero geometric wipes or motion blur hiding story beats
  assert.ok(directorSrc.includes('whipBlur: 0'), 'StoryDirector must keep whipBlur at 0');
  assert.ok(directorSrc.includes('animusPulse: 0'), 'StoryDirector must keep animusPulse at 0');
  assert.ok(!overlaySrc.includes('AnimusTransitionVeil'), 'StoryOverlay must not mount AnimusTransitionVeil over story beats');

  // Separate Scroll vs Pigeon Message rigs & Spy->Knight promotion continuity
  assert.ok(directorSrc.includes('createAnimatedWarScroll'), 'Missing separate War Scroll rig');
  assert.ok(directorSrc.includes('createPigeonMessageRig'), 'Missing separate Pigeon Message rig');
  assert.ok(directorSrc.includes('promoteSpyToRoyalKnight'), 'Missing Spy->Knight continuity promotion');
});

test('Gameplay timer, opening directive banner, ceasefire representative selection, and result overlay are wired cleanly', () => {
  const wizardSrc = fs.readFileSync(path.join(ROOT, 'src/components/NewGameWizard.tsx'), 'utf-8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const resultSrc = fs.readFileSync(path.join(ROOT, 'src/components/MatchResultOverlay.tsx'), 'utf-8');
  const engineSrc = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');

  assert.ok(wizardSrc.includes('btn-duration-${opt.minutes}'), 'Missing duration button template in NewGameWizard');
  for (const mins of [0, 5, 10, 15, 30]) {
    assert.ok(wizardSrc.includes(`minutes: ${mins}`), `Missing duration option ${mins} in NewGameWizard`);
  }
  assert.ok(appSrc.includes('war-command-banner'), 'Missing pre-first-move directive banner in App.tsx');
  assert.ok(appSrc.includes('resolveTimedCeasefire'), 'Missing timed ceasefire hook in App.tsx');
  assert.ok(resultSrc.includes('timed_ceasefire'), 'Missing timed_ceasefire handling in MatchResultOverlay.tsx');
  assert.ok(resultSrc.includes('ceasefireFinalMessage'), 'Missing exact ceasefire quote in MatchResultOverlay.tsx');
  assert.ok(engineSrc.includes('playFallenComradeTribute'), 'Missing high-value capture tribute cue in engine');
  assert.ok(engineSrc.includes('playPawnMarchCadence'), 'Missing pawn comradeship march cue in engine');
});

test('Anti-stall timing, pigeon camera continuity, altar scale, interactive scrubber, and restrained status plate are wired', () => {
  const engineSrc = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const directorSrc = fs.readFileSync(path.join(ROOT, 'src/story/storyDirector.ts'), 'utf-8');
  const envSrc = fs.readFileSync(path.join(ROOT, 'src/story/campaignEnvironments.ts'), 'utf-8');
  const overlaySrc = fs.readFileSync(path.join(ROOT, 'src/components/StoryOverlay.tsx'), 'utf-8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const soundSrc = fs.readFileSync(path.join(ROOT, 'src/soundEngine.ts'), 'utf-8');

  assert.ok(!engineSrc.includes('afterDrawSoftwareGl'), 'Blocking fenceSync stall loop must remain removed');
  assert.ok(directorSrc.includes('s03_flight_track'), 'Scene 03 pigeon flight must apply s03_flight_track camera shot');
  assert.ok(directorSrc.includes('s05_flight_track'), 'Scene 05 pigeon flight must apply s05_flight_track camera shot');
  assert.ok(directorSrc.includes('fieldPos'), 'Scene 10 units must ground onto fieldPos before stepping onto the Altar');
  assert.ok(envSrc.includes('const sqSize = 0.34;'), 'Altar reveal squares must match live 0.34m board scale');
  assert.ok(overlaySrc.includes('onSeekProgress'), 'StoryOverlay must support interactive chapter/timeline seeking');
  assert.ok(!appSrc.includes('fadeOpacity: 1'), 'App.tsx must initialize story fadeOpacity to 0 to prevent black-screen lock');
  assert.ok(appSrc.includes('wc-turn-plate'), 'App.tsx must render the compact dark-metal status plate');
  assert.ok(soundSrc.includes('storyMusicVolume'), 'soundEngine must separate storyMusicVolume from gameplay musicVolume');
});

test('Victorian Antique Bronze Wall Sconce replaces triple-candle wall holder and mobile landscape 2-column Options CSS is wired', () => {
  const hallSrc = fs.readFileSync(path.join(ROOT, 'src/greatHallBuilder.ts'), 'utf-8');
  const sconceSrc = fs.readFileSync(path.join(ROOT, 'src/story/victorianWallSconce.ts'), 'utf-8');

  assert.ok(hallSrc.includes('createVictorianWallSconce'), 'greatHallBuilder.ts must use createVictorianWallSconce');
  assert.ok(!hallSrc.includes('crossBar'), 'Legacy triple-candle horizontal crossBar holder must be removed');
  assert.ok(!hallSrc.includes('[-0.26, 0, 0.26]'), 'Legacy 3-candle wall loop must be removed');
  assert.ok(sconceSrc.includes('amberGlassMat'), 'Victorian sconce must define translucent amber glass shade material');
  assert.ok(sconceSrc.includes('backplateBronzeMat'), 'Victorian sconce must define dark antique bronze backplate material');
  assert.ok(sconceSrc.includes('agedBrassArmMat'), 'Victorian sconce must define aged brass supporting arm material');

  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  assert.ok(
    cssSrc.includes('(max-height: 560px) and (orientation: landscape)'),
    'styles.css must define mobile-first landscape media query layout rules'
  );
  assert.ok(
    cssSrc.includes('grid-template-columns: 164px minmax(0, 1fr)'),
    'styles.css must enforce a compact 2-column Options layout in mobile landscape'
  );
  assert.ok(
    cssSrc.includes('env(safe-area-inset-left)') && cssSrc.includes('env(safe-area-inset-right)'),
    'styles.css must handle horizontal safe-area insets for landscape devices'
  );
});

test('Upgraded carrier pigeon rig, battalion soldiers, distant hilltop mountain citadel, and mid-river island fortress are wired', () => {
  const propsSrc = fs.readFileSync(path.join(ROOT, 'src/story/storyProps.ts'), 'utf-8');
  const envSrc = fs.readFileSync(path.join(ROOT, 'src/story/campaignEnvironments.ts'), 'utf-8');
  const chambersSrc = fs.readFileSync(path.join(ROOT, 'src/story/royalChambers.ts'), 'utf-8');

  // Upgraded anatomical carrier pigeon with procedural plumage textures, primaries, fanned tail, and cere
  assert.ok(propsSrc.includes('getPigeonTextures'), 'storyProps.ts must generate procedural dove plumage/wingbar/tail textures');
  assert.ok(propsSrc.includes('wingTipLeft') && propsSrc.includes('wingTipRight'), 'Carrier pigeon rig must articulate outer primary pinion wrist tips');
  assert.ok(propsSrc.includes('buildArticulatedWing'), 'Carrier pigeon rig must build layered covert/secondary/primary wings');

  // Upgraded Gothic battalion soldiers and military camp props
  assert.ok(propsSrc.includes('export function createBattalionSoldier'), 'storyProps.ts must export createBattalionSoldier');
  assert.ok(propsSrc.includes('export function updateBattalionSoldier'), 'storyProps.ts must export updateBattalionSoldier');
  assert.ok(propsSrc.includes("role?: BattalionRole"), 'Battalion soldiers must support tactical roles (halberdier, shield_warden, standard_bearer, officer)');
  assert.ok(envSrc.includes('campPatrolGuards'), 'BorderSpyEnvironment must deploy animated battalion patrol guards');
  assert.ok(envSrc.includes('battalionFlanks'), 'SunriseBattlefield must deploy flanking battalion honor guards');

  // Two contrasting kingdoms: distant 5,000-mile Mountain Hilltop Citadel & Mid-River Island Fortress with flowing water
  assert.ok(envSrc.includes('export function createAnimatedRiverSurface'), 'campaignEnvironments.ts must export createAnimatedRiverSurface');
  assert.ok(envSrc.includes('export function createDistantHilltopCitadelSilhouette'), 'campaignEnvironments.ts must export createDistantHilltopCitadelSilhouette');
  assert.ok(envSrc.includes('export function createRiverIslandFortressComplex'), 'campaignEnvironments.ts must export createRiverIslandFortressComplex');
  assert.ok(chambersSrc.includes('mountainCitadelOrigin'), 'TwoKingdomsVista must elevate Kingdom 1 on a distant mountain hilltop');
  assert.ok(chambersSrc.includes('riverFortOrigin'), 'TwoKingdomsVista must place Kingdom 2 as a fortress in the middle of a flowing river');
  assert.ok(chambersSrc.includes('createAnimatedRiverSurface'), 'TwoKingdomsVista must render the flowing animated river around the island fortress');

  // Carrier bird must fly directly into & out of the Mid-River Island Fortress rookery
  const directorSrc = fs.readFileSync(path.join(ROOT, 'src/story/storyDirector.ts'), 'utf-8');
  assert.ok(envSrc.includes('rookeryAnchor.getWorldPosition(pigeonPathEnd)'), 'FlightCorridorEnvironment must anchor pigeonPathEnd directly on the River-Island Fortress');
  assert.ok(directorSrc.includes('new THREE.QuadraticBezierCurve3'), 'StoryDirector must fly carrier pigeon along Bezier path into the river fortress');
  assert.ok(directorSrc.includes('riverFortressPos'), 'StoryDirector flight camera must frame the Mid-River Island Fortress arrival');
  assert.ok(!envSrc.includes('vRiverPos.z'), 'River fragment shader must index vec2 vRiverPos with .x and .y, never .z');

  // All Story scrolls, Pigeon Spy Report, King Recall & Ceasefire documents must be coherent Latin
  assert.ok(propsSrc.includes('DECLARATIO REGIA CORONAE'), 'War scroll subtitle must be in Latin');
  assert.ok(propsSrc.includes('REGNUM NOSTRUM BELLO PETITUR.'), 'War scroll Latin proclamation must be present');
  assert.ok(propsSrc.includes('Para vexilla tua ad bellum.'), 'War scroll call to arms must be in Latin');
  assert.ok(propsSrc.includes('NUNTIUS OCCULTUS'), 'Spy report header must be in Latin');
  assert.ok(propsSrc.includes('EXERCITUS AD FINES PROCEDAT.'), 'Spy report tactical dispatch must be in Latin');
  assert.ok(propsSrc.includes('REDE AD CORONAM.'), 'King recall seal letter must be in Latin');
  assert.ok(propsSrc.includes('PACTUM INDUTIARUM'), 'Ceasefire scroll header must be in Latin');
  assert.ok(propsSrc.includes('INDUTIAE INTER REGNA'), 'Ceasefire scroll decree must be in Latin');
  assert.ok(!propsSrc.includes('ROYAL DECLARATION OF WAR'), 'English war scroll header must be replaced with Latin');

  // Fallen Kingdom interior castle infrastructure (Black Chamber in River Fortress)
  assert.ok(chambersSrc.includes('isBrokenSpan'), 'Fallen Kingdom chamber must fracture ceiling vault spans');
  assert.ok(chambersSrc.includes('isShatteredPillar'), 'Fallen Kingdom chamber must include snapped pillars and fallen column drums');
  assert.ok(chambersSrc.includes('fallenChandelierGroup'), 'Fallen Kingdom chamber must include tilted iron chandelier and hanging chains');
  assert.ok(chambersSrc.includes('rubbleClusters'), 'Fallen Kingdom chamber must include fallen masonry rubble and moss patches');
  assert.ok(chambersSrc.includes('vinePaths'), 'Fallen Kingdom chamber must include creeping river-fortress vines');
  assert.ok(chambersSrc.includes('ashPoints'), 'Fallen Kingdom chamber must include drifting ash particles');

  // Fallen Kingdom Great Hall chessboard castle realm in src/greatHallBuilder.ts
  const hallSrc = fs.readFileSync(path.join(ROOT, 'src/greatHallBuilder.ts'), 'utf-8');
  assert.ok(hallSrc.includes("accentStyle: 'obsidian'"), 'Great Hall runner must use obsidian Fallen Kingdom accent style');
  assert.ok(hallSrc.includes('isBrokenTrussSpan'), 'Great Hall must fracture high hammerbeam trusses with roof sky breaches');
  assert.ok(hallSrc.includes('isShatteredColonnette'), 'Great Hall must include shattered outer colonnette and toppled stone drum');
  assert.ok(hallSrc.includes('fallenHallRubble'), 'Great Hall must include outer fallen masonry rubble and moss patches');
  assert.ok(hallSrc.includes('hangingHallChains'), 'Great Hall must include swaying broken forged-iron ceiling chains');
  assert.ok(hallSrc.includes('hallVinePaths'), 'Great Hall must include creeping gnarled vines');
  assert.ok(hallSrc.includes('fallenAshField'), 'Great Hall must include drifting ash motes');
  assert.ok(hallSrc.includes('tilted = false'), 'Great Hall must tilt the South iron/bronze ring chandelier');
  assert.ok(hallSrc.includes('ruinedThroneGroup'), 'Great Hall must feature an abandoned ruined stone royal throne overlooking the Obsidian Altar');
});

test('Storyboard transitions prewarm shaders progressively and use lightweight GPU fades to the next screen', () => {
  const directorSrc = fs.readFileSync(path.join(ROOT, 'src/story/storyDirector.ts'), 'utf-8');
  const veilSrc = fs.readFileSync(path.join(ROOT, 'src/components/AnimusTransitionVeil.tsx'), 'utf-8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  assert.ok(directorSrc.includes('maybePrewarmNextStage'), 'StoryDirector must progressively prewarm upcoming stage shaders');
  assert.ok(directorSrc.includes('manualSeekFade'), 'StoryDirector must smoothly dissolve manual chapter jumps');
  assert.ok(veilSrc.includes("kind === 'fade_dissolve'"), 'AnimusTransitionVeil must support single-layer fade_dissolve mode');
  assert.ok(appSrc.includes("'fade_dissolve'"), 'App.tsx must use lightweight fade_dissolve when transitioning out of Storyboard');
  assert.ok(cssSrc.includes('.animus-kind-fade_dissolve'), 'styles.css must define lightweight .animus-kind-fade_dissolve animation');
  assert.ok(!cssSrc.includes('backdrop-filter'), 'styles.css must never apply backdrop-filter over active WebGL viewport');

  const storeSrc = fs.readFileSync(path.join(ROOT, 'src/state/appStore.ts'), 'utf-8');
  assert.ok(storeSrc.includes('playOpeningStory: false'), 'New matches must not default to launching Story Mode');
  const startMatchSlice = appSrc.slice(
    appSrc.indexOf('const handleStartNewMatch'),
    appSrc.indexOf('const handleWatchStoryNow')
  );
  assert.ok(!startMatchSlice.includes('startStoryMode'), 'Starting a new game must launch directly into gameplay without returning to Story Mode');
});

