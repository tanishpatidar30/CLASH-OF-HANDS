/* ==========================================================================
   CLASH OF HANDS — Career Statistics, History & Achievements (storage.js)
   Phase 6: Isolated localStorage persistence, safe parsing & Leaderboard UI.
   Never duplicates winner detection or overwrites Phase 5 mode records.
   ========================================================================== */

(function (window) {
  'use strict';

  const STORAGE_KEY = 'clash_of_hands_stats_v1';
  const MAX_HISTORY = 10;

  const ACHIEVEMENTS = [
    {
      id: 'first_blood',
      icon: '🏆',
      title: 'First Victory',
      description: 'Win your first completed match.',
      target: 1,
      progress: function (s) { return s.totalWins; }
    },
    {
      id: 'streak_3',
      icon: '🔥',
      title: 'Hot Streak',
      description: 'Win 3 matches in a row.',
      target: 3,
      progress: function (s) { return s.bestWinStreak; }
    },
    {
      id: 'streak_5',
      icon: '⚡',
      title: 'Arcade Legend',
      description: 'Reach a 5-match winning streak.',
      target: 5,
      progress: function (s) { return s.bestWinStreak; }
    },
    {
      id: 'veteran_10',
      icon: '🎮',
      title: 'Arena Veteran',
      description: 'Complete 10 total matches.',
      target: 10,
      progress: function (s) { return s.totalMatches; }
    },
    {
      id: 'sigma_hunter',
      icon: '👑',
      title: 'Sigma Hunter',
      description: 'Defeat SIGMA BOT in a match.',
      target: 1,
      progress: function (s) { return s.rivals.sigma.wins; }
    },
    {
      id: 'survivor',
      icon: '🛡️',
      title: 'Survival Expert',
      description: 'Reach a 5-win streak in Endless Survival.',
      target: 5,
      progress: function (s) { return s.bestSurvivalStreak; }
    },
    {
      id: 'speed_scorer',
      icon: '⏱️',
      title: 'Time Crusher',
      description: 'Score 10+ points in Time Attack.',
      target: 10,
      progress: function (s) { return s.bestTimeAttackScore; }
    },
    {
      id: 'triple_threat',
      icon: '🌟',
      title: 'Triple Threat',
      description: 'Defeat NOOB BOT, TOXIC BOT, and SIGMA BOT.',
      target: 3,
      progress: function (s) {
        let count = 0;
        if (s.rivals.noob.wins > 0) count += 1;
        if (s.rivals.toxic.wins > 0) count += 1;
        if (s.rivals.sigma.wins > 0) count += 1;
        return count;
      }
    }
  ];

  const MODE_LABELS = {
    classic: 'Classic',
    survival: 'Survival',
    timeAttack: 'Time Attack',
    challenge: 'Challenge'
  };

  function createDefaultStats() {
    return {
      totalMatches: 0,
      totalRounds: 0,
      totalWins: 0,
      totalLosses: 0,
      totalDraws: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
      totalSurvivalWins: 0,
      bestSurvivalStreak: 0,
      bestTimeAttackScore: 0,
      rivals: {
        noob: { wins: 0, losses: 0, draws: 0 },
        toxic: { wins: 0, losses: 0, draws: 0 },
        sigma: { wins: 0, losses: 0, draws: 0 }
      },
      history: [],
      achievements: {}
    };
  }

  function sanitizeInt(value) {
    const num = Math.floor(Number(value));
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  /**
   * Safely load career statistics from localStorage without throwing.
   */
  function loadStats() {
    const defaults = createDefaultStats();
    try {
      if (typeof window.localStorage === 'undefined') return defaults;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults;

      const stats = createDefaultStats();
      stats.totalMatches = sanitizeInt(parsed.totalMatches);
      stats.totalRounds = sanitizeInt(parsed.totalRounds);
      stats.totalWins = sanitizeInt(parsed.totalWins);
      stats.totalLosses = sanitizeInt(parsed.totalLosses);
      stats.totalDraws = sanitizeInt(parsed.totalDraws);
      stats.currentWinStreak = sanitizeInt(parsed.currentWinStreak);
      stats.bestWinStreak = sanitizeInt(parsed.bestWinStreak);
      stats.totalSurvivalWins = sanitizeInt(parsed.totalSurvivalWins);
      stats.bestSurvivalStreak = sanitizeInt(parsed.bestSurvivalStreak);
      stats.bestTimeAttackScore = sanitizeInt(parsed.bestTimeAttackScore);

      if (parsed.rivals && typeof parsed.rivals === 'object') {
        ['noob', 'toxic', 'sigma'].forEach(function (bot) {
          const r = parsed.rivals[bot];
          if (r && typeof r === 'object') {
            stats.rivals[bot] = {
              wins: sanitizeInt(r.wins),
              losses: sanitizeInt(r.losses),
              draws: sanitizeInt(r.draws)
            };
          }
        });
      }

      if (Array.isArray(parsed.history)) {
        stats.history = parsed.history.slice(0, MAX_HISTORY).filter(function (entry) {
          return entry && typeof entry === 'object' && entry.outcome && entry.opponent;
        });
      }

      if (parsed.achievements && typeof parsed.achievements === 'object') {
        ACHIEVEMENTS.forEach(function (ach) {
          const saved = parsed.achievements[ach.id];
          if (saved && saved.unlocked) {
            stats.achievements[ach.id] = {
              unlocked: true,
              unlockedAt: typeof saved.unlockedAt === 'string' ? saved.unlockedAt : null
            };
          }
        });
      }

      return stats;
    } catch (err) {
      return defaults;
    }
  }

  /**
   * Persist career statistics cleanly under its own isolated key.
   */
  function saveStats() {
    try {
      if (typeof window.localStorage === 'undefined') return false;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
      return true;
    } catch (err) {
      return false;
    }
  }

  let stats = loadStats();
  let lastToastTimerId = null;

  /**
   * Sync best survival / time attack records from Phase 5 module if higher.
   */
  function syncModeRecords() {
    const modes = window.ClashGameModes;
    if (!modes || typeof modes.getRecords !== 'function') return;
    const modeRecs = modes.getRecords();
    if (!modeRecs) return;

    if (sanitizeInt(modeRecs.bestSurvivalStreak) > stats.bestSurvivalStreak) {
      stats.bestSurvivalStreak = sanitizeInt(modeRecs.bestSurvivalStreak);
    }
    if (sanitizeInt(modeRecs.bestTimeAttackScore) > stats.bestTimeAttackScore) {
      stats.bestTimeAttackScore = sanitizeInt(modeRecs.bestTimeAttackScore);
    }
  }

  /**
   * Calculate Win Rate safely: (Total Wins / Total Matches) * 100.
   * Returns 0 when zero matches have been played.
   */
  function getWinRate() {
    if (stats.totalMatches <= 0) return 0;
    return Math.round((stats.totalWins / stats.totalMatches) * 1000) / 10;
  }

  /**
   * Evaluate achievements from current career stats and unlock any newly earned ones.
   */
  function evaluateAchievements() {
    syncModeRecords();
    const newlyUnlocked = [];

    ACHIEVEMENTS.forEach(function (ach) {
      const already = Boolean(stats.achievements[ach.id] && stats.achievements[ach.id].unlocked);
      if (already) return;
      const value = sanitizeInt(ach.progress(stats));
      if (value >= ach.target) {
        stats.achievements[ach.id] = {
          unlocked: true,
          unlockedAt: new Date().toISOString()
        };
        newlyUnlocked.push(ach);
      }
    });

    if (newlyUnlocked.length > 0) {
      saveStats();
    }
    return newlyUnlocked;
  }

  /**
   * Record one completed match into career stats, rival head-to-head, history & achievements.
   * Ignores incomplete/invalid outcomes.
   */
  function recordMatch(matchInfo) {
    if (!matchInfo || typeof matchInfo !== 'object') return [];
    const outcome = matchInfo.outcome;
    if (outcome !== 'player' && outcome !== 'computer' && outcome !== 'draw') {
      return [];
    }

    const opponentId = ['noob', 'toxic', 'sigma'].includes(matchInfo.opponentId)
      ? matchInfo.opponentId
      : 'noob';
    const modeId = MODE_LABELS[matchInfo.mode] ? matchInfo.mode : 'classic';
    const roundsPlayed = sanitizeInt(matchInfo.roundsPlayed);
    const playerScore = sanitizeInt(matchInfo.playerScore);
    const computerScore = sanitizeInt(matchInfo.computerScore);

    stats.totalMatches += 1;
    stats.totalRounds += roundsPlayed;

    if (outcome === 'player') {
      stats.totalWins += 1;
      stats.currentWinStreak += 1;
      if (stats.currentWinStreak > stats.bestWinStreak) {
        stats.bestWinStreak = stats.currentWinStreak;
      }
      stats.rivals[opponentId].wins += 1;
    } else if (outcome === 'computer') {
      stats.totalLosses += 1;
      stats.currentWinStreak = 0;
      stats.rivals[opponentId].losses += 1;
    } else {
      stats.totalDraws += 1;
      stats.currentWinStreak = 0;
      stats.rivals[opponentId].draws += 1;
    }

    if (modeId === 'survival') {
      const runStreak = sanitizeInt(matchInfo.survivalStreak);
      stats.totalSurvivalWins += runStreak;
      if (runStreak > stats.bestSurvivalStreak) {
        stats.bestSurvivalStreak = runStreak;
      }
    }

    if (modeId === 'timeAttack' && playerScore > stats.bestTimeAttackScore) {
      stats.bestTimeAttackScore = playerScore;
    }

    syncModeRecords();

    // Add entry to recent match history (newest first, capped at MAX_HISTORY)
    stats.history.unshift({
      outcome: outcome,
      opponent: opponentId,
      opponentName: matchInfo.opponentName || (opponentId.toUpperCase() + ' BOT'),
      mode: modeId,
      scoreText: modeId === 'timeAttack'
        ? playerScore + ' pts'
        : modeId === 'survival'
          ? sanitizeInt(matchInfo.survivalStreak) + ' streak'
          : playerScore + ' : ' + computerScore,
      roundsPlayed: roundsPlayed,
      timestamp: new Date().toISOString()
    });
    if (stats.history.length > MAX_HISTORY) {
      stats.history = stats.history.slice(0, MAX_HISTORY);
    }

    const newlyUnlocked = evaluateAchievements();
    saveStats();
    renderLeaderboardUI();

    if (newlyUnlocked.length > 0) {
      showAchievementToast(newlyUnlocked[0]);
    }
    return newlyUnlocked;
  }

  /**
   * Show a subtle non-blocking toast when an achievement unlocks.
   */
  function showAchievementToast(achievement) {
    const toast = document.getElementById('achievement-toast');
    if (!toast || !achievement) return;

    const iconEl = document.getElementById('achievement-toast-icon');
    const titleEl = document.getElementById('achievement-toast-title');
    if (iconEl) iconEl.textContent = achievement.icon;
    if (titleEl) titleEl.textContent = achievement.title;

    toast.hidden = false;
    toast.classList.add('is-visible');

    if (lastToastTimerId !== null) {
      window.clearTimeout(lastToastTimerId);
    }
    lastToastTimerId = window.setTimeout(function () {
      toast.classList.remove('is-visible');
      toast.hidden = true;
      lastToastTimerId = null;
    }, 3400);
  }

  /**
   * Reset career statistics & achievements safely (does not touch settings or modes).
   */
  function resetStats() {
    stats = createDefaultStats();
    if (lastToastTimerId !== null) {
      window.clearTimeout(lastToastTimerId);
      lastToastTimerId = null;
    }
    const toast = document.getElementById('achievement-toast');
    if (toast) {
      toast.classList.remove('is-visible');
      toast.hidden = true;
    }
    saveStats();
    renderLeaderboardUI();
  }

  /**
   * Render live career stats, secondary mode stats, rival head-to-head,
   * recent match history & achievements grid into the Leaderboard screen.
   */
  function renderLeaderboardUI() {
    syncModeRecords();
    const winRate = getWinRate();

    const setTxt = function (id, val) {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    // Primary 6 KPI cards
    setTxt('stat-total-matches', stats.totalMatches);
    setTxt('stat-total-wins', stats.totalWins);
    setTxt('stat-total-losses', stats.totalLosses);
    setTxt('stat-total-draws', stats.totalDraws);
    setTxt('stat-best-streak', stats.bestWinStreak);
    setTxt('stat-win-rate', (stats.totalMatches > 0 ? winRate.toFixed(1) : '0') + '%');

    const rateFill = document.getElementById('stat-win-rate-bar');
    if (rateFill) {
      rateFill.style.width = Math.max(0, Math.min(100, winRate)) + '%';
    }

    // Secondary career strip
    setTxt('stat-total-rounds', stats.totalRounds);
    setTxt('stat-current-streak', stats.currentWinStreak);
    setTxt('stat-survival-wins', stats.totalSurvivalWins);
    setTxt('stat-best-survival', stats.bestSurvivalStreak);
    setTxt('stat-best-timeattack', stats.bestTimeAttackScore + ' pts');

    // Rival Head-to-Head
    ['noob', 'toxic', 'sigma'].forEach(function (bot) {
      const r = stats.rivals[bot];
      setTxt('rival-record-' + bot, r.wins + ' W · ' + r.losses + ' L · ' + r.draws + ' D');
    });

    // Recent Match History
    const historyEl = document.getElementById('lb-history-list');
    if (historyEl) {
      if (stats.history.length === 0) {
        historyEl.innerHTML = ''
          + '<div class="empty-state">'
          + '  <p class="empty-state__title">No matches recorded yet</p>'
          + '  <p class="empty-state__sub">Finish any match to populate your career stats and match history.</p>'
          + '</div>';
      } else {
        historyEl.innerHTML = stats.history.map(function (entry) {
          const badge = entry.outcome === 'player' ? 'WIN' : entry.outcome === 'computer' ? 'LOSS' : 'DRAW';
          const cls = entry.outcome === 'player' ? 'is-win' : entry.outcome === 'computer' ? 'is-loss' : 'is-draw';
          const modeLabel = MODE_LABELS[entry.mode] || 'Classic';
          return ''
            + '<div class="history-item ' + cls + '">'
            + '  <span class="history-item__badge">' + badge + '</span>'
            + '  <div class="history-item__info">'
            + '    <strong>vs ' + entry.opponentName + '</strong>'
            + '    <span>' + modeLabel + ' · ' + entry.roundsPlayed + ' round(s)</span>'
            + '  </div>'
            + '  <span class="history-item__score">' + entry.scoreText + '</span>'
            + '</div>';
        }).join('');
      }
    }

    // Achievements Grid
    const achContainer = document.getElementById('achievements-grid');
    const achSummary = document.getElementById('achievements-summary');
    let unlockedCount = 0;

    if (achContainer) {
      achContainer.innerHTML = ACHIEVEMENTS.map(function (ach) {
        const unlocked = Boolean(stats.achievements[ach.id] && stats.achievements[ach.id].unlocked);
        if (unlocked) unlockedCount += 1;
        const rawProgress = sanitizeInt(ach.progress(stats));
        const shown = unlocked ? ach.target : Math.min(ach.target, rawProgress);
        const pct = Math.round((shown / ach.target) * 100);

        return ''
          + '<article class="ach-card glass-panel ' + (unlocked ? 'is-unlocked' : 'is-locked') + '">'
          + '  <div class="ach-card__icon" aria-hidden="true">' + ach.icon + '</div>'
          + '  <div class="ach-card__body">'
          + '    <div class="ach-card__head">'
          + '      <h4 class="ach-card__title">' + ach.title + '</h4>'
          + '      <span class="ach-card__state">' + (unlocked ? 'UNLOCKED' : shown + ' / ' + ach.target) + '</span>'
          + '    </div>'
          + '    <p class="ach-card__desc">' + ach.description + '</p>'
          + '    <div class="ach-card__bar"><span class="ach-card__fill" style="width:' + pct + '%;"></span></div>'
          + '  </div>'
          + '</article>';
      }).join('');
    }

    if (achSummary) {
      achSummary.textContent = unlockedCount + ' / ' + ACHIEVEMENTS.length + ' Unlocked';
    }
  }

  function getStats() {
    syncModeRecords();
    const copy = JSON.parse(JSON.stringify(stats));
    copy.winRate = getWinRate();
    return copy;
  }

  function getAchievements() {
    return ACHIEVEMENTS.map(function (ach) {
      const unlocked = Boolean(stats.achievements[ach.id] && stats.achievements[ach.id].unlocked);
      return {
        id: ach.id,
        title: ach.title,
        description: ach.description,
        target: ach.target,
        progress: unlocked ? ach.target : Math.min(ach.target, sanitizeInt(ach.progress(stats))),
        unlocked: unlocked
      };
    });
  }

  window.ClashStats = {
    STORAGE_KEY: STORAGE_KEY,
    ACHIEVEMENTS: ACHIEVEMENTS,
    recordMatch: recordMatch,
    getStats: getStats,
    getWinRate: getWinRate,
    getAchievements: getAchievements,
    resetStats: resetStats,
    renderLeaderboardUI: renderLeaderboardUI
  };
})(window);
