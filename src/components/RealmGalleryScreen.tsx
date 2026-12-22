import { REALM_LIST, type RealmId } from '../remixModules';

interface RealmGalleryScreenProps {
  activeRealmId: RealmId;
  onPreviewRealm: (realmId: RealmId) => void;
  onStartWithRealm: (realmId: RealmId) => void;
  onBack: () => void;
}

export function RealmGalleryScreen({
  activeRealmId,
  onPreviewRealm,
  onStartWithRealm,
  onBack
}: RealmGalleryScreenProps) {
  const selected = REALM_LIST.find((r) => r.id === activeRealmId) ?? REALM_LIST[0];

  return (
    <div className="wc-showcase-shell" role="region" aria-label="Realm Gallery">
      <div className="wc-showcase-panel">
        <div className="wc-panel-header">
          <div>
            <p className="wc-eyebrow">Live 3D Hall Preview</p>
            <h2 className="wc-panel-title">Realm Gallery</h2>
          </div>
          <button type="button" className="wc-btn-ghost" onClick={onBack}>
            Back
          </button>
        </div>

        <p className="wc-panel-lead">
          Select a realm to illuminate the Great Hall, adjust chandelier and hearth temperature, and re-tune piece movement trails in real time.
        </p>

        <div className="wc-realm-list" role="listbox" aria-label="Sanctum Realms">
          {REALM_LIST.map((realm) => {
            const isActive = realm.id === selected.id;
            return (
              <button
                key={realm.id}
                type="button"
                role="option"
                aria-selected={isActive}
                className={`wc-realm-card ${isActive ? 'selected' : ''}`}
                onClick={() => onPreviewRealm(realm.id)}
              >
                <span className="wc-realm-card-head">
                  <span
                    className="wc-swatch-mark"
                    style={{ background: realm.swatch }}
                    aria-hidden="true"
                  />
                  <span className="wc-realm-card-name">{realm.name}</span>
                  {isActive && <span className="wc-selected-label">Active</span>}
                </span>
                <span className="wc-realm-card-sub">{realm.subtitle}</span>
              </button>
            );
          })}
        </div>

        <div className="wc-detail-box">
          <div className="wc-detail-header">
            <span className="wc-detail-title">{selected.name} Realm</span>
            <span className="wc-detail-meta">{selected.subtitle}</span>
          </div>
          <p className="wc-detail-body">{selected.description}</p>
          <p className="wc-detail-notes">{selected.moodNotes}</p>
        </div>

        <div className="wc-panel-footer">
          <button type="button" className="wc-btn-secondary" onClick={onBack}>
            Return to Menu
          </button>
          <button
            type="button"
            className="wc-btn-primary"
            onClick={() => onStartWithRealm(selected.id)}
          >
            Configure Match in {selected.name}
          </button>
        </div>
      </div>
    </div>
  );
}
