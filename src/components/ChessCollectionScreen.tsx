import { useEffect, useState } from 'react';

interface ChessCollectionScreenProps {
  onFocusPiece: (pieceType: string) => void;
  onBack: () => void;
}

interface PieceCodexEntry {
  type: 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';
  name: string;
  glyph: string;
  valueLabel: string;
  movement: string;
  sculptureNotes: string;
  spatterSignature: string;
}

const PIECE_CODEX: PieceCodexEntry[] = [
  {
    type: 'king',
    name: 'King',
    glyph: '♔',
    valueLabel: 'Sovereign',
    movement: 'Advances one square in any direction; anchors castling with either Rook.',
    sculptureNotes: 'Crowned monarch statue standing tallest on the Obsidian Altar with gilded ceremonial trim.',
    spatterSignature: 'Cataclysmic double-crown deluge & full rigged stone topple on checkmate.'
  },
  {
    type: 'queen',
    name: 'Queen',
    glyph: '♕',
    valueLabel: 'Value 9',
    movement: 'Commands any unobstructed rank, file, or diagonal across the entire board.',
    sculptureNotes: 'Tall diadem-crowned figure carved in luminous alabaster or polished obsidian.',
    spatterSignature: 'Twelve-ray imperial sunburst fountain with high-pressure radial droplets.'
  },
  {
    type: 'rook',
    name: 'Rook',
    glyph: '♖',
    valueLabel: 'Value 5',
    movement: 'Charges orthogonally down open files and ranks; partners with the King to castle.',
    sculptureNotes: 'Crenellated fortress tower with forged steel reinforcement bands.',
    spatterSignature: 'Heavy siege impact crater with thick, slow-clotting viscous lobes.'
  },
  {
    type: 'bishop',
    name: 'Bishop',
    glyph: '♗',
    valueLabel: 'Value 3',
    movement: 'Strikes along diagonal corridors bound to its starting square color.',
    sculptureNotes: 'Mitred clerical sentinel sculpted with vertical fluting and metallic collar.',
    spatterSignature: 'Twin diagonal cross-spray projecting slender crimson ribbons along 45° axes.'
  },
  {
    type: 'knight',
    name: 'Knight',
    glyph: '♘',
    valueLabel: 'Value 3',
    movement: 'Leaps in an L-shaped arc over intervening pieces to flank enemy lines.',
    sculptureNotes: 'Armored warhorse bust animated with an elevated parabolic vault across tiles.',
    spatterSignature: 'Curved arterial whip-slash trailing sweeping crescent cast-off droplets.'
  },
  {
    type: 'pawn',
    name: 'Pawn',
    glyph: '♙',
    valueLabel: 'Value 1',
    movement: 'Marches forward one square (two on its first move), captures diagonally, and promotes to Queen on the eighth rank.',
    sculptureNotes: 'Vanguard infantry sentinel lining the second and seventh ranks in disciplined formation.',
    spatterSignature: 'Compact cast-off blot with tight forward impact droplets.'
  }
];

export function ChessCollectionScreen({ onFocusPiece, onBack }: ChessCollectionScreenProps) {
  const [selectedType, setSelectedType] = useState<PieceCodexEntry['type']>('king');
  const selected = PIECE_CODEX.find((p) => p.type === selectedType) ?? PIECE_CODEX[0];

  useEffect(() => {
    onFocusPiece(selectedType);
  }, [selectedType, onFocusPiece]);

  return (
    <div className="wc-showcase-shell" role="region" aria-label="Chess Collection">
      <div className="wc-showcase-panel">
        <div className="wc-panel-header">
          <div>
            <p className="wc-eyebrow">Sculpted Stone Codex</p>
            <h2 className="wc-panel-title">Chess Collection</h2>
          </div>
          <button type="button" className="wc-btn-ghost" onClick={onBack}>
            Back
          </button>
        </div>

        <p className="wc-panel-lead">
          Select any chess archetype to focus the sanctuary camera on its sculpted statue and review its movement role and capture signature.
        </p>

        <div className="wc-piece-grid" role="listbox" aria-label="Chess Pieces">
          {PIECE_CODEX.map((piece) => {
            const isSelected = piece.type === selected.type;
            return (
              <button
                key={piece.type}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`wc-piece-tile ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedType(piece.type)}
              >
                <span className="wc-piece-glyph" aria-hidden="true">{piece.glyph}</span>
                <span className="wc-piece-name">{piece.name}</span>
                <span className="wc-piece-val">{piece.valueLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="wc-detail-box">
          <div className="wc-detail-header">
            <span className="wc-detail-title">
              {selected.glyph} {selected.name}
            </span>
            <span className="wc-detail-meta">{selected.valueLabel}</span>
          </div>

          <dl className="wc-codex-specs">
            <div className="wc-codex-row">
              <dt>Tactical Movement</dt>
              <dd>{selected.movement}</dd>
            </div>
            <div className="wc-codex-row">
              <dt>Statue Craft</dt>
              <dd>{selected.sculptureNotes}</dd>
            </div>
            <div className="wc-codex-row">
              <dt>Capture Signature</dt>
              <dd>{selected.spatterSignature}</dd>
            </div>
          </dl>
        </div>

        <div className="wc-panel-footer">
          <span className="wc-footer-note">Live camera orbits each piece on the Obsidian Altar</span>
          <button type="button" className="wc-btn-primary" onClick={onBack}>
            Return to Menu
          </button>
        </div>
      </div>
    </div>
  );
}
