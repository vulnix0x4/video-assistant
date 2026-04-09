// tests/common/storage.test.ts

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getStorageData, setApiKey, setModelId, setSettings } from '../../src/common/storage';
import { DEFAULT_MODEL, DEFAULT_SETTINGS } from '../../src/common/constants';

// Mock chrome.storage.local
const mockStorage: Record<string, unknown> = {};

vi.stubGlobal('chrome', {
  storage: {
    local: {
      get: vi.fn((defaults) => Promise.resolve({ ...defaults, ...mockStorage })),
      set: vi.fn((data) => {
        Object.assign(mockStorage, data);
        return Promise.resolve();
      }),
    },
  },
});

beforeEach(() => {
  Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
});

describe('getStorageData', () => {
  it('returns defaults when storage is empty', async () => {
    const data = await getStorageData();
    expect(data.apiKey).toBe('');
    expect(data.modelId).toBe(DEFAULT_MODEL);
    expect(data.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('returns stored values when present', async () => {
    mockStorage.apiKey = 'sk-test-123';
    mockStorage.modelId = 'openai/gpt-4o';

    const data = await getStorageData();
    expect(data.apiKey).toBe('sk-test-123');
    expect(data.modelId).toBe('openai/gpt-4o');
  });
});

describe('setApiKey', () => {
  it('stores the API key', async () => {
    await setApiKey('sk-new-key');
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ apiKey: 'sk-new-key' });
  });
});

describe('setModelId', () => {
  it('stores the model ID', async () => {
    await setModelId('anthropic/claude-sonnet-4-6');
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ modelId: 'anthropic/claude-sonnet-4-6' });
  });
});

describe('setSettings', () => {
  it('merges partial settings with existing', async () => {
    await setSettings({ avoidSpoilers: false });
    const call = vi.mocked(chrome.storage.local.set).mock.lastCall?.[0];
    expect(call?.settings?.avoidSpoilers).toBe(false);
    expect(call?.settings?.autoPauseVideo).toBe(false);
  });
});
