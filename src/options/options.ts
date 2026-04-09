// src/options/options.ts

import { getStorageData, setApiKey, setModelId, setSettings } from '../common/storage';
import { RECOMMENDED_MODELS } from '../common/constants';
import type { Settings } from '../common/storage';

const apiKeyInput = document.getElementById('api-key') as HTMLInputElement;
const toggleKeyBtn = document.getElementById('toggle-key') as HTMLButtonElement;
const modelIdInput = document.getElementById('model-id') as HTMLInputElement;
const modelChipsContainer = document.getElementById('model-chips') as HTMLDivElement;
const avoidSpoilersInput = document.getElementById('avoid-spoilers') as HTMLInputElement;
const autoPauseInput = document.getElementById('auto-pause') as HTMLInputElement;
const showHintInput = document.getElementById('show-hint') as HTMLInputElement;
const positionPicker = document.getElementById('position-picker') as HTMLDivElement;
const statusEl = document.getElementById('status') as HTMLDivElement;

let currentPosition: Settings['overlayPosition'] = 'bottom-right';

function showStatus(msg: string): void {
  statusEl.textContent = msg;
  statusEl.style.opacity = '1';
  setTimeout(() => {
    statusEl.style.opacity = '0';
  }, 2000);
}

function renderModelChips(): void {
  modelChipsContainer.innerHTML = '';
  for (const model of RECOMMENDED_MODELS) {
    const chip = document.createElement('span');
    chip.className = 'model-chip';
    chip.textContent = model.id;
    if (model.id === modelIdInput.value) chip.classList.add('active');
    chip.addEventListener('click', () => {
      modelIdInput.value = model.id;
      setModelId(model.id);
      renderModelChips();
      showStatus('Model updated');
    });
    modelChipsContainer.appendChild(chip);
  }
}

function updatePositionPicker(): void {
  positionPicker.querySelectorAll('button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pos === currentPosition);
  });
}

async function loadSettings(): Promise<void> {
  const data = await getStorageData();

  apiKeyInput.value = data.apiKey;
  modelIdInput.value = data.modelId;
  avoidSpoilersInput.checked = data.settings.avoidSpoilers;
  autoPauseInput.checked = data.settings.autoPauseVideo;
  showHintInput.checked = data.settings.showShortcutHint;
  currentPosition = data.settings.overlayPosition;

  renderModelChips();
  updatePositionPicker();
}

// Event listeners — save on change
toggleKeyBtn.addEventListener('click', () => {
  if (apiKeyInput.type === 'password') {
    apiKeyInput.type = 'text';
    toggleKeyBtn.textContent = 'Hide';
  } else {
    apiKeyInput.type = 'password';
    toggleKeyBtn.textContent = 'Show';
  }
});

apiKeyInput.addEventListener('change', () => {
  setApiKey(apiKeyInput.value);
  showStatus('API key saved');
});

modelIdInput.addEventListener('change', () => {
  setModelId(modelIdInput.value);
  renderModelChips();
  showStatus('Model updated');
});

avoidSpoilersInput.addEventListener('change', () => {
  setSettings({ avoidSpoilers: avoidSpoilersInput.checked });
  showStatus('Settings saved');
});

autoPauseInput.addEventListener('change', () => {
  setSettings({ autoPauseVideo: autoPauseInput.checked });
  showStatus('Settings saved');
});

showHintInput.addEventListener('change', () => {
  setSettings({ showShortcutHint: showHintInput.checked });
  showStatus('Settings saved');
});

positionPicker.querySelectorAll('button').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentPosition = btn.dataset.pos as Settings['overlayPosition'];
    setSettings({ overlayPosition: currentPosition });
    updatePositionPicker();
    showStatus('Position updated');
  });
});

loadSettings();
