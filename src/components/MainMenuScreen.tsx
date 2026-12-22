import { SANCTUM_REALMS } from '../remixModules';
import type { SavedMatchRecord, ScreenId } from '../types/gameFlow';

interface MainMenuScreenProps {
  savedMatch: SavedMatchRecord | null;
  onContinueGame: () => void;
  onNewGame: () => void;
  onWatchStory: () => void;
  onNavigate: (screen: ScreenId) => void;
}

function formatSavedTime(ts: number): string {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Recent';
  }
}

export function MainMenuScreen({
  savedMatch,
  onContinueGame,
  onNewGame,
  onWatchStory,
  onNavigate
}: MainMenuScreenProps) {
  const savedRealmName = savedMatch
    ? SANCTUM_REALMS[savedMatch.config.realmId]?.name ?? 'Obsidian'
    : null;

  return (
    <div className="wc-menu-shell" role="navigation" aria-label="Main Menu">
      <div className="wc-menu-scrim" aria-hidden="true" />

      <aside className="wc-menu-rail">
        <header className="wc-menu-brand">
          <div className="wc-menu-crest" aria-hidden="true">♔</div>
          <div>
            <p className="wc-eyebrow">Fallen Kingdoms · Great Hall</p>
            <h1 className="wc-menu-title">Trinity TØG</h1>
          </div>
        </header>

        <div className="wc-menu-rule" aria-hidden="true" />

        <nav className="wc-menu-nav">
          <button type="button" className="wc-menu-item wc-menu-item-primary" onClick={onNewGame}>
            <span className="wc-menu-item-top">
              <span className="wc-menu-item-label">New Game</span>
              <span className="wc-menu-item-arrow" aria-hidden="true">→</span>
            </span>
            <span className="wc-menu-item-desc">
              Configure battle mode, realm atmosphere &amp; Obsidian Altar craft
            </span>
          </button>

          <button
            type="button"
            className={`wc-menu-item wc-menu-item-continue ${!savedMatch ? 'disabled' : ''}`}
            disabled={!savedMatch}
            onClick={onContinueGame}
          >
            <span className="wc-menu-item-top">
              <span className="wc-menu-item-label">Continue</span>
              {savedMatch && (
                <span className="wc-menu-item-meta">
                  Move {Math.max(1, Math.ceil(savedMatch.sanHistory.length / 2))} · {savedRealmName}
                </span>
              )}
            </span>
            <span className="wc-menu-item-desc">
              {savedMatch
                ? `${savedMatch.currentTurn === 'w' ? 'White' : 'Black'} to move · Saved ${formatSavedTime(savedMatch.savedAt)}`
                : 'No active match saved'}
            </span>
          </button>

          <button type="button" className="wc-menu-item" onClick={onWatchStory}>
            <span className="wc-menu-item-top">
              <span className="wc-menu-item-label">Story &amp; Chronicles</span>
              <span className="wc-menu-item-arrow" aria-hidden="true">→</span>
            </span>
            <span className="wc-menu-item-desc">
              The Chronicles of Two Kingdoms — Highland Citadel &amp; River Fortress
            </span>
          </button>

          <button type="button" className="wc-menu-item" onClick={() => onNavigate('gallery')}>
            <span className="wc-menu-item-top">
              <span className="wc-menu-item-label">Realm Gallery</span>
              <span className="wc-menu-item-arrow" aria-hidden="true">→</span>
            </span>
            <span className="wc-menu-item-desc">
              Inspect Obsidian, Astral, Emerald &amp; Crimson hall atmospheres
            </span>
          </button>

          <button type="button" className="wc-menu-item" onClick={() => onNavigate('collection')}>
            <span className="wc-menu-item-top">
              <span className="wc-menu-item-label">Chess Collection</span>
              <span className="wc-menu-item-arrow" aria-hidden="true">→</span>
            </span>
            <span className="wc-menu-item-desc">
              Examine all six sculpted pieces &amp; signature combat effects
            </span>
          </button>

          <button type="button" className="wc-menu-item" onClick={() => onNavigate('settings')}>
            <span className="wc-menu-item-top">
              <span className="wc-menu-item-label">Options</span>
              <span className="wc-menu-item-arrow" aria-hidden="true">→</span>
            </span>
            <span className="wc-menu-item-desc">
              Gameplay, camera, audio, visuals, accessibility &amp; controls
            </span>
          </button>

          <button type="button" className="wc-menu-item" onClick={() => onNavigate('credits')}>
            <span className="wc-menu-item-top">
              <span className="wc-menu-item-label">Credits</span>
              <span className="wc-menu-item-arrow" aria-hidden="true">→</span>
            </span>
            <span className="wc-menu-item-desc">
              Architecture, sculpture, acoustics &amp; classical craft
            </span>
          </button>
        </nav>

        <footer className="wc-menu-footer">
          <span className="wc-footer-note">Obsidian Altar · Fallen Great Hall</span>
        </footer>
      </aside>
    </div>
  );
}
