/* ==========================================================================
   CLASH OF HANDS — Core Rock Paper Scissors Game Logic (game.js)
   Best-of-5 match engine, countdown, pause & UI sync + Phase 3/4 meme/SFX/AI hooks.
   ========================================================================== */

(function (window) {
  'use strict';

  const MOVES = ['rock', 'paper', 'scissors'];
  const MAX_ROUNDS = 5;
  const TARGET_WINS = 3;
  const COUNTDOWN_STEPS = [
    { label: '3', duration: 600, isFight: false },
    { label: '2', duration: 600, isFight: false },
    { label: '1', duration: 600, isFight: false },
    { label: 'FIGHT!', duration: 500, isFight: true }
  ];
  const ROUND_RESULT_DELAY_MS = 650;
  const MATCH_END_DELAY_MS = 1250;

  const MOVE_LABELS = {
    rock: 'ROCK',
    paper: 'PAPER',
    scissors: 'SCISSORS'
  };

  /**
   * Central mutable match state.
   */
  const state = {
    playerScore: 0,
    computerScore: 0,
    currentRound: 0,
    maxRounds: MAX_ROUNDS,
    targetWins: TARGET_WINS,
    playerMove: null,
    computerMove: null,
    roundWinner: null,     // 'player' | 'computer' | 'draw' | null
    matchWinner: null,     // 'player' | 'computer' | 'draw' | null
    matchStatus: 'idle',   // 'idle' | 'ready' | 'countdown' | 'resolving' | 'paused' | 'finished'
    selectedOpponent: 'noob',
    countdownText: '--',
    countdownHint: 'Press Start Match to begin',
    countdownIndex: 0,
    isFightStep: false,
    resultHeadline: 'READY TO CLASH',
    resultSub: 'Best of 5 · First to 3 wins',
    resultTone: '',        // '' | 'win' | 'loss' | 'draw'
    pausedFromStatus: null,
    pendingEndMatch: false,
    playerWinStreak: 0,
    playerLossStreak: 0,
    lastReaction: null,
    matchRecorded: false
  };

  let countdownTimerId = null;
  let transitionTimerId = null;

  /**
   * Cancel any active countdown or round-transition timers safely.
   */
  function clearTimers() {
    if (countdownTimerId !== null) {
      window.clearTimeout(countdownTimerId);
      countdownTimerId = null;
    }
    if (transitionTimerId !== null) {
      window.clearTimeout(transitionTimerId);
      transitionTimerId = null;
    }
  }

  /**
   * Sync selected opponent key from the UI module.
   */
  function getOpponentData() {
    const ui = window.ClashUI;
    if (ui && typeof ui.getSelectedCharacterData === 'function') {
      return ui.getSelectedCharacterData();
    }
    return { id: state.selectedOpponent || 'noob', name: 'NOOB BOT' };
  }

  /**
   * Check whether the Best of 5 match has reached a terminal state.
   * Rules:
   * - First to 3 wins becomes champion.
   * - Maximum 5 completed rounds (draws count as completed rounds).
   * - After 5 rounds, highest score wins; equal scores result in a draw.
   */
  function evaluateMatchWinner() {
    if (state.playerScore >= TARGET_WINS) {
      return 'player';
    }
    if (state.computerScore >= TARGET_WINS) {
      return 'computer';
    }
    if (state.currentRound >= MAX_ROUNDS) {
      if (state.playerScore > state.computerScore) {
        return 'player';
      }
      if (state.computerScore > state.playerScore) {
        return 'computer';
      }
      return 'draw';
    }
    return null;
  }

  /**
   * Generate the computer move via the adaptive Bot AI module (falls back to random).
   * Strictly uses completed prior rounds — never reads the player's pending choice.
   */
  function getComputerMove() {
    const botAI = window.ClashBotAI;
    if (botAI && typeof botAI.getBotMove === 'function') {
      const opponent = getOpponentData();
      return botAI.getBotMove(opponent.id);
    }
    const randomIndex = Math.floor(Math.random() * MOVES.length);
    return MOVES[randomIndex];
  }

  /**
   * Determine the winner of a single round.
   * Returns: 'player' | 'computer' | 'draw'
   */
  function determineWinner(playerMove, computerMove) {
    if (!MOVES.includes(playerMove) || !MOVES.includes(computerMove)) {
      throw new Error('Invalid move provided to determineWinner.');
    }

    if (playerMove === computerMove) {
      return 'draw';
    }

    if (
      (playerMove === 'rock' && computerMove === 'scissors') ||
      (playerMove === 'scissors' && computerMove === 'paper') ||
      (playerMove === 'paper' && computerMove === 'rock')
    ) {
      return 'player';
    }

    return 'computer';
  }

  /**
   * Update scores based on round outcome and active game mode scoring delta.
   * Classic Battle: win +1, loss +1 (computer), draw 0.
   */
  function updateScore(roundWinner) {
    const modes = window.ClashGameModes;
    if (modes && typeof modes.getRoundDelta === 'function') {
      const delta = modes.getRoundDelta(roundWinner);
      state.playerScore += delta.playerPoints;
      state.computerScore += delta.computerPoints;
      return;
    }
    if (roundWinner === 'player') {
      state.playerScore += 1;
    } else if (roundWinner === 'computer') {
      state.computerScore += 1;
    }
  }

  /**
   * Format short matchup explanation for round result banner.
   */
  function getRoundExplanation(playerMove, computerMove, winner) {
    if (winner === 'draw') {
      return 'Both chose ' + MOVE_LABELS[playerMove] + ' · No points awarded';
    }
    const winMove = winner === 'player' ? playerMove : computerMove;
    const loseMove = winner === 'player' ? computerMove : playerMove;
    const verbMap = {
      rock: 'crushes',
      paper: 'covers',
      scissors: 'slices'
    };
    return MOVE_LABELS[winMove] + ' ' + verbMap[winMove] + ' ' + MOVE_LABELS[loseMove];
  }

  /**
   * Trigger a lightweight CSS pop animation on the countdown readout.
   */
  function animateCountdownTick() {
    const displayEl = document.getElementById('countdown-display');
    if (!displayEl) return;
    displayEl.classList.remove('is-tick');
    // Force reflow so repeating ticks replay smoothly
    void displayEl.offsetWidth;
    displayEl.classList.add('is-tick');
  }

  /**
   * Render all dynamic Arena HUD elements from current state.
   */
  function updateGameUI() {
    const opponent = getOpponentData();
    state.selectedOpponent = opponent.id;

    // Scores
    const playerScoreEl = document.getElementById('player-score');
    const computerScoreEl = document.getElementById('computer-score');
    if (playerScoreEl) playerScoreEl.textContent = String(state.playerScore);
    if (computerScoreEl) computerScoreEl.textContent = String(state.computerScore);

    // Round indicator (delegates to active game mode when loaded)
    const roundLabelEl = document.getElementById('arena-round-label');
    const roundValueEl = document.getElementById('arena-round-value');
    const matchBadgeEl = document.getElementById('arena-match-badge');
    const modes = window.ClashGameModes;
    const roundInfo = modes && typeof modes.getRoundDisplay === 'function'
      ? modes.getRoundDisplay(state.currentRound, state.maxRounds)
      : { label: 'ROUND', value: state.currentRound + ' / ' + state.maxRounds, badge: 'BO5' };

    if (roundLabelEl) {
      roundLabelEl.textContent = roundInfo.label;
    }
    if (roundValueEl) {
      roundValueEl.textContent = roundInfo.value;
    }
    if (matchBadgeEl) {
      if (state.matchStatus === 'paused') {
        matchBadgeEl.textContent = 'PAUSED';
      } else if (state.matchStatus === 'finished') {
        matchBadgeEl.textContent = 'FINAL';
      } else if (state.matchStatus === 'countdown' || state.matchStatus === 'resolving') {
        matchBadgeEl.textContent = 'LIVE';
      } else {
        matchBadgeEl.textContent = roundInfo.badge;
      }
    }

    // Player & Computer status chips
    const playerStatusEl = document.getElementById('player-status');
    const botStatusEl = document.getElementById('arena-bot-tag');
    if (playerStatusEl) {
      const statusMap = {
        idle: 'STANDBY',
        ready: 'READY · PICK MOVE',
        countdown: 'LOCKED IN',
        resolving: state.roundWinner === 'player' ? 'ROUND WIN' : state.roundWinner === 'computer' ? 'ROUND LOST' : 'DRAW',
        paused: 'PAUSED',
        finished: state.matchWinner === 'player' ? 'CHAMPION' : state.matchWinner === 'draw' ? 'TIED MATCH' : 'DEFEATED'
      };
      playerStatusEl.textContent = statusMap[state.matchStatus] || 'STANDBY';
    }
    if (botStatusEl && opponent.tag) {
      botStatusEl.textContent = opponent.tag;
    }

    // Move slots
    const playerHandStateEl = document.getElementById('player-hand-state');
    const botHandStateEl = document.getElementById('bot-hand-state');
    if (playerHandStateEl) {
      playerHandStateEl.textContent = state.playerMove ? MOVE_LABELS[state.playerMove] : 'WAITING';
    }
    if (botHandStateEl) {
      if (state.matchStatus === 'countdown') {
        botHandStateEl.textContent = 'LOCKED...';
      } else if (state.computerMove) {
        botHandStateEl.textContent = MOVE_LABELS[state.computerMove];
      } else {
        botHandStateEl.textContent = 'WAITING';
      }
    }

    // Countdown readout
    const countdownDisplayEl = document.getElementById('countdown-display');
    const countdownHintEl = document.getElementById('countdown-hint');
    if (countdownDisplayEl) {
      countdownDisplayEl.textContent = state.countdownText;
      countdownDisplayEl.classList.toggle('is-fight', Boolean(state.isFightStep));
    }
    if (countdownHintEl) {
      countdownHintEl.textContent = state.countdownHint;
    }

    // Result banner
    const resultBannerEl = document.getElementById('result-banner');
    const resultHeadlineEl = document.getElementById('arena-result-headline');
    const resultSubEl = document.getElementById('arena-result-sub');
    if (resultHeadlineEl) resultHeadlineEl.textContent = state.resultHeadline;
    if (resultSubEl) resultSubEl.textContent = state.resultSub;
    if (resultBannerEl) {
      resultBannerEl.classList.remove('is-win', 'is-loss', 'is-draw');
      if (state.resultTone) {
        resultBannerEl.classList.add('is-' + state.resultTone);
      }
    }

    // Move buttons state (enabled only when match is actively awaiting a move)
    const canPickMove = state.matchStatus === 'ready';
    const moveNoteEl = document.getElementById('move-preview-note');
    document.querySelectorAll('.move-btn').forEach((btn) => {
      const move = btn.dataset.move;
      const isSelected = Boolean(state.playerMove) && move === state.playerMove;
      btn.disabled = !canPickMove;
      btn.classList.toggle('is-highlighted', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    if (moveNoteEl) {
      const modeId = modes && typeof modes.getActiveMode === 'function' ? modes.getActiveMode() : 'classic';
      if (state.matchStatus === 'idle') {
        moveNoteEl.textContent = 'Press Start Match to unlock move selection';
      } else if (state.matchStatus === 'ready') {
        if (modeId === 'classic') {
          moveNoteEl.textContent = 'Round ' + (state.currentRound + 1) + ' of ' + state.maxRounds + ' · Choose Rock, Paper, or Scissors';
        } else {
          moveNoteEl.textContent = 'Round ' + (state.currentRound + 1) + ' · Choose Rock, Paper, or Scissors';
        }
      } else if (state.matchStatus === 'countdown') {
        moveNoteEl.textContent = 'Round locked in · Revealing moves...';
      } else if (state.matchStatus === 'paused') {
        moveNoteEl.textContent = 'Match paused · Resume to continue';
      } else if (state.matchStatus === 'resolving') {
        moveNoteEl.textContent = 'Round ' + state.currentRound + ' complete';
      } else if (state.matchStatus === 'finished') {
        moveNoteEl.textContent = 'Match finished · Restart to play again';
      }
    }

    // Arena control buttons
    const startBtn = document.getElementById('btn-start-match');
    const restartBtn = document.getElementById('btn-restart-match');
    if (startBtn) {
      const showStart = state.matchStatus === 'idle';
      startBtn.disabled = !showStart;
      startBtn.hidden = !showStart;
    }
    if (restartBtn) {
      restartBtn.disabled = state.matchStatus === 'idle';
    }
  }

  /**
   * Populate and show the Victory, Defeat, or Draw outcome screen.
   */
  function showOutcomeScreen() {
    const ui = window.ClashUI;
    const modes = window.ClashGameModes;
    const opponent = getOpponentData();
    const scoreText = state.playerScore + ' : ' + state.computerScore;
    const roundsText = state.currentRound + ' / ' + state.maxRounds;

    // Reset default outcome labels before applying any mode-specific text
    const vScoreLbl = document.getElementById('victory-score-label');
    const vRoundsLbl = document.getElementById('victory-rounds-label');
    const vExtraLbl = document.getElementById('victory-extra-label');
    const dScoreLbl = document.getElementById('defeat-score-label');
    const dRoundsLbl = document.getElementById('defeat-rounds-label');
    const dExtraLbl = document.getElementById('defeat-extra-label');
    if (vScoreLbl) vScoreLbl.textContent = 'FINAL SCORE';
    if (vRoundsLbl) vRoundsLbl.textContent = 'ROUNDS PLAYED';
    if (vExtraLbl) vExtraLbl.textContent = 'RESULT';
    if (dScoreLbl) dScoreLbl.textContent = 'FINAL SCORE';
    if (dRoundsLbl) dRoundsLbl.textContent = 'ROUNDS PLAYED';
    if (dExtraLbl) dExtraLbl.textContent = 'WINNER';

    // Mode-specific outcome content for Survival, Time Attack, and Challenge Mode
    const customOutcome = modes && typeof modes.getOutcomeContent === 'function'
      ? modes.getOutcomeContent(state.matchWinner, state, opponent.name)
      : null;

    if (customOutcome) {
      if (customOutcome.screen === 'victory') {
        const victoryScreen = document.getElementById('screen-victory');
        if (victoryScreen) victoryScreen.classList.toggle('is-draw', Boolean(customOutcome.isDraw));

        const tagEl = document.getElementById('victory-tag');
        const titleEl = document.getElementById('victory-title');
        const subEl = document.getElementById('victory-subtitle');
        const scoreEl = document.getElementById('victory-score');
        const roundsEl = document.getElementById('victory-rounds');
        const resultLabelEl = document.getElementById('victory-result-label');
        const memeSlotEl = document.getElementById('victory-meme-slot');

        if (vScoreLbl) vScoreLbl.textContent = customOutcome.scoreLabel;
        if (vRoundsLbl) vRoundsLbl.textContent = customOutcome.roundsLabel;
        if (vExtraLbl) vExtraLbl.textContent = customOutcome.extraLabel;

        if (tagEl) tagEl.textContent = customOutcome.tag;
        if (titleEl) titleEl.textContent = customOutcome.title;
        if (subEl) subEl.textContent = customOutcome.subtitle;
        if (scoreEl) scoreEl.textContent = customOutcome.scoreValue;
        if (roundsEl) roundsEl.textContent = customOutcome.roundsValue;
        if (resultLabelEl) resultLabelEl.textContent = customOutcome.extraValue;
        if (memeSlotEl) {
          const lbl = memeSlotEl.querySelector('.meme-slot__label');
          const cap = memeSlotEl.querySelector('.meme-slot__caption');
          if (lbl) lbl.textContent = customOutcome.reactionLabel;
          if (cap) cap.textContent = customOutcome.reactionCaption;
        }
        if (ui) ui.showScreen('victory');
      } else {
        const tagEl = document.getElementById('defeat-tag');
        const titleEl = document.getElementById('defeat-title');
        const subEl = document.getElementById('defeat-subtitle');
        const scoreEl = document.getElementById('defeat-score');
        const roundsEl = document.getElementById('defeat-rounds');
        const winnerEl = document.getElementById('defeat-winner-label');
        const memeSlotEl = document.getElementById('defeat-meme-slot');

        if (dScoreLbl) dScoreLbl.textContent = customOutcome.scoreLabel;
        if (dRoundsLbl) dRoundsLbl.textContent = customOutcome.roundsLabel;
        if (dExtraLbl) dExtraLbl.textContent = customOutcome.extraLabel;

        if (tagEl) tagEl.textContent = customOutcome.tag;
        if (titleEl) titleEl.textContent = customOutcome.title;
        if (subEl) subEl.textContent = customOutcome.subtitle;
        if (scoreEl) scoreEl.textContent = customOutcome.scoreValue;
        if (roundsEl) roundsEl.textContent = customOutcome.roundsValue;
        if (winnerEl) winnerEl.textContent = customOutcome.extraValue;
        if (memeSlotEl) {
          const lbl = memeSlotEl.querySelector('.meme-slot__label');
          const cap = memeSlotEl.querySelector('.meme-slot__caption');
          if (lbl) lbl.textContent = customOutcome.reactionLabel;
          if (cap) cap.textContent = customOutcome.reactionCaption;
        }
        if (ui) ui.showScreen('defeat');
      }
      return;
    }

    if (state.matchWinner === 'player') {
      const victoryScreen = document.getElementById('screen-victory');
      if (victoryScreen) victoryScreen.classList.remove('is-draw');

      const tagEl = document.getElementById('victory-tag');
      const titleEl = document.getElementById('victory-title');
      const subEl = document.getElementById('victory-subtitle');
      const scoreEl = document.getElementById('victory-score');
      const roundsEl = document.getElementById('victory-rounds');
      const resultLabelEl = document.getElementById('victory-result-label');
      const memeSlotEl = document.getElementById('victory-meme-slot');

      if (tagEl) tagEl.textContent = 'MATCH COMPLETE · PLAYER VICTORY';
      if (titleEl) titleEl.textContent = 'VICTORY';
      if (subEl) subEl.textContent = 'You outsmarted ' + opponent.name + ' and claimed the Best of 5 crown.';
      if (scoreEl) scoreEl.textContent = scoreText;
      if (roundsEl) roundsEl.textContent = roundsText;
      if (resultLabelEl) resultLabelEl.textContent = 'CHAMPION';
      if (memeSlotEl) {
        const lbl = memeSlotEl.querySelector('.meme-slot__label');
        const cap = memeSlotEl.querySelector('.meme-slot__caption');
        if (lbl) lbl.textContent = 'VICTORY REACTION PLACEHOLDER';
        if (cap) cap.textContent = 'Custom celebration meme & rival defeat quote unlock in a later phase.';
      }

      if (ui) ui.showScreen('victory');
    } else if (state.matchWinner === 'computer') {
      const tagEl = document.getElementById('defeat-tag');
      const titleEl = document.getElementById('defeat-title');
      const subEl = document.getElementById('defeat-subtitle');
      const scoreEl = document.getElementById('defeat-score');
      const roundsEl = document.getElementById('defeat-rounds');
      const winnerEl = document.getElementById('defeat-winner-label');

      if (tagEl) tagEl.textContent = 'MATCH COMPLETE · COMPUTER VICTORY';
      if (titleEl) titleEl.textContent = 'DEFEAT';
      if (subEl) subEl.textContent = opponent.name + ' claimed this Best of 5 match. Regroup and rematch.';
      if (scoreEl) scoreEl.textContent = scoreText;
      if (roundsEl) roundsEl.textContent = roundsText;
      if (winnerEl) winnerEl.textContent = opponent.name;

      if (ui) ui.showScreen('defeat');
    } else {
      // Match Draw — reuses the existing victory card geometry with draw styling
      const victoryScreen = document.getElementById('screen-victory');
      if (victoryScreen) victoryScreen.classList.add('is-draw');

      const tagEl = document.getElementById('victory-tag');
      const titleEl = document.getElementById('victory-title');
      const subEl = document.getElementById('victory-subtitle');
      const scoreEl = document.getElementById('victory-score');
      const roundsEl = document.getElementById('victory-rounds');
      const resultLabelEl = document.getElementById('victory-result-label');
      const memeSlotEl = document.getElementById('victory-meme-slot');

      if (tagEl) tagEl.textContent = 'MATCH COMPLETE · MATCH DRAW';
      if (titleEl) titleEl.textContent = 'DRAW';
      if (subEl) subEl.textContent = 'Deadlocked with ' + opponent.name + ' after ' + state.maxRounds + ' rounds. Equal scores!';
      if (scoreEl) scoreEl.textContent = scoreText;
      if (roundsEl) roundsEl.textContent = roundsText;
      if (resultLabelEl) resultLabelEl.textContent = 'TIED';
      if (memeSlotEl) {
        const lbl = memeSlotEl.querySelector('.meme-slot__label');
        const cap = memeSlotEl.querySelector('.meme-slot__caption');
        if (lbl) lbl.textContent = 'DRAW REACTION PLACEHOLDER';
        if (cap) cap.textContent = 'Tie-breaker reaction meme unlocks in a later phase.';
      }

      if (ui) ui.showScreen('victory');
    }
  }

  /**
   * Finalize the current match and lock out further moves.
   */
  function endGame(winner) {
    clearTimers();
    const resolvedWinner = winner || evaluateMatchWinner();
    if (!resolvedWinner) return;

    state.matchWinner = resolvedWinner;
    state.matchStatus = 'finished';
    state.pendingEndMatch = false;
    state.countdownText = '--';
    state.isFightStep = false;

    const opponent = getOpponentData();
    if (resolvedWinner === 'player') {
      state.countdownHint = 'You won the match!';
      state.resultHeadline = 'PLAYER VICTORY!';
      state.resultSub = 'Final Score ' + state.playerScore + ' - ' + state.computerScore + ' vs ' + opponent.name;
      state.resultTone = 'win';
    } else if (resolvedWinner === 'computer') {
      state.countdownHint = opponent.name + ' won the match!';
      state.resultHeadline = opponent.name + ' WINS!';
      state.resultSub = 'Final Score ' + state.playerScore + ' - ' + state.computerScore;
      state.resultTone = 'loss';
    } else {
      state.countdownHint = 'Match ended in a draw!';
      state.resultHeadline = 'MATCH DRAW!';
      state.resultSub = 'Tied ' + state.playerScore + ' - ' + state.computerScore + ' after ' + state.maxRounds + ' rounds';
      state.resultTone = 'draw';
    }

    updateGameUI();

    // Record completed match once in Career Stats & Achievements (Phase 6)
    const statsEngine = window.ClashStats;
    const modes = window.ClashGameModes;
    if (statsEngine && typeof statsEngine.recordMatch === 'function' && !state.matchRecorded) {
      state.matchRecorded = true;
      const modeId = modes && typeof modes.getActiveMode === 'function' ? modes.getActiveMode() : 'classic';
      const survivalStreak = modes && typeof modes.getRuntime === 'function'
        ? modes.getRuntime().survivalStreak
        : 0;
      statsEngine.recordMatch({
        outcome: resolvedWinner,
        opponentId: opponent.id,
        opponentName: opponent.name,
        mode: modeId,
        playerScore: state.playerScore,
        computerScore: state.computerScore,
        roundsPlayed: state.currentRound,
        survivalStreak: survivalStreak
      });
    }

    // Trigger final match meme reaction & celebratory/defeat sound
    const memes = window.ClashMemes;
    const sound = window.ClashSound;
    let finalReaction = null;
    if (memes) {
      finalReaction = memes.triggerReaction(opponent.id, {
        phase: 'match',
        outcome: resolvedWinner,
        playerWinStreak: state.playerWinStreak,
        playerLossStreak: state.playerLossStreak
      });
      state.lastReaction = finalReaction;
      memes.renderArenaReaction(finalReaction);
    }

    showOutcomeScreen();

    if (memes && finalReaction) {
      const targetSlotId = resolvedWinner === 'computer' ? 'defeat-meme-slot' : 'victory-meme-slot';
      memes.renderOutcomeReaction(targetSlotId, finalReaction);
    }
    if (sound && finalReaction) {
      sound.play(finalReaction.sound);
    }
  }

  /**
   * Resolve the current round once countdown reaches FIGHT! completion.
   */
  function resolveRound() {
    const opponent = getOpponentData();
    // Pick bot move BEFORE recording the player's current round choice (no peeking)
    state.computerMove = getComputerMove();
    state.roundWinner = determineWinner(state.playerMove, state.computerMove);
    updateScore(state.roundWinner);
    state.currentRound += 1;

    // Update AI memory only after a round has completed (draws included)
    if (window.ClashBotAI && typeof window.ClashBotAI.updatePlayerHistory === 'function') {
      window.ClashBotAI.updatePlayerHistory(state.playerMove, state.computerMove, state.roundWinner);
    }

    // Update consecutive round streaks for meme reaction triggers
    if (state.roundWinner === 'player') {
      state.playerWinStreak += 1;
      state.playerLossStreak = 0;
    } else if (state.roundWinner === 'computer') {
      state.playerLossStreak += 1;
      state.playerWinStreak = 0;
    } else {
      state.playerWinStreak = 0;
      state.playerLossStreak = 0;
    }

    state.matchStatus = 'resolving';
    state.countdownText = '--';
    state.isFightStep = false;

    const explanation = getRoundExplanation(state.playerMove, state.computerMove, state.roundWinner);
    if (state.roundWinner === 'player') {
      state.resultHeadline = 'YOU WIN ROUND ' + state.currentRound + '!';
      state.resultTone = 'win';
    } else if (state.roundWinner === 'computer') {
      state.resultHeadline = opponent.name + ' WINS ROUND ' + state.currentRound + '!';
      state.resultTone = 'loss';
    } else {
      state.resultHeadline = 'ROUND ' + state.currentRound + ' DRAW!';
      state.resultTone = 'draw';
    }
    state.resultSub = explanation;

    const modes = window.ClashGameModes;
    let modeResult = null;
    if (modes && typeof modes.onRoundComplete === 'function') {
      modeResult = modes.onRoundComplete({
        playerMove: state.playerMove,
        computerMove: state.computerMove,
        roundWinner: state.roundWinner,
        playerScore: state.playerScore,
        computerScore: state.computerScore,
        currentRound: state.currentRound,
        opponentId: opponent.id
      });
    }

    const winner = modeResult
      ? (modeResult.shouldEndMatch ? modeResult.matchWinner : null)
      : evaluateMatchWinner();

    if (modeResult && modeResult.modeNote) {
      state.resultSub = explanation + ' · ' + modeResult.modeNote;
    }

    // Trigger round meme reaction & SFX (final match reaction fires inside endGame)
    const memes = window.ClashMemes;
    const sound = window.ClashSound;
    if (memes) {
      const roundReaction = memes.triggerReaction(opponent.id, {
        phase: 'round',
        outcome: state.roundWinner,
        playerWinStreak: state.playerWinStreak,
        playerLossStreak: state.playerLossStreak
      });
      state.lastReaction = roundReaction;
      memes.renderArenaReaction(roundReaction);
      if (sound && !winner) {
        sound.play(roundReaction.sound);
      } else if (sound && winner) {
        sound.play('vineBoom');
      }
    }
    if (winner) {
      state.matchWinner = winner;
      state.pendingEndMatch = true;
      state.countdownHint = 'Match complete — showing result...';
      updateGameUI();

      transitionTimerId = window.setTimeout(function () {
        transitionTimerId = null;
        endGame(winner);
      }, MATCH_END_DELAY_MS);
    } else {
      state.pendingEndMatch = false;
      state.countdownHint = 'Next round ready shortly...';
      updateGameUI();

      transitionTimerId = window.setTimeout(function () {
        transitionTimerId = null;
        if (state.matchStatus !== 'resolving') return;
        state.matchStatus = 'ready';
        state.countdownHint = 'Pick your move for Round ' + (state.currentRound + 1);
        updateGameUI();
      }, ROUND_RESULT_DELAY_MS);
    }
  }

  /**
   * Step through the 3 -> 2 -> 1 -> FIGHT! countdown sequence.
   */
  function runCountdownStep() {
    if (state.matchStatus !== 'countdown') return;

    if (state.countdownIndex >= COUNTDOWN_STEPS.length) {
      resolveRound();
      return;
    }

    const step = COUNTDOWN_STEPS[state.countdownIndex];
    state.countdownText = step.label;
    state.isFightStep = step.isFight;
    state.countdownHint = step.isFight ? 'Revealing hands!' : 'Get ready...';
    updateGameUI();
    animateCountdownTick();

    if (window.ClashSound) {
      window.ClashSound.play('buttonClick');
    }

    state.countdownIndex += 1;
    countdownTimerId = window.setTimeout(function () {
      countdownTimerId = null;
      runCountdownStep();
    }, step.duration);
  }

  /**
   * Reset all match state values back to clean initial defaults (idle).
   */
  function resetGame() {
    clearTimers();
    const opponent = getOpponentData();

    state.playerScore = 0;
    state.computerScore = 0;
    state.currentRound = 0;
    state.playerMove = null;
    state.computerMove = null;
    state.roundWinner = null;
    state.matchWinner = null;
    state.matchStatus = 'idle';
    state.selectedOpponent = opponent.id;
    state.countdownText = '--';
    state.countdownHint = 'Press Start Match to begin';
    state.countdownIndex = 0;
    state.isFightStep = false;
    state.resultHeadline = 'READY TO CLASH';
    state.resultSub = 'Best of 5 · First to 3 wins';
    state.resultTone = '';
    state.pausedFromStatus = null;
    state.pendingEndMatch = false;
    state.playerWinStreak = 0;
    state.playerLossStreak = 0;
    state.lastReaction = null;
    state.matchRecorded = false;

    if (window.ClashMemes) {
      window.ClashMemes.resetArenaReaction();
    }
    if (window.ClashBotAI && typeof window.ClashBotAI.resetBotMemory === 'function') {
      window.ClashBotAI.resetBotMemory(opponent.id);
    }
    if (window.ClashGameModes && typeof window.ClashGameModes.onReset === 'function') {
      window.ClashGameModes.onReset();
    }
    if (window.ClashSound && typeof window.ClashSound.setMusicPaused === 'function') {
      window.ClashSound.setMusicPaused(false);
    }

    const victoryScreen = document.getElementById('screen-victory');
    if (victoryScreen) victoryScreen.classList.remove('is-draw');

    updateGameUI();
  }

  /**
   * Start a fresh match in the active mode and unlock player move buttons.
   */
  function startGame() {
    resetGame();
    state.matchStatus = 'ready';
    const modes = window.ClashGameModes;
    const modeId = modes && typeof modes.getActiveMode === 'function' ? modes.getActiveMode() : 'classic';

    if (modes && typeof modes.onMatchStart === 'function') {
      modes.onMatchStart(function () {
        if (state.matchStatus === 'finished' || state.matchStatus === 'idle') return;
        const winner = modes.handleTimeExpired(state.playerScore);
        endGame(winner || 'draw');
      });
    }

    if (modeId === 'survival') {
      state.countdownHint = 'Survive as long as possible!';
      state.resultHeadline = 'SURVIVAL STARTED';
      state.resultSub = 'Win = +1 streak · Draw continues · First loss ends run';
    } else if (modeId === 'timeAttack') {
      state.countdownHint = 'Beat the 60-second clock!';
      state.resultHeadline = 'TIME ATTACK LIVE';
      state.resultSub = 'Win +2 pts · Draw +1 pt · Loss 0 pts';
    } else if (modeId === 'challenge') {
      const ch = modes.getActiveChallenge();
      state.countdownHint = ch ? ch.objective : 'Complete the challenge!';
      state.resultHeadline = ch ? ch.title.toUpperCase() : 'CHALLENGE LIVE';
      state.resultSub = ch ? ch.objective : 'Meet the objective to earn your badge';
    } else {
      state.countdownHint = 'Pick your move for Round 1';
      state.resultHeadline = 'MATCH STARTED';
      state.resultSub = 'First to 3 wins · Max 5 rounds';
    }
    state.resultTone = '';
    updateGameUI();
  }

  /**
   * Play a single round triggered by player selecting Rock, Paper, or Scissors.
   * Blocks duplicate selections while counting down, resolving, paused, idle, or finished.
   */
  function playRound(playerMove) {
    if (!MOVES.includes(playerMove)) return false;
    if (state.matchStatus !== 'ready') return false;
    if (state.matchWinner !== null) return false;

    const modes = window.ClashGameModes;
    const modeId = modes && typeof modes.getActiveMode === 'function' ? modes.getActiveMode() : 'classic';
    if (modeId === 'classic' && state.currentRound >= MAX_ROUNDS) return false;

    clearTimers();
    state.playerMove = playerMove;
    state.computerMove = null;
    state.roundWinner = null;
    state.matchStatus = 'countdown';
    state.countdownIndex = 0;
    state.resultHeadline = 'ROUND ' + (state.currentRound + 1) + ' LOCKED';
    state.resultSub = 'You chose ' + MOVE_LABELS[playerMove];
    state.resultTone = '';

    runCountdownStep();
    return true;
  }

  /**
   * Restart the current match cleanly in the Arena.
   */
  function restartGame() {
    const ui = window.ClashUI;
    clearTimers();
    if (ui && ui.currentScreen !== 'arena') {
      ui.showScreen('arena');
    } else if (ui) {
      ui.closeAllModals(false);
    }
    startGame();
  }

  /**
   * Pause or resume active gameplay and timers.
   * Pass forceState (true = pause, false = resume), or omit to toggle.
   */
  function togglePause(forceState) {
    const shouldPause = typeof forceState === 'boolean'
      ? forceState
      : state.matchStatus !== 'paused';

    if (shouldPause) {
      if (state.matchStatus === 'paused' || state.matchStatus === 'idle' || state.matchStatus === 'finished') {
        return false;
      }
      clearTimers();
      state.pausedFromStatus = state.matchStatus;
      state.matchStatus = 'paused';
      state.countdownHint = 'Paused — resume to continue';
      if (window.ClashGameModes && typeof window.ClashGameModes.onPause === 'function') {
        window.ClashGameModes.onPause(true);
      }
      if (window.ClashSound && typeof window.ClashSound.setMusicPaused === 'function') {
        window.ClashSound.setMusicPaused(true);
      }
      updateGameUI();
      return true;
    }

    // Resuming
    if (state.matchStatus !== 'paused') {
      return false;
    }

    const restoreStatus = state.pausedFromStatus || 'ready';
    state.pausedFromStatus = null;
    state.matchStatus = restoreStatus;
    if (window.ClashGameModes && typeof window.ClashGameModes.onPause === 'function') {
      window.ClashGameModes.onPause(false);
    }
    if (window.ClashSound && typeof window.ClashSound.setMusicPaused === 'function') {
      window.ClashSound.setMusicPaused(false);
    }

    if (restoreStatus === 'countdown') {
      // Resume countdown cleanly from the interrupted step (decrement index to redisplay current step)
      if (state.countdownIndex > 0) {
        state.countdownIndex -= 1;
      }
      runCountdownStep();
    } else if (restoreStatus === 'resolving') {
      if (state.pendingEndMatch && state.matchWinner) {
        state.countdownHint = 'Match complete — showing result...';
        updateGameUI();
        transitionTimerId = window.setTimeout(function () {
          transitionTimerId = null;
          endGame(state.matchWinner);
        }, 650);
      } else {
        state.matchStatus = 'ready';
        state.countdownHint = 'Pick your move for Round ' + (state.currentRound + 1);
        updateGameUI();
      }
    } else {
      state.countdownHint = 'Pick your move for Round ' + (state.currentRound + 1);
      updateGameUI();
    }

    return true;
  }

  /**
   * Return a shallow snapshot of current state for safe inspection.
   */
  function getState() {
    return Object.assign({}, state);
  }

  window.ClashGame = {
    MOVES: MOVES,
    MAX_ROUNDS: MAX_ROUNDS,
    TARGET_WINS: TARGET_WINS,
    startGame: startGame,
    playRound: playRound,
    getComputerMove: getComputerMove,
    determineWinner: determineWinner,
    updateScore: updateScore,
    updateGameUI: updateGameUI,
    endGame: endGame,
    restartGame: restartGame,
    resetGame: resetGame,
    togglePause: togglePause,
    getState: getState
  };
})(window);
