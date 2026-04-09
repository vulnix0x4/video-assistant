// src/common/storage.ts

import { DEFAULT_MODEL, DEFAULT_SETTINGS } from './constants';

export interface Settings {
  avoidSpoilers: boolean;
  autoPauseVideo: boolean;
  showShortcutHint: boolean;
  overlayPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export interface StorageData {
  apiKey: string;
  modelId: string;
  settings: Settings;
}

const STORAGE_DEFAULTS: StorageData = {
  apiKey: '',
  modelId: DEFAULT_MODEL,
  settings: DEFAULT_SETTINGS,
};

export async function getStorageData(): Promise<StorageData> {
  const data = await chrome.storage.local.get(STORAGE_DEFAULTS);
  return data as StorageData;
}

export async function setApiKey(apiKey: string): Promise<void> {
  await chrome.storage.local.set({ apiKey });
}

export async function setModelId(modelId: string): Promise<void> {
  await chrome.storage.local.set({ modelId });
}

export async function setSettings(settings: Partial<Settings>): Promise<void> {
  const current = await getStorageData();
  await chrome.storage.local.set({
    settings: { ...current.settings, ...settings },
  });
}
