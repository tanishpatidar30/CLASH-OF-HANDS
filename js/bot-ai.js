/* ==========================================================================
   CLASH OF HANDS — Adaptive AI & Character Personality Engine (bot-ai.js)
   Phase 4: Three fair difficulty models using in-memory completed-round history.
   - NOOB BOT (Easy):   ~85% random, ~15% goofy repeat behavior
   - TOXIC BOT (Medium): balanced random + frequency/recent-pattern countering
   - SIGMA BOT (Hard):  frequency + Markov sequence analysis with controlled randomness
   Never inspects the player's current/future choice before committing its move.
   ========================================================================== */

(function (window) {
  'use strict';

  const MOVES = ['rock', 'paper', 'scissors'];

  const COUNTER_MOVE = {
    rock: 'paper',
    paper: 'scissors',
    scissors: 'rock'
  };

  const MAX_RECENT_HISTORY = 10;

  /**
   * Personality & difficulty profiles for each rival.
   */
  const PERSONALITIES = {
    noob: {
      id: 'noob',
      name: 'NOOB BOT',
      difficulty: 'easy',
      difficultyLabel: 'EASY',
      style: 'Funny, unpredictable and inexperienced',
      description: 'Mostly random moves with occasional goofy repeats. Zero player prediction.',
      randomChance: 0.85,
      repeatChance: 0.15
    },
    toxic: {
      id: 'toxic',
      name: 'TOXIC BOT',
      difficulty: 'medium',
      difficultyLabel: 'MEDIUM',
      style: 'Aggressive, sarcastic and competitive',
      description: 'Tracks your favorite moves and recent habits, balancing random swings with counters.',
      randomChance: 0.5
    },
    sigma: {
      id: 'sigma',
      name: 'SIGMA BOT',
      difficulty: 'hard',
      difficultyLabel: 'HARD',
      style: 'Strategic, confident and analytical',
      description: 'Analyzes move frequencies and recent sequences with controlled randomness to stay fair.',
      randomChance: 0.3
    }
  };

  /**
   * In-memory match history & analytics state (reset every match).
   */
  const memory = {
    opponent: 'noob',
    history: [],        // completed round player moves
    botHistory: [],     // completed round bot moves
    outcomes: [],       // completed round outcomes ('player' | 'computer' | 'draw')
    counts: {
      rock: 0,
      paper: 0,
      scissors: 0
    },
    transitions: {
      rock: { rock: 0, paper: 0, scissors: 0 },
      paper: { rock: 0, paper: 0, scissors: 0 },
      scissors: { rock: 0, paper: 0, scissors: 0 }
    },
    lastBotMove: null,
    lastPredictedMove: null,
    lastConfidence: 0,
    lastDecisionMode: 'random'
  };

  function randomMove() {
    return MOVES[Math.floor(Math.random() * MOVES.length)];
  }

  function normalizeOpponent(opponentId) {
    return PERSONALITIES[opponentId] ? opponentId : 'noob';
  }

  /**
   * Return personality metadata for the given opponent ID (defaults to active).
   */
  function getBotPersonality(opponentId) {
    const key = normalizeOpponent(opponentId || memory.opponent);
    return Object.assign({}, PERSONALITIES[key]);
  }

  /**
   * Reset all in-memory player history, transitions, and prediction telemetry.
   */
  function resetBotMemory(opponentId) {
    if (opponentId) {
      memory.opponent = normalizeOpponent(opponentId);
    }
    memory.history = [];
    memory.botHistory = [];
    memory.outcomes = [];
    memory.counts = { rock: 0, paper: 0, scissors: 0 };
    memory.transitions = {
      rock: { rock: 0, paper: 0, scissors: 0 },
      paper: { rock: 0, paper: 0, scissors: 0 },
      scissors: { rock: 0, paper: 0, scissors: 0 }
    };
    memory.lastBotMove = null;
    memory.lastPredictedMove = null;
    memory.lastConfidence = 0;
    memory.lastDecisionMode = 'random';
  }

  /**
   * Record a completed round into in-memory AI history.
   * Ignores incomplete or invalid move inputs; draws are recorded cleanly.
   */
  function updatePlayerHistory(playerMove, botMove, roundOutcome) {
    if (!MOVES.includes(playerMove) || !MOVES.includes(botMove)) {
      return false;
    }

    const prevPlayerMove = memory.history.length > 0
      ? memory.history[memory.history.length - 1]
      : null;

    if (prevPlayerMove) {
      memory.transitions[prevPlayerMove][playerMove] += 1;
    }

    memory.history.push(playerMove);
    memory.botHistory.push(botMove);
    memory.outcomes.push(roundOutcome || 'draw');
    memory.counts[playerMove] += 1;
    memory.lastBotMove = botMove;
    return true;
  }

  /**
   * Analyze completed-round player history for frequencies, streaks, and transitions.
   */
  function analyzePlayerHistory() {
    const total = memory.history.length;
    const recent = memory.history.slice(-MAX_RECENT_HISTORY);

    // Find most frequent move (null if empty)
    let mostFrequentMove = null;
    let highestCount = 0;
    if (total > 0) {
      MOVES.forEach(function (move) {
        if (memory.counts[move] > highestCount) {
          highestCount = memory.counts[move];
          mostFrequentMove = move;
        }
      });
    }

    // Detect if last two completed moves match
    const repeatedMove = total >= 2 && memory.history[total - 1] === memory.history[total - 2]
      ? memory.history[total - 1]
      : null;

    // Order-1 Markov transition tendency after last completed player move
    const lastPlayerMove = total > 0 ? memory.history[total - 1] : null;
    let transitionLikelyMove = null;
    let transitionScore = 0;
    if (lastPlayerMove) {
      const nextCounts = memory.transitions[lastPlayerMove];
      let nextTotal = 0;
      MOVES.forEach(function (mv) { nextTotal += nextCounts[mv]; });
      if (nextTotal > 0) {
        let bestNext = null;
        let bestNextCount = 0;
        MOVES.forEach(function (mv) {
          if (nextCounts[mv] > bestNextCount) {
            bestNextCount = nextCounts[mv];
            bestNext = mv;
          }
        });
        transitionLikelyMove = bestNext;
        transitionScore = bestNextCount / nextTotal;
      }
    }

    return {
      totalMoves: total,
      counts: {
        rock: memory.counts.rock,
        paper: memory.counts.paper,
        scissors: memory.counts.scissors
      },
      recentHistory: recent,
      mostFrequentMove: mostFrequentMove,
      mostFrequentRatio: total > 0 ? highestCount / total : 0,
      repeatedMove: repeatedMove,
      lastPlayerMove: lastPlayerMove,
      transitionLikelyMove: transitionLikelyMove,
      transitionScore: transitionScore
    };
  }

  /**
   * Predict the player's next move based strictly on past completed rounds.
   * Returns { move, confidence (0..100), method }.
   */
  function predictPlayerMove(opponentId) {
    const botKey = normalizeOpponent(opponentId || memory.opponent);
    const analysis = analyzePlayerHistory();

    if (analysis.totalMoves === 0 || botKey === 'noob') {
      return { move: null, confidence: 0, method: 'none' };
    }

    if (botKey === 'toxic') {
      // Medium bot relies on recent repeats or overall favorite move
      if (analysis.repeatedMove) {
        return {
          move: analysis.repeatedMove,
          confidence: 62,
          method: 'recent-repeat'
        };
      }
      return {
        move: analysis.mostFrequentMove,
        confidence: Math.round(Math.min(75, analysis.mostFrequentRatio * 100)),
        method: 'frequency'
      };
    }

    // Sigma Bot (Hard): weighted score across frequency, recent sequence, and transitions
    const scores = { rock: 0, paper: 0, scissors: 0 };

    // 1. Overall frequency weight (35%)
    MOVES.forEach(function (mv) {
      scores[mv] += (analysis.counts[mv] / analysis.totalMoves) * 0.35;
    });

    // 2. Recent window weight (last 3 moves, 30%)
    const shortRecent = analysis.recentHistory.slice(-3);
    if (shortRecent.length > 0) {
      shortRecent.forEach(function (mv) {
        scores[mv] += (1 / shortRecent.length) * 0.3;
      });
    }

    // 3. Order-1 Markov transition weight (25%)
    if (analysis.transitionLikelyMove) {
      scores[analysis.transitionLikelyMove] += analysis.transitionScore * 0.25;
    }

    // 4. Mild bonus for repeated pair pattern (10%)
    if (analysis.repeatedMove) {
      scores[analysis.repeatedMove] += 0.1;
    }

    // Pick highest-weighted move
    let bestMove = MOVES[0];
    let bestScore = scores[bestMove];
    let scoreSum = 0;
    MOVES.forEach(function (mv) {
      scoreSum += scores[mv];
      if (scores[mv] > bestScore) {
        bestScore = scores[mv];
        bestMove = mv;
      }
    });

    // Cap confidence at 85% so prediction telemetry reflects fair uncertainty
    const confidence = scoreSum > 0
      ? Math.round(Math.min(85, (bestScore / scoreSum) * 100))
      : 33;

    const method = analysis.transitionLikelyMove ? 'sequence-frequency' : 'frequency';
    return { move: bestMove, confidence: confidence, method: method };
  }

  /**
   * Select the bot's next move based on active opponent personality and past history.
   * Never receives or inspects the player's current/pending selection.
   */
  function getBotMove(opponentId) {
    const botKey = normalizeOpponent(opponentId || memory.opponent);
    memory.opponent = botKey;
    const personality = PERSONALITIES[botKey];

    // No history yet — all bots open fairly with random move
    if (memory.history.length === 0) {
      const openingMove = randomMove();
      memory.lastPredictedMove = null;
      memory.lastConfidence = 0;
      memory.lastDecisionMode = 'random';
      memory.lastBotMove = openingMove;
      return openingMove;
    }

    // EASY — NOOB BOT: ~85% random, ~15% goofy repeated move
    if (botKey === 'noob') {
      memory.lastPredictedMove = null;
      memory.lastConfidence = 0;

      if (memory.lastBotMove && Math.random() >= personality.randomChance) {
        memory.lastDecisionMode = 'repeat';
        return memory.lastBotMove;
      }

      const mv = randomMove();
      memory.lastDecisionMode = 'random';
      memory.lastBotMove = mv;
      return mv;
    }

    const prediction = predictPlayerMove(botKey);
    memory.lastPredictedMove = prediction.move;
    memory.lastConfidence = prediction.confidence;

    // Controlled randomness ensures neither Toxic nor Sigma is unbeatable
    if (!prediction.move || Math.random() < personality.randomChance) {
      const mv = randomMove();
      memory.lastDecisionMode = 'random';
      memory.lastBotMove = mv;
      return mv;
    }

    const counter = COUNTER_MOVE[prediction.move];
    memory.lastDecisionMode = botKey === 'toxic' ? 'frequency-counter' : 'pattern-counter';
    memory.lastBotMove = counter;
    return counter;
  }

  /**
   * Expose concise behavior & prediction analytics for UI or debugging.
   */
  function getBotStats() {
    const analysis = analyzePlayerHistory();
    const personality = getBotPersonality(memory.opponent);
    return {
      opponent: personality.id,
      opponentName: personality.name,
      difficulty: personality.difficulty,
      totalRoundsRecorded: analysis.totalMoves,
      counts: analysis.counts,
      recentHistory: analysis.recentHistory,
      mostFrequentMove: analysis.mostFrequentMove,
      predictedNextMove: memory.lastPredictedMove,
      predictionConfidence: memory.lastConfidence,
      lastDecisionMode: memory.lastDecisionMode,
      lastBotMove: memory.lastBotMove
    };
  }

  window.ClashBotAI = {
    getBotMove: getBotMove,
    getBotPersonality: getBotPersonality,
    analyzePlayerHistory: analyzePlayerHistory,
    predictPlayerMove: predictPlayerMove,
    updatePlayerHistory: updatePlayerHistory,
    resetBotMemory: resetBotMemory,
    getBotStats: getBotStats
  };
})(window);
