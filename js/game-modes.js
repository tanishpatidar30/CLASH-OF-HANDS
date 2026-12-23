/* ==========================================================================
   CLASH OF HANDS — Advanced Game Modes & Persistence Engine (game-modes.js)
   Phase 5: Modular mode rules separated from core RPS winner detection.
   Modes:
   - classic:    Best of 5 (first to 3 wins, max 5 rounds) — default
   - survival:   Endless Survival (win +1, draw continues, first loss ends run)
   - timeAttack: 60s Time Attack (win +2, draw +1, loss 0, timer stops moves)
   - challenge:  Progressive challenges with real tracking & unlock logic
   Persistence: Safe localStorage under its own isolated key.
   ========================================================================== */

(function (window) {
  'use strict';

  const STORAGE_KEY = 'clash_of_hands_modes_v1';
  const TIME_ATTACK_DURATION = 60;
  const SPEED_RUN_DURATION = 45;

  const MODES = {
    classic: {
      id: 'classic',
      title: 'CLASSIC BATTLE',
      shortLabel: 'BO5',
      difficulty: 'ALL RIVALS',
      description: 'The signature Best-of-5 showdown against your chosen rival.',
      rules: 'First to 3 wins · Max 5 rounds · Draws count as rounds',
      accent: 'cyan'
    },
    survival: {
      id: 'survival',
      title: 'ENDLESS SURVIVAL',
      shortLabel: 'SURVIVAL',
      difficulty: 'ESCALATING',
      description: 'Keep fighting round after round until your very first defeat.',
      rules: 'Win = +1 streak · Draw continues · First loss ends run',
      accent: 'amber'
    },
    timeAttack: {
      id: 'timeAttack',
      title: 'TIME ATTACK',
      shortLabel: '60S',
      difficulty: 'FAST PACED',
      description: 'Score as many points as possible before the 60-second clock hits zero.',
      rules: 'Win = +2 pts · Draw = +1 pt · Loss = 0 pts · 60s limit',
      accent: 'purple'
    },
    challenge: {
      id: 'challenge',
      title: 'CHALLENGE MODE',
      shortLabel: 'CHALLENGE',
      difficulty: 'PROGRESSIVE',
      description: 'Complete skill-based objectives to unlock new trials and badges.',
      rules: '5 unique trials · Progressive unlocks · Earned badges',
      accent: 'emerald'
    }
  };

  /**
   * Challenge definitions with real unlock dependencies & objectives.
   */
  const CHALLENGES = [
    {
      id: 'streak3',
      title: 'Hot Hand',
      description: 'Prove your momentum by winning 3 rounds in a row.',
      objective: 'Win 3 consecutive rounds',
      target: 3,
      badge: 'STREAK SPARK',
      requires: null,
      forcedOpponent: null,
      timeLimit: 0,
      matchMode: 'survival'
    },
    {
      id: 'noRock',
      title: 'Paper & Blade',
      description: 'Win a full Best-of-5 match without selecting Rock even once.',
      objective: 'Win a match with 0 Rock moves',
      target: 3,
      badge: 'NO-ROCK TACTICIAN',
      requires: null,
      forcedOpponent: null,
      timeLimit: 0,
      matchMode: 'classic'
    },
    {
      id: 'beatSigma',
      title: 'Sigma Slayer',
      description: 'Outsmart the analytical Hard AI in a Best-of-5 showdown.',
      objective: 'Defeat SIGMA BOT in a match',
      target: 1,
      badge: 'GRANDMASTER BREAKER',
      requires: 'streak3',
      forcedOpponent: 'sigma',
      timeLimit: 0,
      matchMode: 'classic'
    },
    {
      id: 'streak5',
      title: 'Unstoppable Force',
      description: 'Stay ice-cold and chain 5 consecutive round victories.',
      objective: 'Win 5 consecutive rounds',
      target: 5,
      badge: 'IRON STREAK',
      requires: 'streak3',
      forcedOpponent: null,
      timeLimit: 0,
      matchMode: 'survival'
    },
    {
      id: 'speedRun',
      title: 'Lightning Clash',
      description: 'Win a Best-of-5 match before the 45-second timer expires.',
      objective: 'Win a match within 45 seconds',
      target: 3,
      badge: 'CHRONO CHAMPION',
      requires: 'beatSigma',
      forcedOpponent: null,
      timeLimit: SPEED_RUN_DURATION,
      matchMode: 'classic'
    }
  ];

  function createDefaultRecords() {
    const challengeRecords = {};
    CHALLENGES.forEach(function (ch) {
      challengeRecords[ch.id] = {
        completed: false,
        bestProgress: 0,
        completedAt: null
      };
    });
    return {
      bestSurvivalStreak: 0,
      bestTimeAttackScore: 0,
      challenges: challengeRecords
    };
  }

  /**
   * Safe localStorage loader with fallback defaults.
   */
  function loadRecords() {
    const defaults = createDefaultRecords();
    try {
      if (typeof window.localStorage === 'undefined') {
        return defaults;
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults;

      const merged = createDefaultRecords();
      merged.bestSurvivalStreak = Math.max(0, Math.floor(Number(parsed.bestSurvivalStreak) || 0));
      merged.bestTimeAttackScore = Math.max(0, Math.floor(Number(parsed.bestTimeAttackScore) || 0));

      if (parsed.challenges && typeof parsed.challenges === 'object') {
        CHALLENGES.forEach(function (ch) {
          const saved = parsed.challenges[ch.id];
          if (saved && typeof saved === 'object') {
            merged.challenges[ch.id] = {
              completed: Boolean(saved.completed),
              bestProgress: Math.max(0, Math.min(ch.target, Math.floor(Number(saved.bestProgress) || 0))),
              completedAt: typeof saved.completedAt === 'string' ? saved.completedAt : null
            };
          }
        });
      }
      return merged;
    } catch (err) {
      return defaults;
    }
  }

  /**
   * Safe localStorage writer (never touches unrelated settings/stats keys).
   */
  function saveRecords() {
    try {
      if (typeof window.localStorage === 'undefined') return false;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      return true;
    } catch (err) {
      return false;
    }
  }

  let records = loadRecords();
  let activeMode = 'classic';
  let activeChallengeId = null;

  // Per-match runtime state for modes
  const runtime = {
    survivalStreak: 0,
    survivalDraws: 0,
    timeAttackWins: 0,
    timeAttackDraws: 0,
    timeAttackLosses: 0,
    timeRemaining: 0,
    usedRock: false,
    failedConstraint: false,
    challengeProgress: 0,
    challengeCompletedNow: false,
    timerExpired: false,
    lastRecordBroken: false
  };

  let timerIntervalId = null;
  let onTimeExpiredCallback = null;

  function stopTimer() {
    if (timerIntervalId !== null) {
      window.clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
  }

  function getChallengeById(challengeId) {
    for (let i = 0; i < CHALLENGES.length; i += 1) {
      if (CHALLENGES[i].id === challengeId) return CHALLENGES[i];
    }
    return null;
  }

  function isChallengeUnlocked(challengeId) {
    const ch = getChallengeById(challengeId);
    if (!ch) return false;
    if (!ch.requires) return true;
    return Boolean(records.challenges[ch.requires] && records.challenges[ch.requires].completed);
  }

  function isChallengeCompleted(challengeId) {
    return Boolean(records.challenges[challengeId] && records.challenges[challengeId].completed);
  }

  function setMode(modeId, challengeId) {
    if (!MODES[modeId]) return false;
    stopTimer();
    activeMode = modeId;

    if (modeId === 'challenge') {
      const targetChallenge = getChallengeById(challengeId || activeChallengeId || 'streak3');
      if (targetChallenge && isChallengeUnlocked(targetChallenge.id)) {
        activeChallengeId = targetChallenge.id;
      } else {
        activeChallengeId = 'streak3';
      }
    } else {
      activeChallengeId = null;
    }

    renderModeSelectionUI();
    renderArenaModeHUD();
    return true;
  }

  function getActiveMode() {
    return activeMode;
  }

  function getActiveModeData() {
    return Object.assign({}, MODES[activeMode] || MODES.classic);
  }

  function getActiveChallenge() {
    if (activeMode !== 'challenge' || !activeChallengeId) return null;
    return getChallengeById(activeChallengeId);
  }

  function getModeCountdownDuration() {
    if (activeMode === 'timeAttack') return TIME_ATTACK_DURATION;
    const ch = getActiveChallenge();
    if (ch && ch.timeLimit > 0) return ch.timeLimit;
    return 0;
  }

  /**
   * Reset transient per-match mode runtime state and halt active timers.
   */
  function onReset() {
    stopTimer();
    runtime.survivalStreak = 0;
    runtime.survivalDraws = 0;
    runtime.timeAttackWins = 0;
    runtime.timeAttackDraws = 0;
    runtime.timeAttackLosses = 0;
    runtime.timeRemaining = getModeCountdownDuration();
    runtime.usedRock = false;
    runtime.failedConstraint = false;
    runtime.challengeProgress = 0;
    runtime.challengeCompletedNow = false;
    runtime.timerExpired = false;
    runtime.lastRecordBroken = false;
    renderArenaModeHUD();
  }

  /**
   * Start countdown interval for Time Attack (60s) or timed Challenge (45s).
   * Guarantees only one interval runs at a time.
   */
  function startTimer() {
    stopTimer();
    const duration = getModeCountdownDuration();
    if (duration <= 0) return;

    if (runtime.timeRemaining <= 0) {
      runtime.timeRemaining = duration;
    }

    renderArenaModeHUD();

    timerIntervalId = window.setInterval(function () {
      if (runtime.timeRemaining <= 0) {
        stopTimer();
        return;
      }

      runtime.timeRemaining = Math.max(0, runtime.timeRemaining - 1);
      renderArenaModeHUD();

      if (runtime.timeRemaining <= 0) {
        stopTimer();
        runtime.timerExpired = true;
        if (typeof onTimeExpiredCallback === 'function') {
          onTimeExpiredCallback();
        }
      }
    }, 1000);
  }

  function onMatchStart(expireCallback) {
    onReset();
    onTimeExpiredCallback = typeof expireCallback === 'function' ? expireCallback : null;
    if (getModeCountdownDuration() > 0) {
      startTimer();
    }
    renderArenaModeHUD();
  }

  function onPause(isPaused) {
    if (isPaused) {
      stopTimer();
    } else if (getModeCountdownDuration() > 0 && runtime.timeRemaining > 0 && !runtime.timerExpired) {
      startTimer();
    }
    renderArenaModeHUD();
  }

  /**
   * Return point increments for the active mode without duplicating winner detection.
   */
  function getRoundDelta(roundWinner) {
    if (activeMode === 'timeAttack') {
      if (roundWinner === 'player') return { playerPoints: 2, computerPoints: 0 };
      if (roundWinner === 'draw') return { playerPoints: 1, computerPoints: 0 };
      return { playerPoints: 0, computerPoints: 0 };
    }
    if (activeMode === 'survival') {
      if (roundWinner === 'player') return { playerPoints: 1, computerPoints: 0 };
      if (roundWinner === 'computer') return { playerPoints: 0, computerPoints: 1 };
      return { playerPoints: 0, computerPoints: 0 };
    }
    // Classic Battle & Challenge Mode default scoring
    if (roundWinner === 'player') return { playerPoints: 1, computerPoints: 0 };
    if (roundWinner === 'computer') return { playerPoints: 0, computerPoints: 1 };
    return { playerPoints: 0, computerPoints: 0 };
  }

  /**
   * Save challenge completion & best progress safely.
   */
  function markChallengeProgress(challengeId, progress, completed) {
    const ch = getChallengeById(challengeId);
    if (!ch || !records.challenges[challengeId]) return;

    const entry = records.challenges[challengeId];
    const clamped = Math.max(0, Math.min(ch.target, progress));
    if (clamped > entry.bestProgress) {
      entry.bestProgress = clamped;
    }
    if (completed && !entry.completed) {
      entry.completed = true;
      entry.completedAt = new Date().toISOString();
      runtime.challengeCompletedNow = true;
    }
    saveRecords();
  }

  /**
   * Evaluate mode-specific round completion rules & end conditions.
   * Returns { shouldEndMatch, matchWinner, modeNote } or null to let Classic handle it.
   */
  function onRoundComplete(info) {
    const playerMove = info.playerMove;
    const roundWinner = info.roundWinner;
    const playerScore = info.playerScore;
    const computerScore = info.computerScore;
    const currentRound = info.currentRound;
    const opponentId = info.opponentId;

    if (playerMove === 'rock') {
      runtime.usedRock = true;
    }

    // 1. ENDLESS SURVIVAL
    if (activeMode === 'survival') {
      if (roundWinner === 'player') {
        runtime.survivalStreak += 1;
        if (runtime.survivalStreak > records.bestSurvivalStreak) {
          records.bestSurvivalStreak = runtime.survivalStreak;
          runtime.lastRecordBroken = true;
          saveRecords();
        }
        renderArenaModeHUD();
        return {
          shouldEndMatch: false,
          matchWinner: null,
          modeNote: 'Survival Streak: ' + runtime.survivalStreak + ' · Keep going!'
        };
      }
      if (roundWinner === 'draw') {
        runtime.survivalDraws += 1;
        renderArenaModeHUD();
        return {
          shouldEndMatch: false,
          matchWinner: null,
          modeNote: 'Draw! Survival run stays alive'
        };
      }
      // First loss ends the Endless Survival run
      if (runtime.survivalStreak > records.bestSurvivalStreak) {
        records.bestSurvivalStreak = runtime.survivalStreak;
        runtime.lastRecordBroken = true;
        saveRecords();
      }
      renderArenaModeHUD();
      return {
        shouldEndMatch: true,
        matchWinner: 'computer',
        modeNote: 'Run ended at streak ' + runtime.survivalStreak
      };
    }

    // 2. TIME ATTACK (60 seconds)
    if (activeMode === 'timeAttack') {
      if (roundWinner === 'player') runtime.timeAttackWins += 1;
      else if (roundWinner === 'draw') runtime.timeAttackDraws += 1;
      else runtime.timeAttackLosses += 1;

      if (playerScore > records.bestTimeAttackScore) {
        records.bestTimeAttackScore = playerScore;
        runtime.lastRecordBroken = true;
        saveRecords();
      }

      renderArenaModeHUD();

      if (runtime.timeRemaining <= 0 || runtime.timerExpired) {
        return {
          shouldEndMatch: true,
          matchWinner: playerScore > 0 ? 'player' : 'draw',
          modeNote: 'Time expired! Final score: ' + playerScore
        };
      }
      return {
        shouldEndMatch: false,
        matchWinner: null,
        modeNote: roundWinner === 'player'
          ? '+2 pts · ' + runtime.timeRemaining + 's left'
          : roundWinner === 'draw'
            ? '+1 pt · ' + runtime.timeRemaining + 's left'
            : '+0 pts · ' + runtime.timeRemaining + 's left'
      };
    }

    // 3. CHALLENGE MODE
    if (activeMode === 'challenge') {
      const ch = getActiveChallenge();
      if (!ch) return null;

      if (ch.id === 'streak3' || ch.id === 'streak5') {
        if (roundWinner === 'player') {
          runtime.survivalStreak += 1;
          runtime.challengeProgress = runtime.survivalStreak;
          const done = runtime.survivalStreak >= ch.target;
          markChallengeProgress(ch.id, runtime.challengeProgress, done);
          renderArenaModeHUD();
          if (done) {
            return {
              shouldEndMatch: true,
              matchWinner: 'player',
              modeNote: 'Challenge Complete: ' + ch.title + '!'
            };
          }
          return {
            shouldEndMatch: false,
            matchWinner: null,
            modeNote: ch.title + ': ' + runtime.challengeProgress + ' / ' + ch.target + ' wins'
          };
        }
        if (roundWinner === 'draw') {
          renderArenaModeHUD();
          return {
            shouldEndMatch: false,
            matchWinner: null,
            modeNote: 'Draw! Streak paused at ' + runtime.survivalStreak
          };
        }
        // Any loss fails streak challenges
        runtime.failedConstraint = true;
        renderArenaModeHUD();
        return {
          shouldEndMatch: true,
          matchWinner: 'computer',
          modeNote: 'Streak broken — challenge failed!'
        };
      }

      if (ch.id === 'noRock') {
        if (playerMove === 'rock') {
          runtime.failedConstraint = true;
          renderArenaModeHUD();
          return {
            shouldEndMatch: true,
            matchWinner: 'computer',
            modeNote: 'You used Rock! Challenge failed.'
          };
        }
        runtime.challengeProgress = Math.min(ch.target, playerScore);
        markChallengeProgress(ch.id, runtime.challengeProgress, false);

        if (playerScore >= 3 || (currentRound >= 5 && playerScore > computerScore)) {
          markChallengeProgress(ch.id, ch.target, true);
          renderArenaModeHUD();
          return { shouldEndMatch: true, matchWinner: 'player', modeNote: 'No-Rock Victory!' };
        }
        if (computerScore >= 3 || (currentRound >= 5 && computerScore > playerScore)) {
          renderArenaModeHUD();
          return { shouldEndMatch: true, matchWinner: 'computer', modeNote: 'Challenge failed — opponent won.' };
        }
        if (currentRound >= 5 && playerScore === computerScore) {
          renderArenaModeHUD();
          return { shouldEndMatch: true, matchWinner: 'draw', modeNote: 'Match tied — win to clear challenge!' };
        }
        renderArenaModeHUD();
        return {
          shouldEndMatch: false,
          matchWinner: null,
          modeNote: 'No Rock used · ' + playerScore + ' / 3 wins'
        };
      }

      if (ch.id === 'beatSigma') {
        if (playerScore >= 3 || (currentRound >= 5 && playerScore > computerScore)) {
          const wonSigma = opponentId === 'sigma';
          if (wonSigma) {
            runtime.challengeProgress = 1;
            markChallengeProgress(ch.id, 1, true);
          }
          renderArenaModeHUD();
          return {
            shouldEndMatch: true,
            matchWinner: 'player',
            modeNote: wonSigma ? 'SIGMA BOT defeated!' : 'Victory!'
          };
        }
        if (computerScore >= 3 || (currentRound >= 5 && computerScore > playerScore)) {
          renderArenaModeHUD();
          return { shouldEndMatch: true, matchWinner: 'computer', modeNote: 'SIGMA BOT prevailed. Try again!' };
        }
        if (currentRound >= 5 && playerScore === computerScore) {
          renderArenaModeHUD();
          return { shouldEndMatch: true, matchWinner: 'draw', modeNote: 'Deadlocked! Defeat SIGMA BOT to clear.' };
        }
        return { shouldEndMatch: false, matchWinner: null, modeNote: 'Target: Defeat SIGMA BOT' };
      }

      if (ch.id === 'speedRun') {
        runtime.challengeProgress = Math.min(ch.target, playerScore);
        markChallengeProgress(ch.id, runtime.challengeProgress, false);

        if (playerScore >= 3 || (currentRound >= 5 && playerScore > computerScore)) {
          if (runtime.timeRemaining > 0 && !runtime.timerExpired) {
            markChallengeProgress(ch.id, ch.target, true);
            renderArenaModeHUD();
            return { shouldEndMatch: true, matchWinner: 'player', modeNote: 'Cleared with ' + runtime.timeRemaining + 's left!' };
          }
          renderArenaModeHUD();
          return { shouldEndMatch: true, matchWinner: 'computer', modeNote: 'Out of time!' };
        }
        if (computerScore >= 3 || (currentRound >= 5 && computerScore > playerScore)) {
          renderArenaModeHUD();
          return { shouldEndMatch: true, matchWinner: 'computer', modeNote: 'Defeated before time ran out.' };
        }
        if (currentRound >= 5 && playerScore === computerScore) {
          renderArenaModeHUD();
          return { shouldEndMatch: true, matchWinner: 'draw', modeNote: 'Tie match — win fast to clear!' };
        }
        renderArenaModeHUD();
        return { shouldEndMatch: false, matchWinner: null, modeNote: runtime.timeRemaining + 's remaining' };
      }
    }

    // 4. CLASSIC BATTLE — let game.js apply standard Best-of-5 rules
    return null;
  }

  /**
   * Handle match timeout expiration cleanly for Time Attack & Speed Run.
   */
  function handleTimeExpired(currentPlayerScore) {
    stopTimer();
    runtime.timerExpired = true;

    if (activeMode === 'timeAttack') {
      if (currentPlayerScore > records.bestTimeAttackScore) {
        records.bestTimeAttackScore = currentPlayerScore;
        runtime.lastRecordBroken = true;
        saveRecords();
      }
      renderArenaModeHUD();
      return currentPlayerScore > 0 ? 'player' : 'draw';
    }

    if (activeMode === 'challenge') {
      runtime.failedConstraint = true;
      renderArenaModeHUD();
      return 'computer';
    }

    return null;
  }

  /**
   * Build mode-specific labels for the Round Indicator & Result/Outcome screens.
   */
  function getRoundDisplay(currentRound, maxRounds) {
    if (activeMode === 'survival') {
      return {
        label: 'STREAK',
        value: String(runtime.survivalStreak),
        badge: 'BEST ' + records.bestSurvivalStreak
      };
    }
    if (activeMode === 'timeAttack') {
      return {
        label: 'ROUNDS',
        value: String(currentRound),
        badge: runtime.timeRemaining + 'S'
      };
    }
    if (activeMode === 'challenge') {
      const ch = getActiveChallenge();
      return {
        label: 'GOAL',
        value: runtime.challengeProgress + ' / ' + (ch ? ch.target : 3),
        badge: ch ? (ch.timeLimit > 0 ? runtime.timeRemaining + 'S' : 'TRIAL') : 'TRIAL'
      };
    }
    return {
      label: 'ROUND',
      value: currentRound + ' / ' + maxRounds,
      badge: 'BO5'
    };
  }

  function getOutcomeContent(matchWinner, stats, opponentName) {
    if (activeMode === 'survival') {
      const isNewBest = runtime.lastRecordBroken;
      return {
        screen: isNewBest && runtime.survivalStreak > 0 ? 'victory' : 'defeat',
        isDraw: false,
        tag: isNewBest ? 'SURVIVAL COMPLETE · NEW PERSONAL BEST' : 'ENDLESS SURVIVAL · RUN ENDED',
        title: isNewBest && runtime.survivalStreak > 0 ? 'NEW BEST!' : 'RUN OVER',
        subtitle: 'Survived ' + runtime.survivalStreak + ' consecutive win(s) against ' + opponentName + '.',
        scoreLabel: 'SURVIVAL STREAK',
        scoreValue: String(runtime.survivalStreak),
        roundsLabel: 'PERSONAL BEST',
        roundsValue: String(records.bestSurvivalStreak),
        extraLabel: 'DRAWS SURVIVED',
        extraValue: String(runtime.survivalDraws),
        reactionLabel: isNewBest ? 'SURVIVAL RECORD' : 'RUN SUMMARY',
        reactionCaption: isNewBest
          ? 'New personal best saved locally!'
          : 'First loss ended the run. Best streak: ' + records.bestSurvivalStreak + '.'
      };
    }

    if (activeMode === 'timeAttack') {
      return {
        screen: stats.playerScore > 0 ? 'victory' : 'defeat',
        isDraw: false,
        tag: runtime.lastRecordBroken ? 'TIME ATTACK · NEW HIGH SCORE' : 'TIME ATTACK · TIME EXPIRED',
        title: runtime.lastRecordBroken ? 'HIGH SCORE!' : 'TIME UP!',
        subtitle: 'Scored ' + stats.playerScore + ' pts in 60 seconds (W: ' + runtime.timeAttackWins + ' · D: ' + runtime.timeAttackDraws + ' · L: ' + runtime.timeAttackLosses + ').',
        scoreLabel: 'FINAL SCORE',
        scoreValue: stats.playerScore + ' PTS',
        roundsLabel: 'BEST SCORE',
        roundsValue: records.bestTimeAttackScore + ' PTS',
        extraLabel: 'ROUNDS PLAYED',
        extraValue: String(stats.currentRound),
        reactionLabel: runtime.lastRecordBroken ? 'NEW RECORD SAVED' : 'TIME ATTACK STATS',
        reactionCaption: 'Win +2 pts · Draw +1 pt · Loss 0 pts'
      };
    }

    if (activeMode === 'challenge') {
      const ch = getActiveChallenge();
      const title = ch ? ch.title : 'Challenge';
      if (matchWinner === 'player') {
        return {
          screen: 'victory',
          isDraw: false,
          tag: 'CHALLENGE CLEARED · ' + (ch ? ch.badge : 'BADGE EARNED'),
          title: 'CLEARED!',
          subtitle: 'Completed "' + title + '"' + (ch && ch.timeLimit > 0 ? ' with ' + runtime.timeRemaining + 's left!' : '!'),
          scoreLabel: 'CHALLENGE',
          scoreValue: title.toUpperCase(),
          roundsLabel: 'BADGE',
          roundsValue: ch ? ch.badge : 'EARNED',
          extraLabel: 'PROGRESS',
          extraValue: (ch ? ch.target + ' / ' + ch.target : 'DONE'),
          reactionLabel: 'ACHIEVEMENT UNLOCKED',
          reactionCaption: 'Badge saved locally. New challenges may now be unlocked!'
        };
      }
      if (matchWinner === 'draw') {
        return {
          screen: 'victory',
          isDraw: true,
          tag: 'CHALLENGE TIED · TRY AGAIN',
          title: 'DRAW',
          subtitle: '"' + title + '" requires a victory to earn its badge.',
          scoreLabel: 'FINAL SCORE',
          scoreValue: stats.playerScore + ' : ' + stats.computerScore,
          roundsLabel: 'STATUS',
          roundsValue: 'RETRY',
          extraLabel: 'ROUNDS',
          extraValue: String(stats.currentRound),
          reactionLabel: 'CHALLENGE INCOMPLETE',
          reactionCaption: 'So close! Rematch to lock in the badge.'
        };
      }
      return {
        screen: 'defeat',
        isDraw: false,
        tag: 'CHALLENGE FAILED · ' + title.toUpperCase(),
        title: 'FAILED',
        subtitle: runtime.timerExpired
          ? 'Time expired before completing "' + title + '".'
          : 'Objective not met for "' + title + '". Give it another shot!',
        scoreLabel: 'PROGRESS',
        scoreValue: runtime.challengeProgress + ' / ' + (ch ? ch.target : 3),
        roundsLabel: 'ROUNDS',
        roundsValue: String(stats.currentRound),
        extraLabel: 'RIVAL',
        extraValue: opponentName,
        reactionLabel: 'CHALLENGE RETRY',
        reactionCaption: ch ? ch.objective : 'Try again to earn your badge.'
      };
    }

    return null; // Classic uses default game.js outcome copy
  }

  /**
   * Render compact mode badge, timer & personal best inside Arena header.
   */
  function renderArenaModeHUD() {
    const modeChip = document.getElementById('arena-mode-chip');
    const timerChip = document.getElementById('arena-timer-chip');
    const timerValue = document.getElementById('arena-timer-value');
    const bestChip = document.getElementById('arena-best-chip');
    const bestValue = document.getElementById('arena-best-value');
    const startBtn = document.getElementById('btn-start-match');

    const modeData = getActiveModeData();
    const ch = getActiveChallenge();

    if (modeChip) {
      modeChip.textContent = ch ? ch.title.toUpperCase() : modeData.title;
    }

    const duration = getModeCountdownDuration();
    if (timerChip && timerValue) {
      const showTimer = duration > 0;
      timerChip.hidden = !showTimer;
      if (showTimer) {
        const displaySec = runtime.timeRemaining > 0 || runtime.timerExpired ? runtime.timeRemaining : duration;
        timerValue.textContent = displaySec + 's';
        timerChip.classList.toggle('is-urgent', displaySec <= 10 && displaySec > 0);
      }
    }

    if (bestChip && bestValue) {
      if (activeMode === 'survival') {
        bestChip.hidden = false;
        bestValue.textContent = 'BEST ' + records.bestSurvivalStreak;
      } else if (activeMode === 'timeAttack') {
        bestChip.hidden = false;
        bestValue.textContent = 'BEST ' + records.bestTimeAttackScore + ' PTS';
      } else if (activeMode === 'challenge' && ch) {
        bestChip.hidden = false;
        bestValue.textContent = isChallengeCompleted(ch.id) ? 'CLEARED' : 'TARGET ' + ch.target;
      } else {
        bestChip.hidden = true;
      }
    }

    if (startBtn) {
      if (activeMode === 'survival') startBtn.textContent = 'START RUN';
      else if (activeMode === 'timeAttack') startBtn.textContent = 'START 60S';
      else if (activeMode === 'challenge') startBtn.textContent = 'START TRIAL';
      else startBtn.textContent = 'START MATCH';
    }
  }

  /**
   * Sync selected state & saved best records on the Game Mode Selection screen.
   */
  function renderModeSelectionUI() {
    document.querySelectorAll('.mode-card').forEach(function (card) {
      const isSelected = card.dataset.mode === activeMode;
      card.classList.toggle('is-selected', isSelected);
      card.setAttribute('aria-pressed', String(isSelected));
    });

    const survivalBestEl = document.getElementById('mode-best-survival');
    const timeAttackBestEl = document.getElementById('mode-best-timeattack');
    const challengeBestEl = document.getElementById('mode-best-challenge');

    if (survivalBestEl) {
      survivalBestEl.textContent = 'Best Streak: ' + records.bestSurvivalStreak;
    }
    if (timeAttackBestEl) {
      timeAttackBestEl.textContent = 'Best Score: ' + records.bestTimeAttackScore + ' pts';
    }
    if (challengeBestEl) {
      const completedCount = CHALLENGES.filter(function (ch) {
        return isChallengeCompleted(ch.id);
      }).length;
      challengeBestEl.textContent = completedCount + ' / ' + CHALLENGES.length + ' Cleared';
    }
  }

  /**
   * Render progressive Challenge Mode cards dynamically.
   */
  function renderChallengesUI(onStartChallenge) {
    const container = document.getElementById('challenges-list');
    if (!container) return;

    const completedCount = CHALLENGES.filter(function (ch) {
      return isChallengeCompleted(ch.id);
    }).length;
    const summaryEl = document.getElementById('challenges-summary');
    if (summaryEl) {
      summaryEl.textContent = completedCount + ' / ' + CHALLENGES.length + ' Challenges Cleared';
    }

    container.innerHTML = '';

    CHALLENGES.forEach(function (ch) {
      const unlocked = isChallengeUnlocked(ch.id);
      const completed = isChallengeCompleted(ch.id);
      const rec = records.challenges[ch.id] || { bestProgress: 0 };
      const progress = completed ? ch.target : rec.bestProgress;
      const pct = Math.round((progress / ch.target) * 100);
      const req = ch.requires ? getChallengeById(ch.requires) : null;

      const card = document.createElement('article');
      card.className = 'challenge-card glass-panel'
        + (completed ? ' is-completed' : '')
        + (!unlocked ? ' is-locked' : '');
      card.dataset.challengeId = ch.id;

      const statusText = completed ? 'COMPLETED' : unlocked ? 'UNLOCKED' : 'LOCKED';
      const reqText = !unlocked && req ? 'Clear "' + req.title + '" to unlock' : ch.objective;

      card.innerHTML = ''
        + '<div class="challenge-card__top">'
        + '  <div>'
        + '    <span class="challenge-card__status">' + statusText + '</span>'
        + '    <h3 class="challenge-card__title">' + ch.title + '</h3>'
        + '  </div>'
        + '  <span class="challenge-card__badge">' + ch.badge + '</span>'
        + '</div>'
        + '<p class="challenge-card__desc">' + ch.description + '</p>'
        + '<p class="challenge-card__objective">' + reqText + '</p>'
        + '<div class="challenge-progress">'
        + '  <div class="challenge-progress__meta">'
        + '    <span>Progress</span>'
        + '    <span>' + progress + ' / ' + ch.target + '</span>'
        + '  </div>'
        + '  <div class="challenge-progress__bar"><span class="challenge-progress__fill" style="width:' + pct + '%;"></span></div>'
        + '</div>'
        + '<div class="challenge-card__footer">'
        + '  <span class="challenge-card__tag">'
        + (ch.forcedOpponent ? 'Rival: ' + ch.forcedOpponent.toUpperCase() + ' BOT' : 'Any Rival')
        + (ch.timeLimit > 0 ? ' · ' + ch.timeLimit + 's Limit' : '')
        + '  </span>'
        + '  <button type="button" class="btn ' + (completed ? 'btn--secondary' : 'btn--primary') + ' challenge-card__btn" '
        + (!unlocked ? 'disabled' : '') + '>'
        + (completed ? 'REPLAY' : unlocked ? 'PLAY TRIAL' : 'LOCKED')
        + '  </button>'
        + '</div>';

      const playBtn = card.querySelector('.challenge-card__btn');
      if (playBtn && unlocked && typeof onStartChallenge === 'function') {
        playBtn.addEventListener('click', function () {
          onStartChallenge(ch);
        });
      }

      container.appendChild(card);
    });
  }

  function getRecords() {
    return JSON.parse(JSON.stringify(records));
  }

  function getRuntime() {
    return Object.assign({}, runtime);
  }

  function reloadRecordsForTest() {
    records = loadRecords();
  }

  window.ClashGameModes = {
    STORAGE_KEY: STORAGE_KEY,
    MODES: MODES,
    CHALLENGES: CHALLENGES,
    TIME_ATTACK_DURATION: TIME_ATTACK_DURATION,
    SPEED_RUN_DURATION: SPEED_RUN_DURATION,
    setMode: setMode,
    getActiveMode: getActiveMode,
    getActiveModeData: getActiveModeData,
    getActiveChallenge: getActiveChallenge,
    getChallengeById: getChallengeById,
    isChallengeUnlocked: isChallengeUnlocked,
    isChallengeCompleted: isChallengeCompleted,
    getRoundDelta: getRoundDelta,
    getRoundDisplay: getRoundDisplay,
    getOutcomeContent: getOutcomeContent,
    onMatchStart: onMatchStart,
    onPause: onPause,
    onReset: onReset,
    onRoundComplete: onRoundComplete,
    handleTimeExpired: handleTimeExpired,
    renderArenaModeHUD: renderArenaModeHUD,
    renderModeSelectionUI: renderModeSelectionUI,
    renderChallengesUI: renderChallengesUI,
    getRecords: getRecords,
    getRuntime: getRuntime,
    reloadRecordsForTest: reloadRecordsForTest
  };
})(window);
