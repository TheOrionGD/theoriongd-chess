interface CreditsScreenProps {
  onBack: () => void;
}

const CREDIT_GROUPS = [
  {
    heading: 'Architecture & Environment',
    entries: [
      { role: 'Great Hall Sanctum', detail: 'Timber hammerbeam nave, rose hearth, arched clerestory & twin ring chandeliers' },
      { role: 'Obsidian Altar', detail: 'Restored carved obsidian pedestal, outer golden rune inlay & Latin coordinates' }
    ]
  },
  {
    heading: 'Sculpture & Combat Craft',
    entries: [
      { role: 'Rigged Stone Statues', detail: 'Six sculpted chess piece archetypes with PBR marble, onyx, and sterling finishes' },
      { role: 'Combat Choreography', detail: 'Melee capture encounters, stone shatter physics, piece-value fluid spatter & slow-motion lens' }
    ]
  },
  {
    heading: 'Arcane Systems & Sound',
    entries: [
      { role: 'Movement Polarity Trails', detail: 'Dual-layer particle wake responding to piece polarity and active realm finish' },
      { role: 'Procedural Acoustics', detail: 'Web Audio cathedral ambience, stone impacts, chimes, and royal checkmate cadence' }
    ]
  },
  {
    heading: 'Rules & Tactical Engine',
    entries: [
      { role: 'Classical Chess Rules', detail: 'Full legal move validation, castling, check detection, promotion & stalemate adjudication' },
      { role: 'Opponents', detail: 'Novice, Tactician, and Master minimax evaluators plus local pass-and-play' }
    ]
  }
];

export function CreditsScreen({ onBack }: CreditsScreenProps) {
  return (
    <div className="wc-screen-overlay wc-screen-center">
      <div className="wc-editorial-panel wc-credits-panel">
        <div className="wc-panel-header">
          <div>
            <p className="wc-eyebrow">Chronicle of Craft</p>
            <h2 className="wc-panel-title">Credits</h2>
          </div>
          <button type="button" className="wc-btn-ghost" onClick={onBack}>
            Return to Main Menu
          </button>
        </div>

        <div className="wc-credits-lead">
          <div className="wc-credits-emblem" aria-hidden="true">♔</div>
          <div>
            <h3 className="wc-credits-brand">Trinity TØG</h3>
            <p className="wc-credits-tagline">
              A colossal vaulted stone strategy experience crafted around classical chess, sovereign heraldry, and tactile combat.
            </p>
          </div>
        </div>

        <div className="wc-credits-grid">
          {CREDIT_GROUPS.map((group) => (
            <section key={group.heading} className="wc-credits-section">
              <h4 className="wc-credits-heading">{group.heading}</h4>
              <ul className="wc-credits-list">
                {group.entries.map((item) => (
                  <li key={item.role} className="wc-credits-item">
                    <span className="wc-credits-role">{item.role}</span>
                    <span className="wc-credits-detail">{item.detail}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="wc-panel-footer">
          <span className="wc-footer-note">Built with Three.js, React, TypeScript &amp; procedural Web Audio</span>
          <button type="button" className="wc-btn-primary" onClick={onBack}>
            Back to Menu
          </button>
        </div>
      </div>
    </div>
  );
}
