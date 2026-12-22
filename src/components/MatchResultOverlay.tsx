import { SANCTUM_REALMS } from '../remixModules';
import { EXACT_STORY_COPY } from '../story/storyTimeline';
import type { EngineHudState, MatchConfig, MatchResultInfo } from '../types/gameFlow';

interface MatchResultOverlayProps {
  result: MatchResultInfo;
  hudState: EngineHudState;
  matchConfig: MatchConfig;
  elapsedSeconds: number;
  onRematch: () => void;
  onReplayKingFall: () => void;
  onInspectBoard: () => void;
  onReturnToMenu: () => void;
}

const PIECE_WEIGHTS: Record<string, number> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9
};

const PIECE_NAMES: Record<string, string> = {
  king: 'King',
  queen: 'Queen',
  rook: 'Rook',
  bishop: 'Bishop',
  knight: 'Knight',
  pawn: 'Pawn'
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MatchResultOverlay({
  result,
  hudState,
  matchConfig,
  elapsedSeconds,
  onRematch,
  onReplayKingFall,
  onInspectBoard,
  onReturnToMenu
}: MatchResultOverlayProps) {
  const whiteName = (matchConfig.whitePlayerName || '').trim() || 'White';
  const blackName =
    matchConfig.gameMode === 'single'
      ? (matchConfig.blackPlayerName || '').trim() ||
        (matchConfig.aiDifficulty === 'grandmaster'
          ? 'Master AI'
          : matchConfig.aiDifficulty === 'novice'
            ? 'Novice AI'
            : 'Tactician AI')
      : (matchConfig.blackPlayerName || '').trim() || 'Black';

  const winnerName = result.winnerColor === 'w' ? whiteName : result.winnerColor === 'b' ? blackName : null;
  const defeatedName =
    result.defeatedColor === 'w' ? whiteName : result.defeatedColor === 'b' ? blackName : null;

  const realmName = SANCTUM_REALMS[matchConfig.realmId]?.name ?? 'Obsidian';
  const fullMoves = Math.max(1, Math.ceil(hudState.sanHistory.length / 2));

  const whiteMat = hudState.capturedBlackPieces.reduce((sum, t) => sum + (PIECE_WEIGHTS[t] || 0), 0);
  const blackMat = hudState.capturedWhitePieces.reduce((sum, t) => sum + (PIECE_WEIGHTS[t] || 0), 0);
  const matDelta = whiteMat - blackMat;
  const materialSummary =
    matDelta > 0
      ? `White +${matDelta}`
      : matDelta < 0
        ? `Black +${Math.abs(matDelta)}`
        : 'Even';

  const summary = result.ceasefireSummary;
  const whiteSurvivingCount = summary ? summary.survivingWhite.length : Math.max(1, 16 - hudState.capturedWhitePieces.length);
  const blackSurvivingCount = summary ? summary.survivingBlack.length : Math.max(1, 16 - hudState.capturedBlackPieces.length);
  const whiteRepLabel = summary ? PIECE_NAMES[summary.whiteRepresentative.type] || 'King' : 'Queen';
  const blackRepLabel = summary ? PIECE_NAMES[summary.blackRepresentative.type] || 'King' : 'Queen';

  const totalRemaining = Math.max(1, whiteSurvivingCount + blackSurvivingCount);
  const whiteSharePct = Math.round((whiteSurvivingCount / totalRemaining) * 100);

  const renderCeasefireBreakdown = () => (
    <div className="wc-ceasefire-box">
      <blockquote className="wc-ceasefire-quote">
        &ldquo;{EXACT_STORY_COPY.ceasefireFinalMessage}&rdquo;
      </blockquote>
      <div className="wc-ceasefire-balance" aria-hidden="true">
        <div className="wc-ceasefire-balance-white" style={{ width: `${whiteSharePct}%` }} />
      </div>
      <div className="wc-ceasefire-grid">
        <div className="wc-ceasefire-side">
          <span className="wc-ceasefire-side-name">♔ {whiteName} (White)</span>
          <span className="wc-ceasefire-metrics">
            {whiteSurvivingCount} Surviving · {hudState.capturedWhitePieces.length} Fallen
          </span>
          <span className="wc-ceasefire-rep">Envoy: White {whiteRepLabel}</span>
        </div>
        <div className="wc-ceasefire-side">
          <span className="wc-ceasefire-side-name">♚ {blackName} (Black)</span>
          <span className="wc-ceasefire-metrics">
            {blackSurvivingCount} Surviving · {hudState.capturedBlackPieces.length} Fallen
          </span>
          <span className="wc-ceasefire-rep">Envoy: Black {blackRepLabel}</span>
        </div>
      </div>
    </div>
  );

  // Victory Screen
  if (result.outcome === 'victory') {
    return (
      <div className="wc-screen-overlay wc-screen-center" role="dialog" aria-modal="true" aria-label="Victory">
        <div className="wc-editorial-panel wc-result-panel wc-result-victory">
          <div className="wc-result-crest" aria-hidden="true">
            {result.winnerColor === 'b' ? '♚' : '♔'}
          </div>
          <p className="wc-eyebrow">Sanctum Judgment · Checkmate &amp; Ceasefire</p>
          <h2 className="wc-result-title">Victory</h2>
          <p className="wc-result-subtitle">
            {winnerName} triumphs upon the Obsidian Altar — {defeatedName}&apos;s King has fallen.
          </p>

          {renderCeasefireBreakdown()}

          <dl className="wc-result-stats">
            <div className="wc-stat-cell">
              <dt>Full Moves</dt>
              <dd>{fullMoves}</dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Match Duration</dt>
              <dd>{formatDuration(elapsedSeconds)}</dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Pieces Captured</dt>
              <dd>
                {hudState.capturedByWhite}W · {hudState.capturedByBlack}B
              </dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Material Edge</dt>
              <dd>{materialSummary}</dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Realm</dt>
              <dd>{realmName}</dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Plies Recorded</dt>
              <dd>{hudState.sanHistory.length}</dd>
            </div>
          </dl>

          <div className="wc-result-actions">
            <button type="button" className="wc-btn-primary" onClick={onRematch}>
              Rematch
            </button>
            <button type="button" className="wc-btn-secondary" onClick={onReplayKingFall}>
              Replay King Fall
            </button>
            <button type="button" className="wc-btn-ghost" onClick={onInspectBoard}>
              Inspect Board
            </button>
            <button type="button" className="wc-btn-secondary" onClick={onReturnToMenu}>
              Return to Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Defeat Screen
  if (result.outcome === 'defeat') {
    return (
      <div className="wc-screen-overlay wc-screen-center" role="dialog" aria-modal="true" aria-label="Defeat">
        <div className="wc-editorial-panel wc-result-panel wc-result-defeat">
          <div className="wc-result-crest" aria-hidden="true">
            {result.defeatedColor === 'b' ? '♚' : '♔'}
          </div>
          <p className="wc-eyebrow">Sanctum Judgment · Checkmate &amp; Ceasefire</p>
          <h2 className="wc-result-title">Defeat</h2>
          <p className="wc-result-subtitle">
            {defeatedName}&apos;s Sovereign has toppled — {winnerName} claims the Great Hall.
          </p>

          {renderCeasefireBreakdown()}

          <dl className="wc-result-stats">
            <div className="wc-stat-cell">
              <dt>Full Moves</dt>
              <dd>{fullMoves}</dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Match Duration</dt>
              <dd>{formatDuration(elapsedSeconds)}</dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Pieces Captured</dt>
              <dd>
                {hudState.capturedByWhite}W · {hudState.capturedByBlack}B
              </dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Material Edge</dt>
              <dd>{materialSummary}</dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Realm</dt>
              <dd>{realmName}</dd>
            </div>
            <div className="wc-stat-cell">
              <dt>Plies Recorded</dt>
              <dd>{hudState.sanHistory.length}</dd>
            </div>
          </dl>

          <div className="wc-result-actions">
            <button type="button" className="wc-btn-primary" onClick={onRematch}>
              Rematch
            </button>
            <button type="button" className="wc-btn-secondary" onClick={onReplayKingFall}>
              Replay King Fall
            </button>
            <button type="button" className="wc-btn-ghost" onClick={onInspectBoard}>
              Inspect Board
            </button>
            <button type="button" className="wc-btn-secondary" onClick={onReturnToMenu}>
              Return to Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Draw / Stalemate / Timed Ceasefire Screen
  const isTimed = result.reason === 'timed_ceasefire';
  return (
    <div
      className="wc-screen-overlay wc-screen-center"
      role="dialog"
      aria-modal="true"
      aria-label={isTimed ? 'Timed Ceasefire' : 'Draw'}
    >
      <div className="wc-editorial-panel wc-result-panel wc-result-draw">
        <div className="wc-result-crest" aria-hidden="true">♔ ♚</div>
        <p className="wc-eyebrow">
          {isTimed ? 'Sanctum Accord · Match Timer Expired' : 'Sanctum Judgment · Stalemate'}
        </p>
        <h2 className="wc-result-title">{isTimed ? 'Ceasefire Declared' : 'Draw'}</h2>
        <p className="wc-result-subtitle">
          {isTimed
            ? 'The battlefield clock reached zero. Both crowns order their remaining hosts to stand down.'
            : 'Neither side can compel a legal reply — honors are shared evenly upon the altar.'}
        </p>

        {renderCeasefireBreakdown()}

        <dl className="wc-result-stats">
          <div className="wc-stat-cell">
            <dt>Full Moves</dt>
            <dd>{fullMoves}</dd>
          </div>
          <div className="wc-stat-cell">
            <dt>Match Duration</dt>
            <dd>{formatDuration(elapsedSeconds)}</dd>
          </div>
          <div className="wc-stat-cell">
            <dt>Pieces Captured</dt>
            <dd>
              {hudState.capturedByWhite}W · {hudState.capturedByBlack}B
            </dd>
          </div>
          <div className="wc-stat-cell">
            <dt>Material Balance</dt>
            <dd>{materialSummary}</dd>
          </div>
          <div className="wc-stat-cell">
            <dt>Realm</dt>
            <dd>{realmName}</dd>
          </div>
          <div className="wc-stat-cell">
            <dt>Plies Recorded</dt>
            <dd>{hudState.sanHistory.length}</dd>
          </div>
        </dl>

        <div className="wc-result-actions">
          <button type="button" className="wc-btn-primary" onClick={onRematch}>
            Rematch
          </button>
          <button type="button" className="wc-btn-ghost" onClick={onInspectBoard}>
            Inspect Board
          </button>
          <button type="button" className="wc-btn-secondary" onClick={onReturnToMenu}>
            Return to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
