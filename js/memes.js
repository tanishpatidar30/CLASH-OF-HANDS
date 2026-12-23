/* ==========================================================================
   CLASH OF HANDS — Dynamic Meme Reaction Engine (memes.js)
   Phase 3: Character-specific dialogues, reaction triggers, animations & SFX cues.
   Integrates with game.js results without duplicating winner detection logic.
   ========================================================================== */

(function (window) {
  'use strict';

  /**
   * Reaction pools organized by opponent ('noob', 'toxic', 'sigma') and trigger type.
   * Each entry contains: title, dialogue, emoji, sound, animation.
   */
  const REACTION_BANK = {
    noob: {
      playerWin: [
        {
          title: 'CIRCUITS CONFUSED',
          dialogue: 'My circuits are confused!',
          emoji: '😵‍💫',
          sound: 'bruh',
          animation: 'reaction-wobble'
        },
        {
          title: 'MISCLICK MOMENT',
          dialogue: 'Oops, I pressed the wrong shiny button!',
          emoji: '🤦',
          sound: 'metalPipe',
          animation: 'reaction-shake'
        },
        {
          title: 'TUTORIAL NEEDED',
          dialogue: 'Wait... Paper beats Rock? Since when?!',
          emoji: '❓',
          sound: 'bruh',
          animation: 'reaction-wobble'
        }
      ],
      playerLoss: [
        {
          title: 'ACCIDENTAL GENIUS',
          dialogue: 'Wait, I actually won?',
          emoji: '🤯',
          sound: 'vineBoom',
          animation: 'reaction-pop'
        },
        {
          title: 'LUCKY CLICK',
          dialogue: 'Bro, that was pure luck!',
          emoji: '🍀',
          sound: 'metalPipe',
          animation: 'reaction-bounce'
        },
        {
          title: 'NOOB MAGIC',
          dialogue: 'I closed my eyes and clicked! Did it work?',
          emoji: '😂',
          sound: 'bruh',
          animation: 'reaction-wobble'
        }
      ],
      draw: [
        {
          title: 'BRAIN LAG',
          dialogue: 'Wait... did we just sync brains?!',
          emoji: '🧠',
          sound: 'bruh',
          animation: 'reaction-wobble'
        },
        {
          title: 'ERROR 404',
          dialogue: 'Nobody won? My manual did not cover this!',
          emoji: '🤖',
          sound: 'metalPipe',
          animation: 'reaction-glitch'
        }
      ],
      winStreak: [
        {
          title: 'MERCY PLEASE',
          dialogue: 'Bro stop! I am still reading the instructions!',
          emoji: '😭',
          sound: 'sadViolin',
          animation: 'reaction-shake'
        },
        {
          title: 'OVERWHELMED',
          dialogue: 'Okay okay, you are cracked! Turn down the difficulty!',
          emoji: '🔥',
          sound: 'vineBoom',
          animation: 'reaction-bounce'
        }
      ],
      lossStreak: [
        {
          title: 'ROOKIE RAMPAGE',
          dialogue: 'Wait am I actually good at this?! Call mom!',
          emoji: '🤪',
          sound: 'vineBoom',
          animation: 'reaction-bounce'
        },
        {
          title: 'GLITCH POWER',
          dialogue: 'My random buttons are cooking right now!',
          emoji: '⚡',
          sound: 'metalPipe',
          animation: 'reaction-glitch'
        }
      ],
      matchVictory: [
        {
          title: 'GG CHAMPION!',
          dialogue: 'GG! Next time I will learn what Scissors do!',
          emoji: '🏆',
          sound: 'crowdCheer',
          animation: 'reaction-glow'
        },
        {
          title: 'ROOKIE DEFEATED',
          dialogue: 'You beat me fair and square... my antenna is proud!',
          emoji: '🎉',
          sound: 'victory',
          animation: 'reaction-bounce'
        }
      ],
      matchDefeat: [
        {
          title: 'UNBELIEVABLE UPSET',
          dialogue: 'WAIT, I WON THE MATCH?! Frame this moment!',
          emoji: '💀',
          sound: 'vineBoom',
          animation: 'reaction-shake'
        },
        {
          title: 'SYSTEM SHOCK',
          dialogue: 'No way a rookie just defeated you! Pure luck!',
          emoji: '🤣',
          sound: 'sadViolin',
          animation: 'reaction-wobble'
        }
      ],
      matchDraw: [
        {
          title: 'CONFUSED TIE',
          dialogue: 'A tie?! Do we share the shiny trophy now?',
          emoji: '🤝',
          sound: 'metalPipe',
          animation: 'reaction-wobble'
        },
        {
          title: 'DOUBLE DERP',
          dialogue: 'Five rounds and we are still tied! My RAM hurts!',
          emoji: '😅',
          sound: 'bruh',
          animation: 'reaction-pop'
        }
      ]
    },

    toxic: {
      playerWin: [
        {
          title: 'LUCKY SHOT',
          dialogue: 'Bro really celebrated one lucky round.',
          emoji: '🙄',
          sound: 'bruh',
          animation: 'reaction-pop'
        },
        {
          title: 'LAG EXCUSE',
          dialogue: 'My ping spiked! Run it back right now.',
          emoji: '💢',
          sound: 'vineBoom',
          animation: 'reaction-shake'
        },
        {
          title: 'TEMPORARY',
          dialogue: 'Enjoy it while it lasts. You are getting cooked next.',
          emoji: '😏',
          sound: 'bruh',
          animation: 'reaction-glitch'
        }
      ],
      playerLoss: [
        {
          title: 'SKILL ISSUE',
          dialogue: 'Skill issue detected.',
          emoji: '💀',
          sound: 'vineBoom',
          animation: 'reaction-shake'
        },
        {
          title: 'COOKED',
          dialogue: 'Absolutely cooked!',
          emoji: '🔥',
          sound: 'metalPipe',
          animation: 'reaction-glitch'
        },
        {
          title: 'NO CHANCE',
          dialogue: 'Bro thought he had a chance.',
          emoji: '🤡',
          sound: 'bruh',
          animation: 'reaction-bounce'
        },
        {
          title: 'READ LIKE A BOOK',
          dialogue: 'I knew you would choose that.',
          emoji: '🧠',
          sound: 'vineBoom',
          animation: 'reaction-pop'
        }
      ],
      draw: [
        {
          title: 'COPYCAT',
          dialogue: 'Stop copying my homework and pick a real move!',
          emoji: '😒',
          sound: 'bruh',
          animation: 'reaction-glitch'
        },
        {
          title: 'BORING TIE',
          dialogue: 'Draw? That is just losing with extra steps.',
          emoji: '😑',
          sound: 'metalPipe',
          animation: 'reaction-shake'
        }
      ],
      winStreak: [
        {
          title: 'RAGE MODE',
          dialogue: 'WHO gave you permission to win back to back?!',
          emoji: '🤬',
          sound: 'vineBoom',
          animation: 'reaction-shake'
        },
        {
          title: 'UNACCEPTABLE',
          dialogue: 'Alright, I am locking in now. No more mercy.',
          emoji: '🚨',
          sound: 'metalPipe',
          animation: 'reaction-glitch'
        }
      ],
      lossStreak: [
        {
          title: 'TUTORIAL ALERT',
          dialogue: 'Go practice in tutorial mode.',
          emoji: '📉',
          sound: 'sadViolin',
          animation: 'reaction-shake'
        },
        {
          title: 'FREE ELO',
          dialogue: 'Two in a row? Bro is handing me free points!',
          emoji: '😂',
          sound: 'vineBoom',
          animation: 'reaction-bounce'
        }
      ],
      matchVictory: [
        {
          title: 'EGO SHATTERED',
          dialogue: 'Okay fine... you actually outplayed me. Happy now?',
          emoji: '🏆',
          sound: 'crowdCheer',
          animation: 'reaction-glow'
        },
        {
          title: 'REMATCH DEMANDED',
          dialogue: 'Whatever, lucky match. I want a rematch right now!',
          emoji: '😤',
          sound: 'victory',
          animation: 'reaction-bounce'
        }
      ],
      matchDefeat: [
        {
          title: 'EMOTIONAL DAMAGE',
          dialogue: 'Uninstalled? Go practice in tutorial mode.',
          emoji: '☠️',
          sound: 'sadViolin',
          animation: 'reaction-shake'
        },
        {
          title: 'TOTAL ROAST',
          dialogue: 'GG EZ. Bro really thought he had a chance.',
          emoji: '🔥',
          sound: 'vineBoom',
          animation: 'reaction-glitch'
        }
      ],
      matchDraw: [
        {
          title: 'STALEMATE SALT',
          dialogue: 'A draw?! We are NOT ending on a tie. Run it back!',
          emoji: '⚡',
          sound: 'metalPipe',
          animation: 'reaction-glitch'
        },
        {
          title: 'UNRESOLVED BEEF',
          dialogue: 'Five rounds and you still could not finish me? Mid.',
          emoji: '🤨',
          sound: 'bruh',
          animation: 'reaction-shake'
        }
      ]
    },

    sigma: {
      playerWin: [
        {
          title: 'ANOMALY LOGGED',
          dialogue: 'Interesting. A minor statistical fluke.',
          emoji: '📊',
          sound: 'vineBoom',
          animation: 'reaction-pop'
        },
        {
          title: 'ADAPTING',
          dialogue: 'You got one round. Enjoy the illusion of control.',
          emoji: '🧊',
          sound: 'bruh',
          animation: 'reaction-glow'
        },
        {
          title: 'NOTED',
          dialogue: 'Your move has been archived. It will not work twice.',
          emoji: '👁️',
          sound: 'metalPipe',
          animation: 'reaction-pop'
        }
      ],
      playerLoss: [
        {
          title: 'CALCULATED',
          dialogue: 'Predictable.',
          emoji: '♟️',
          sound: 'vineBoom',
          animation: 'reaction-pop'
        },
        {
          title: 'FLAWLESS READ',
          dialogue: 'Another calculated victory.',
          emoji: '💎',
          sound: 'vineBoom',
          animation: 'reaction-glow'
        },
        {
          title: 'INEVITABLE',
          dialogue: 'I don\'t compete. I dominate.',
          emoji: '👑',
          sound: 'metalPipe',
          animation: 'reaction-pop'
        },
        {
          title: 'PATTERN EXPOSED',
          dialogue: 'Your strategy was obvious.',
          emoji: '🧠',
          sound: 'vineBoom',
          animation: 'reaction-glow'
        }
      ],
      draw: [
        {
          title: 'MIRRORED MIND',
          dialogue: 'Impressive. You delayed the inevitable by one round.',
          emoji: '⚖️',
          sound: 'bruh',
          animation: 'reaction-glow'
        },
        {
          title: 'DEADLOCK',
          dialogue: 'Equal output. Now let us see who blinks first.',
          emoji: '🧊',
          sound: 'metalPipe',
          animation: 'reaction-pop'
        }
      ],
      winStreak: [
        {
          title: 'RESPECT EARNED',
          dialogue: 'Impressive streak. You have my full attention now.',
          emoji: '⚡',
          sound: 'vineBoom',
          animation: 'reaction-glow'
        },
        {
          title: 'RECALIBRATING',
          dialogue: 'Two consecutive wins? A worthy challenger emerges.',
          emoji: '🔥',
          sound: 'crowdCheer',
          animation: 'reaction-pop'
        }
      ],
      lossStreak: [
        {
          title: 'CHECKMATE NEAR',
          dialogue: 'Three steps ahead. Resistance is inefficient.',
          emoji: '🗿',
          sound: 'sadViolin',
          animation: 'reaction-glow'
        },
        {
          title: 'OUTCLASSED',
          dialogue: 'Predictable. You are playing into every pattern.',
          emoji: '📉',
          sound: 'vineBoom',
          animation: 'reaction-shake'
        }
      ],
      matchVictory: [
        {
          title: 'CROWN SURRENDERED',
          dialogue: 'Well played. Even grandmasters respect true mastery.',
          emoji: '🏆',
          sound: 'crowdCheer',
          animation: 'reaction-glow'
        },
        {
          title: 'CHECKMATE',
          dialogue: 'You outsmarted the simulation. Take your crown.',
          emoji: '👑',
          sound: 'victory',
          animation: 'reaction-bounce'
        }
      ],
      matchDefeat: [
        {
          title: 'DOMINANCE SEALED',
          dialogue: 'I don\'t compete. I dominate. Another calculated victory.',
          emoji: '🗿',
          sound: 'sadViolin',
          animation: 'reaction-glow'
        },
        {
          title: 'FINAL VERDICT',
          dialogue: 'Predictable from Round 1. Return when you are ready.',
          emoji: '❄️',
          sound: 'vineBoom',
          animation: 'reaction-shake'
        }
      ],
      matchDraw: [
        {
          title: 'RARE EQUILIBRIUM',
          dialogue: 'A statistical rarity. Our minds matched evenly.',
          emoji: '⚖️',
          sound: 'metalPipe',
          animation: 'reaction-glow'
        },
        {
          title: 'STALEMATE',
          dialogue: 'No victor today. Only respect and unfinished business.',
          emoji: '🤝',
          sound: 'bruh',
          animation: 'reaction-pop'
        }
      ]
    }
  };

  const ALL_ANIM_CLASSES = [
    'reaction-pop',
    'reaction-shake',
    'reaction-bounce',
    'reaction-wobble',
    'reaction-glitch',
    'reaction-glow'
  ];

  // Tracks last selected dialogue index per opponent+trigger key to prevent back-to-back repeats
  const lastPickedIndex = {};

  /**
   * Determine the reaction trigger type from an existing round/match outcome.
   * Does NOT perform any Rock Paper Scissors winner detection.
   */
  function selectTrigger(context) {
    const phase = context.phase || 'round';
    const outcome = context.outcome || 'draw';
    const winStreak = Number(context.playerWinStreak) || 0;
    const lossStreak = Number(context.playerLossStreak) || 0;

    if (phase === 'match') {
      if (outcome === 'player') return 'matchVictory';
      if (outcome === 'computer') return 'matchDefeat';
      return 'matchDraw';
    }

    if (outcome === 'player') {
      return winStreak >= 2 ? 'winStreak' : 'playerWin';
    }
    if (outcome === 'computer') {
      return lossStreak >= 2 ? 'lossStreak' : 'playerLoss';
    }
    return 'draw';
  }

  /**
   * Pick a character-specific reaction without repeating the previous line consecutively.
   */
  function getReaction(opponentId, triggerType) {
    const botKey = REACTION_BANK[opponentId] ? opponentId : 'noob';
    const botPool = REACTION_BANK[botKey];
    const items = botPool[triggerType] || botPool.draw;
    const historyKey = botKey + ':' + triggerType;

    let index = 0;
    if (items.length > 1) {
      const prev = typeof lastPickedIndex[historyKey] === 'number' ? lastPickedIndex[historyKey] : -1;
      index = Math.floor(Math.random() * items.length);
      if (index === prev) {
        index = (index + 1 + Math.floor(Math.random() * (items.length - 1))) % items.length;
      }
    }

    lastPickedIndex[historyKey] = index;
    const selected = items[index];

    return {
      opponent: botKey,
      trigger: triggerType,
      title: selected.title,
      dialogue: selected.dialogue,
      emoji: selected.emoji,
      sound: selected.sound,
      animation: selected.animation
    };
  }

  /**
   * Trigger helper taking existing outcome context and returning the chosen reaction object.
   */
  function triggerReaction(opponentId, context) {
    const triggerType = selectTrigger(context);
    return getReaction(opponentId, triggerType);
  }

  /**
   * Re-trigger a CSS animation class on a target element cleanly.
   */
  function applyReactionAnimation(el, animationClass) {
    if (!el) return;
    ALL_ANIM_CLASSES.forEach((cls) => el.classList.remove(cls));
    if (!animationClass) return;
    // Force reflow so repeating the same animation replays reliably
    void el.offsetWidth;
    el.classList.add(animationClass);
  }

  /**
   * Render a reaction into the Game Arena meme reaction card.
   */
  function renderArenaReaction(reaction) {
    if (!reaction) return;
    const slot = document.getElementById('arena-meme-slot');
    const emojiEl = document.getElementById('arena-meme-emoji');
    const titleEl = document.getElementById('arena-meme-title');
    const captionEl = document.getElementById('arena-meme-caption');

    if (emojiEl) emojiEl.textContent = reaction.emoji;
    if (titleEl) titleEl.textContent = reaction.title;
    if (captionEl) captionEl.textContent = '"' + reaction.dialogue + '"';

    if (slot) {
      slot.classList.add('is-active');
      applyReactionAnimation(slot, reaction.animation);
    }
  }

  /**
   * Render a reaction into the Victory/Draw or Defeat outcome meme slot.
   */
  function renderOutcomeReaction(slotId, reaction) {
    if (!reaction) return;
    const slot = document.getElementById(slotId);
    if (!slot) return;

    const labelEl = slot.querySelector('.meme-slot__label');
    const captionEl = slot.querySelector('.meme-slot__caption');

    if (labelEl) labelEl.textContent = reaction.emoji + ' ' + reaction.title;
    if (captionEl) captionEl.textContent = '"' + reaction.dialogue + '"';

    applyReactionAnimation(slot, reaction.animation);
  }

  /**
   * Reset the Arena meme slot back to its standby appearance.
   */
  function resetArenaReaction() {
    const slot = document.getElementById('arena-meme-slot');
    const emojiEl = document.getElementById('arena-meme-emoji');
    const titleEl = document.getElementById('arena-meme-title');
    const captionEl = document.getElementById('arena-meme-caption');

    if (emojiEl) emojiEl.textContent = '🤖';
    if (titleEl) titleEl.textContent = 'MEME REACTION ENGINE';
    if (captionEl) captionEl.textContent = 'Lock in your hand to trigger rival reactions & sound effects.';

    if (slot) {
      slot.classList.remove('is-active');
      ALL_ANIM_CLASSES.forEach((cls) => slot.classList.remove(cls));
    }
  }

  window.ClashMemes = {
    REACTION_BANK: REACTION_BANK,
    selectTrigger: selectTrigger,
    getReaction: getReaction,
    triggerReaction: triggerReaction,
    renderArenaReaction: renderArenaReaction,
    renderOutcomeReaction: renderOutcomeReaction,
    resetArenaReaction: resetArenaReaction
  };
})(window);
