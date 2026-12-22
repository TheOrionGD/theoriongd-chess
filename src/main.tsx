import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';

interface BoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application boundary caught error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            width: '100%',
            background: '#08090b',
            color: '#eae3d2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            fontFamily: "'Plus Jakarta Sans', sans-serif"
          }}
        >
          <div
            style={{
              maxWidth: '460px',
              width: '100%',
              background: '#14161a',
              border: '1px solid rgba(184, 147, 71, 0.44)',
              borderRadius: '6px',
              padding: '24px',
              textAlign: 'center'
            }}
          >
            <h1
              style={{
                fontFamily: "'Cinzel', Georgia, serif",
                fontSize: '1.25rem',
                color: '#d6bc76',
                marginBottom: '10px'
              }}
            >
              Trinity TØG — Recovery Mode
            </h1>
            <p style={{ fontSize: '0.88rem', color: '#9b9992', marginBottom: '18px' }}>
              A rendering interruption occurred. Reload the hall or reset cached match preferences to continue.
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="wc-btn-primary"
                onClick={() => window.location.reload()}
              >
                Reload Hall
              </button>
              <button
                type="button"
                className="wc-btn-secondary"
                onClick={() => {
                  try {
                    localStorage.removeItem('wizard_chess_match_config_v1');
                    localStorage.removeItem('wizard_chess_global_settings_v1');
                    localStorage.removeItem('wizard_chess_saved_match_v1');
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
              >
                Reset Preferences &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>
  );
}
