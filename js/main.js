/* ==========================================================================
   CLASH OF HANDS — Entry Point, Event Binding & Ambient Particles (main.js)
   Phase 3: Connects UI navigation, game engine, meme reactions & Web Audio.
   ========================================================================== */

(function () {
  'use strict';

  const UI = window.ClashUI;
  const Game = window.ClashGame;
  const Sound = window.ClashSound;
  const Modes = window.ClashGameModes;
  const Stats = window.ClashStats;
  let submodalOpenedFromPause = false;
  let resetStatsArmed = false;

  /**
   * Refresh dynamic Mode Selection & Challenge Board views when entered.
   */
  function refreshModeScreens(screenName) {
    if (!Modes) return;
    if (screenName === 'modes') {
      Modes.renderModeSelectionUI();
    } else if (screenName === 'challenges') {
      Modes.renderChallengesUI(function (challenge) {
        if (challenge.forcedOpponent) {
          UI.selectCharacter(challenge.forcedOpponent);
          if (window.ClashBotAI && typeof window.ClashBotAI.resetBotMemory === 'function') {
            window.ClashBotAI.resetBotMemory(challenge.forcedOpponent);
          }
        }
        Modes.setMode('challenge', challenge.id);
        UI.showScreen('arena');
        if (Game) Game.resetGame();
      });
    } else if (screenName === 'arena') {
      Modes.renderArenaModeHUD();
    } else if (screenName === 'leaderboard' && Stats) {
      resetStatsArmed = false;
      const resetStatsBtn = document.getElementById('btn-reset-stats');
      if (resetStatsBtn) resetStatsBtn.textContent = 'RESET CAREER STATS';
      Stats.renderLeaderboardUI();
    }
  }

  /**
   * Initialize lightweight floating neon background particles.
   * Automatically respects prefers-reduced-motion.
   */
  function initParticles() {
    const canvas = document.getElementById('particles-canvas');
    if (!canvas || !canvas.getContext) return;

    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const palette = ['rgba(0, 229, 255,', 'rgba(59, 130, 246,', 'rgba(168, 85, 247,'];

    let width = 0;
    let height = 0;
    let particles = [];
    let rafId = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
    }

    function seedParticles() {
      const count = Math.min(48, Math.max(18, Math.floor((width * height) / 34000)));
      particles = [];
      for (let i = 0; i < count; i += 1) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * 2.1 + 0.7,
          vx: (Math.random() - 0.5) * 0.24,
          vy: -(Math.random() * 0.34 + 0.08),
          alpha: Math.random() * 0.45 + 0.16,
          color: palette[i % palette.length]
        });
      }
    }

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];

        if (!reducedMotion) {
          p.x += p.vx;
          p.y += p.vy;

          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color + p.alpha + ')';
        ctx.fill();
      }

      if (!reducedMotion && !document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = null;
      }
    }

    resize();
    drawFrame();

    window.addEventListener('resize', function () {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      resize();
      drawFrame();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (Sound && typeof Sound.setMusicPaused === 'function') {
          Sound.setMusicPaused(true);
        }
      } else {
        if (!reducedMotion && rafId === null) {
          drawFrame();
        }
        const gamePaused = Game && Game.getState().matchStatus === 'paused';
        if (Sound && typeof Sound.setMusicPaused === 'function' && !gamePaused) {
          Sound.setMusicPaused(false);
        }
      }
    });
  }

  /**
   * Close active modal and restore Pause or resume gameplay cleanly.
   */
  function handleCloseModal() {
    const activeId = UI.activeModal ? UI.activeModal.id : null;
    UI.closeAllModals();

    if (activeId !== 'modal-pause' && submodalOpenedFromPause) {
      submodalOpenedFromPause = false;
      UI.openModal('pause');
      return;
    }

    if (activeId === 'modal-pause') {
      submodalOpenedFromPause = false;
      if (Game && Game.getState().matchStatus === 'paused') {
        Game.togglePause(false);
      }
      return;
    }

    if (UI.currentScreen === 'arena' && Game && Game.getState().matchStatus === 'paused') {
      Game.togglePause(false);
    }
  }

  /**
   * Bind navigation, modal, character selection, gameplay & settings controls.
   */
  function bindEvents() {
    // Unlock Web Audio API on first user gesture & play subtle click SFX on buttons
    function unlockOnGesture() {
      if (Sound) {
        Sound.unlockAudio();
        Sound.syncSettings(UI.settings);
      }
    }
    document.addEventListener('pointerdown', unlockOnGesture, { once: true });
    document.addEventListener('keydown', unlockOnGesture, { once: true });

    document.addEventListener('click', (e) => {
      if (!Sound) return;
      const btn = e.target.closest('button');
      if (btn && !btn.disabled) {
        Sound.play('buttonClick');
      }
    });

    // Screen navigation buttons
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.nav;
        // Stop any running timers & reset arena cleanly when leaving or entering fresh
        submodalOpenedFromPause = false;
        if (Game && target !== 'arena' && target !== 'victory' && target !== 'defeat') {
          Game.resetGame();
        }
        UI.showScreen(target);
        if (Game && target === 'arena') {
          Game.resetGame();
        }
        refreshModeScreens(target);
      });
    });

    // Game Mode Selection cards (mouse + keyboard Enter/Space) & Play buttons
    document.querySelectorAll('.mode-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-play-mode]')) return;
        if (Modes) Modes.setMode(card.dataset.mode);
      });
      card.addEventListener('keydown', (e) => {
        if (e.target !== card) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (Modes) Modes.setMode(card.dataset.mode);
        }
      });
    });

    document.querySelectorAll('[data-play-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modeId = btn.dataset.playMode;
        if (!Modes) return;
        if (modeId === 'challenge') {
          Modes.setMode('challenge');
          UI.showScreen('challenges');
          refreshModeScreens('challenges');
        } else {
          Modes.setMode(modeId);
          UI.showScreen('arena');
          if (Game) Game.resetGame();
        }
      });
    });

    // Modal open triggers (pause active Arena match automatically)
    document.querySelectorAll('[data-open-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modalName = btn.dataset.openModal;
        const pauseOpen = UI.activeModal && UI.activeModal.id === 'modal-pause';
        submodalOpenedFromPause = pauseOpen && modalName !== 'pause';

        if (Game && UI.currentScreen === 'arena') {
          Game.togglePause(true);
        }
        UI.openModal(modalName);
      });
    });

    // Modal close triggers (close button & backdrop click)
    document.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => {
        handleCloseModal();
      });
    });

    // Character Selection cards
    document.querySelectorAll('.char-card').forEach((card) => {
      card.addEventListener('click', () => {
        UI.selectCharacter(card.dataset.character);
        if (window.ClashBotAI && typeof window.ClashBotAI.resetBotMemory === 'function') {
          window.ClashBotAI.resetBotMemory(card.dataset.character);
        }
      });
    });

    // Arena Start Match control
    const startMatchBtn = document.getElementById('btn-start-match');
    if (startMatchBtn && Game) {
      startMatchBtn.addEventListener('click', () => {
        Game.startGame();
      });
    }

    // Arena Restart Match control
    const restartMatchBtn = document.getElementById('btn-restart-match');
    if (restartMatchBtn && Game) {
      restartMatchBtn.addEventListener('click', () => {
        Game.restartGame();
      });
    }

    // Outcome & Pause Restart / Play Again / Rematch controls
    document.querySelectorAll('[data-restart-match]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (Game) Game.restartGame();
      });
    });

    // Rock / Paper / Scissors gameplay buttons
    document.querySelectorAll('.move-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (Game) Game.playRound(btn.dataset.move);
      });
    });

    // Settings audio toggles (persisted safely in localStorage)
    const toggleSfx = document.getElementById('toggle-sfx');
    if (toggleSfx) {
      toggleSfx.addEventListener('change', (e) => {
        UI.settings.sfxEnabled = e.target.checked;
        UI.applySettingsUI(true);
        if (Sound) {
          Sound.syncSettings(UI.settings);
          if (e.target.checked) Sound.play('buttonClick');
        }
      });
    }

    const toggleMusic = document.getElementById('toggle-music');
    if (toggleMusic) {
      toggleMusic.addEventListener('change', (e) => {
        UI.settings.musicEnabled = e.target.checked;
        UI.applySettingsUI(true);
        if (Sound) Sound.syncSettings(UI.settings);
      });
    }

    // Settings audio volume sliders
    const sliderMap = [
      { id: 'slider-master', key: 'masterVolume' },
      { id: 'slider-music', key: 'musicVolume' },
      { id: 'slider-sfx', key: 'sfxVolume' }
    ];

    sliderMap.forEach((entry) => {
      const slider = document.getElementById(entry.id);
      if (!slider) return;
      slider.addEventListener('input', (e) => {
        UI.settings[entry.key] = Number(e.target.value);
        UI.applySettingsUI(true);
        if (Sound) Sound.syncSettings(UI.settings);
      });
    });

    // Settings reset button
    const resetBtn = document.getElementById('btn-reset-settings');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        UI.resetSettings();
        if (Sound) Sound.syncSettings(UI.settings);
      });
    }

    // Career stats two-step safe reset (no browser alert/confirm dialog)
    const resetStatsBtn = document.getElementById('btn-reset-stats');
    if (resetStatsBtn && Stats) {
      resetStatsBtn.addEventListener('click', () => {
        if (!resetStatsArmed) {
          resetStatsArmed = true;
          resetStatsBtn.textContent = 'CLICK AGAIN TO CONFIRM RESET';
          return;
        }
        resetStatsArmed = false;
        resetStatsBtn.textContent = 'RESET CAREER STATS';
        Stats.resetStats();
      });
    }

    // Keyboard shortcuts: Escape closes modals / resumes, or opens Pause in Arena
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;

      if (UI.activeModal) {
        handleCloseModal();
      } else if (UI.currentScreen === 'arena') {
        if (Game) Game.togglePause(true);
        UI.openModal('pause');
      }
    });
  }

  /**
   * Boot Application Shell
   */
  document.addEventListener('DOMContentLoaded', function () {
    UI.syncCharacterDisplay();
    UI.applySettingsUI();
    if (Sound) Sound.syncSettings(UI.settings);
    if (Modes) {
      Modes.renderModeSelectionUI();
      Modes.renderArenaModeHUD();
    }
    if (Stats) {
      Stats.renderLeaderboardUI();
    }
    if (Game) Game.resetGame();
    bindEvents();
    initParticles();
  });
})();
