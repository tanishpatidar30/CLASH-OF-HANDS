/* ==========================================================================
   CLASH OF HANDS — UI Navigation, Modals & Character Presentation (ui.js)
   Manages screens, modal overlays, opponent selection & settings UI controls.
   ========================================================================== */

(function (window) {
  'use strict';

  /**
   * Character display metadata (visual presentation only).
   */
  const CHARACTERS = {
    noob: {
      id: 'noob',
      name: 'NOOB BOT',
      tier: 'OPPONENT · EASY',
      tag: 'Funny & Unpredictable',
      image: 'assets/images/characters/noob-bot.jpg',
      idleClass: 'bot-idle-noob'
    },
    toxic: {
      id: 'toxic',
      name: 'TOXIC BOT',
      tier: 'OPPONENT · MEDIUM',
      tag: 'Aggressive & Sarcastic',
      image: 'assets/images/characters/toxic-bot.jpg',
      idleClass: 'bot-idle-toxic'
    },
    sigma: {
      id: 'sigma',
      name: 'SIGMA BOT',
      tier: 'OPPONENT · HARD',
      tag: 'Serious & Overconfident',
      image: 'assets/images/characters/sigma-bot.jpg',
      idleClass: 'bot-idle-sigma'
    }
  };

  const SETTINGS_STORAGE_KEY = 'clash_of_hands_settings_v1';

  const DEFAULT_SETTINGS = {
    sfxEnabled: true,
    musicEnabled: true,
    masterVolume: 80,
    musicVolume: 65,
    sfxVolume: 90
  };

  function clampPercent(val, fallback) {
    const num = Math.round(Number(val));
    if (!Number.isFinite(num)) return fallback;
    return Math.max(0, Math.min(100, num));
  }

  function loadSettings() {
    const defaults = Object.assign({}, DEFAULT_SETTINGS);
    try {
      if (typeof window.localStorage === 'undefined') return defaults;
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults;
      return {
        sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : defaults.sfxEnabled,
        musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : defaults.musicEnabled,
        masterVolume: clampPercent(parsed.masterVolume, defaults.masterVolume),
        musicVolume: clampPercent(parsed.musicVolume, defaults.musicVolume),
        sfxVolume: clampPercent(parsed.sfxVolume, defaults.sfxVolume)
      };
    } catch (err) {
      return defaults;
    }
  }

  function saveSettings(s) {
    try {
      if (typeof window.localStorage === 'undefined') return false;
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s));
      return true;
    } catch (err) {
      return false;
    }
  }

  const UI = {
    SETTINGS_STORAGE_KEY: SETTINGS_STORAGE_KEY,
    currentScreen: 'menu',
    selectedCharacter: 'noob',
    activeModal: null,
    lastFocusedElement: null,
    settings: loadSettings(),

    /**
     * Transition cleanly to one of the main screens.
     * Screen IDs: menu, characters, arena, victory, defeat, leaderboard
     */
    showScreen(screenName) {
      const targetId = 'screen-' + screenName;
      const targetScreen = document.getElementById(targetId);
      if (!targetScreen) return;

      // Close any open modal before navigating away
      this.closeAllModals(false);

      document.querySelectorAll('.screen').forEach((screen) => {
        const isTarget = screen.id === targetId;
        screen.hidden = !isTarget;
        screen.classList.toggle('screen--active', isTarget);
      });

      this.currentScreen = screenName;
      window.scrollTo({ top: 0, behavior: 'auto' });

      // Keep synced bot name accurate across Arena, outcome screens & Pause
      this.syncCharacterDisplay();
    },

    /**
     * Open a modal overlay (settings, howto, pause).
     */
    openModal(modalName) {
      const modal = document.getElementById('modal-' + modalName);
      if (!modal) return;

      // If another modal (e.g., Pause) is open, hide it cleanly before opening new one
      if (this.activeModal && this.activeModal !== modal) {
        this.activeModal.hidden = true;
        this.activeModal.classList.remove('is-open');
      } else {
        this.lastFocusedElement = document.activeElement;
      }

      modal.hidden = false;
      modal.classList.add('is-open');
      this.activeModal = modal;
      this.syncCharacterDisplay();

      // Move focus to the first interactive element inside the modal
      const focusable = modal.querySelector('button, input');
      if (focusable) {
        focusable.focus({ preventScroll: true });
      }
    },

    /**
     * Close the currently active modal (or all modals).
     */
    closeAllModals(restoreFocus = true) {
      document.querySelectorAll('.modal').forEach((modal) => {
        modal.hidden = true;
        modal.classList.remove('is-open');
      });

      this.activeModal = null;

      if (restoreFocus && this.lastFocusedElement && typeof this.lastFocusedElement.focus === 'function') {
        this.lastFocusedElement.focus({ preventScroll: true });
        this.lastFocusedElement = null;
      }
    },

    /**
     * Return full metadata object for the currently selected opponent character.
     */
    getSelectedCharacterData() {
      return CHARACTERS[this.selectedCharacter] || CHARACTERS.noob;
    },

    /**
     * Visually select an opponent character on Character Selection screen.
     */
    selectCharacter(characterKey) {
      const data = CHARACTERS[characterKey];
      if (!data) return;

      this.selectedCharacter = characterKey;

      document.querySelectorAll('.char-card').forEach((card) => {
        const isSelected = card.dataset.character === characterKey;
        card.classList.toggle('is-selected', isSelected);
        card.setAttribute('aria-checked', String(isSelected));
      });

      this.syncCharacterDisplay();
    },

    /**
     * Mirror selected opponent details across Character Select, Arena, Victory, Defeat & Pause.
     */
    syncCharacterDisplay() {
      const data = CHARACTERS[this.selectedCharacter] || CHARACTERS.noob;

      // Character Select confirmation strip
      const confirmImg = document.getElementById('confirm-bot-img');
      const confirmName = document.getElementById('confirm-bot-name');
      const confirmTag = document.getElementById('confirm-bot-tag');
      if (confirmImg) {
        confirmImg.src = data.image;
        confirmImg.alt = data.name;
      }
      if (confirmName) confirmName.textContent = data.name;
      if (confirmTag) confirmTag.textContent = data.tag;

      // Arena opponent card
      const arenaBotCard = document.getElementById('arena-bot-card');
      const arenaBotTier = document.getElementById('arena-bot-tier');
      const arenaBotName = document.getElementById('arena-bot-name');
      const arenaBotTag = document.getElementById('arena-bot-tag');
      const arenaBotImg = document.getElementById('arena-bot-img');

      if (arenaBotCard) arenaBotCard.dataset.bot = data.id;
      if (arenaBotTier) arenaBotTier.textContent = data.tier;
      if (arenaBotName) arenaBotName.textContent = data.name;
      if (arenaBotTag) arenaBotTag.textContent = data.tag;
      if (arenaBotImg) {
        arenaBotImg.src = data.image;
        arenaBotImg.alt = data.name + ' Avatar';
        arenaBotImg.className = 'fighter-card__avatar ' + data.idleClass;
      }

      // Synced name labels in Victory, Defeat & Pause
      document.querySelectorAll('[data-sync-bot-name]').forEach((el) => {
        el.textContent = data.name;
      });
    },

    /**
     * Keep visual Settings controls & readout indicators synchronized.
     */
    applySettingsUI(persist = false) {
      const s = this.settings;
      if (persist) {
        saveSettings(s);
      }

      const toggleSfx = document.getElementById('toggle-sfx');
      const toggleMusic = document.getElementById('toggle-music');
      const stateSfx = document.getElementById('state-sfx');
      const stateMusic = document.getElementById('state-music');
      const menuAudioLabel = document.getElementById('menu-audio-label');

      if (toggleSfx) toggleSfx.checked = s.sfxEnabled;
      if (toggleMusic) toggleMusic.checked = s.musicEnabled;

      if (stateSfx) {
        stateSfx.textContent = s.sfxEnabled ? 'ON' : 'OFF';
        stateSfx.classList.toggle('is-off', !s.sfxEnabled);
      }

      if (stateMusic) {
        stateMusic.textContent = s.musicEnabled ? 'ON' : 'OFF';
        stateMusic.classList.toggle('is-off', !s.musicEnabled);
      }

      if (menuAudioLabel) {
        if (!s.sfxEnabled && !s.musicEnabled) {
          menuAudioLabel.textContent = 'MUTED';
        } else if (s.sfxEnabled && s.musicEnabled) {
          menuAudioLabel.textContent = 'SFX & BGM';
        } else {
          menuAudioLabel.textContent = s.sfxEnabled ? 'SFX ONLY' : 'BGM ONLY';
        }
      }

      const sliders = [
        { id: 'slider-master', out: 'val-master', val: s.masterVolume },
        { id: 'slider-music', out: 'val-music', val: s.musicVolume },
        { id: 'slider-sfx', out: 'val-sfx', val: s.sfxVolume }
      ];

      sliders.forEach((item) => {
        const input = document.getElementById(item.id);
        const output = document.getElementById(item.out);
        if (input) {
          input.value = String(item.val);
          input.style.setProperty('--progress', item.val + '%');
        }
        if (output) {
          output.textContent = item.val + '%';
        }
      });
    },

    resetSettings() {
      this.settings = Object.assign({}, DEFAULT_SETTINGS);
      this.applySettingsUI(true);
    },

    saveSettings() {
      return saveSettings(this.settings);
    }
  };

  window.ClashUI = UI;
})(window);
