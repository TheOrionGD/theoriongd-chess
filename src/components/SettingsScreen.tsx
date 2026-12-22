import type { GlobalSettings, MatchConfig } from '../types/gameFlow';
import { OptionsModal } from './OptionsModal';

interface SettingsScreenProps {
  settings: GlobalSettings;
  matchConfig: MatchConfig;
  onUpdateSettings: (patch: Partial<GlobalSettings>) => void;
  onUpdateMatchConfig: (patch: Partial<MatchConfig>) => void;
  onPreviewAppearance: (partial: Partial<MatchConfig>) => void;
  onResetDefaults: () => void;
  onWatchStory: () => void;
  onBack: () => void;
}

export function SettingsScreen({
  settings,
  matchConfig,
  onUpdateSettings,
  onUpdateMatchConfig,
  onPreviewAppearance,
  onResetDefaults,
  onWatchStory,
  onBack
}: SettingsScreenProps) {
  return (
    <OptionsModal
      mode="menu"
      initialSection="gameplay"
      settings={settings}
      matchConfig={matchConfig}
      onUpdateSettings={onUpdateSettings}
      onUpdateMatchConfig={onUpdateMatchConfig}
      onPreviewAppearance={onPreviewAppearance}
      onResetDefaults={onResetDefaults}
      onWatchStory={onWatchStory}
      onClose={onBack}
    />
  );
}
