(() => {
  const MAX_HOPS = 4;
  const WAITLIST_STORAGE_KEY = 'jammie_waitlist_entries_v1';
  const BASE_WAITLIST_OFFSET = 140;
  const CATALOG = window.GAME_CATALOG || {};

  // --- Chain Encoding Helpers (UTF-8 safe Base64URL) ---
  function encodeChain(gameId, players) {
    try {
      const payload = {
        g: CATALOG[gameId] ? gameId : 'jam',
        p: players.slice(0, MAX_HOPS),
      };
      const json = JSON.stringify(payload);
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      bytes.forEach((b) => {
        bin += String.fromCharCode(b);
      });
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch {
      return '';
    }
  }

  function decodeChain(token) {
    if (!token) return { gameId: null, players: [] };
    try {
      const pad = token.length % 4 === 0 ? '' : '='.repeat(4 - (token.length % 4));
      const b64 = token.replace(/-/g, '+').replace(/_/g, '/') + pad;
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
      const parsed = JSON.parse(new TextDecoder().decode(bytes));

      const rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.p) ? parsed.p : [];
      const gameId = parsed && typeof parsed.g === 'string' && CATALOG[parsed.g] ? parsed.g : null;
      const players = rawList
        .filter((item) => item && typeof item.s === 'number')
        .slice(0, MAX_HOPS - 1)
        .map((item, idx) => ({
          n: String(item.n || `Player ${idx + 1}`).slice(0, 20),
          s: Math.max(0, Math.round(item.s)),
        }));

      return { gameId, players };
    } catch {
      return { gameId: null, players: [] };
    }
  }

  // --- Waitlist Storage Helpers ---
  function getWaitlistEntries() {
    try {
      const raw = localStorage.getItem(WAITLIST_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveWaitlistEntry(name, email, meta) {
    const entries = getWaitlistEntries();
    const cleanEmail = email.trim().toLowerCase();
    const existingIdx = entries.findIndex((e) => e.email === cleanEmail);

    const record = {
      name: name.trim(),
      email: cleanEmail,
      game: meta.gameId || 'jam',
      score: meta.score || 0,
      hop: meta.hop || 1,
      joinedAt: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      entries[existingIdx] = record;
      localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(entries));
      return { position: BASE_WAITLIST_OFFSET + existingIdx + 1, alreadyJoined: true };
    }

    entries.push(record);
    localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(entries));
    return { position: BASE_WAITLIST_OFFSET + entries.length, alreadyJoined: false };
  }

  // --- DOM Elements ---
  const el = {
    headerChainText: document.getElementById('headerChainText'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    soundIcon: document.getElementById('soundIcon'),
    openWaitlistQuickBtn: document.getElementById('openWaitlistQuickBtn'),

    challengeBanner: document.getElementById('challengeBanner'),
    challengeHopBadge: document.getElementById('challengeHopBadge'),
    challengeHeadline: document.getElementById('challengeHeadline'),
    challengeTrail: document.getElementById('challengeTrail'),

    gameTabs: document.getElementById('gameTabs'),
    hudScore: document.getElementById('hudScore'),
    hudCombo: document.getElementById('hudCombo'),
    hudTime: document.getElementById('hudTime'),
    hudHearts: document.getElementById('hudHearts'),

    canvas: document.getElementById('gameCanvas'),
    startOverlay: document.getElementById('startOverlay'),
    startTag: document.getElementById('startTag'),
    startGameTitle: document.getElementById('startGameTitle'),
    startGameSubtitle: document.getElementById('startGameSubtitle'),
    startControlsHint: document.getElementById('startControlsHint'),
    startGameBtn: document.getElementById('startGameBtn'),
    resultOverlay: document.getElementById('resultOverlay'),

    resultStatusTag: document.getElementById('resultStatusTag'),
    finalScoreValue: document.getElementById('finalScoreValue'),
    resultVerdict: document.getElementById('resultVerdict'),
    statBestCombo: document.getElementById('statBestCombo'),
    statExtraLabel: document.getElementById('statExtraLabel'),
    statNotesCaught: document.getElementById('statNotesCaught'),
    relayTracker: document.getElementById('relayTracker'),

    sharePanel: document.getElementById('sharePanel'),
    shareInstruction: document.getElementById('shareInstruction'),
    playerNameInput: document.getElementById('playerNameInput'),
    copyLinkBtn: document.getElementById('copyLinkBtn'),
    whatsappShareBtn: document.getElementById('whatsappShareBtn'),
    nativeShareBtn: document.getElementById('nativeShareBtn'),
    shareFeedback: document.getElementById('shareFeedback'),
    previewNextHopBtn: document.getElementById('previewNextHopBtn'),
    goToWaitlistBtn: document.getElementById('goToWaitlistBtn'),

    waitlistPanel: document.getElementById('waitlistPanel'),
    chainLeaderboard: document.getElementById('chainLeaderboard'),
    waitlistAskTitle: document.getElementById('waitlistAskTitle'),
    waitlistAskSub: document.getElementById('waitlistAskSub'),
    waitlistChoiceBtns: document.getElementById('waitlistChoiceBtns'),
    acceptWaitlistBtn: document.getElementById('acceptWaitlistBtn'),
    declineWaitlistBtn: document.getElementById('declineWaitlistBtn'),
    waitlistForm: document.getElementById('waitlistForm'),
    wlNameInput: document.getElementById('wlNameInput'),
    wlEmailInput: document.getElementById('wlEmailInput'),
    waitlistSuccess: document.getElementById('waitlistSuccess'),
    waitlistSuccessText: document.getElementById('waitlistSuccessText'),
    playAgainAfterWaitlistBtn: document.getElementById('playAgainAfterWaitlistBtn'),
    startFreshChainBtn: document.getElementById('startFreshChainBtn'),
    overlayFooterActions: document.getElementById('overlayFooterActions'),
    replayQuickBtn: document.getElementById('replayQuickBtn'),

    promoJoinLink: document.getElementById('promoJoinLink'),
    waitlistCounterText: document.getElementById('waitlistCounterText'),

    quickWaitlistModal: document.getElementById('quickWaitlistModal'),
    closeQuickModalBtn: document.getElementById('closeQuickModalBtn'),
    quickWaitlistForm: document.getElementById('quickWaitlistForm'),
    quickWlName: document.getElementById('quickWlName'),
    quickWlEmail: document.getElementById('quickWlEmail'),
    quickWaitlistSuccess: document.getElementById('quickWaitlistSuccess'),
    quickWaitlistSuccessMsg: document.getElementById('quickWaitlistSuccessMsg'),
  };

  // --- State ---
  const urlParams = new URLSearchParams(window.location.search);
  const decoded = decodeChain(urlParams.get('c'));
  const queryGame = urlParams.get('game');
  let activeGameId = decoded.gameId || (queryGame && CATALOG[queryGame] ? queryGame : 'jam');
  const priorPlayers = decoded.players;
  const currentHop = Math.min(MAX_HOPS, priorPlayers.length + 1);
  let lastRoundResult = { gameId: activeGameId, score: 0, bestCombo: 1, extraCount: 0 };
  let autoAdvanceTimer = null;

  // --- Initialize Multi-Game Host ---
  const gameHost = new window.ArcadeHost(el.canvas, {
    onHudUpdate: ({ score, combo, timeLeft, lives }) => {
      el.hudScore.textContent = score.toLocaleString();
      el.hudCombo.textContent = `x${combo}`;
      el.hudTime.textContent = `${timeLeft}s`;
      const hearts = el.hudHearts.querySelectorAll('.heart');
      hearts.forEach((node, idx) => {
        node.classList.toggle('active', idx < lives);
      });
    },
    onGameEnd: (result) => {
      lastRoundResult = result;
      showResultOverlay(result);
    },
  });

  if (navigator.share) {
    el.nativeShareBtn.classList.remove('hidden');
  }

  function selectGame(gameId, resetOverlays = true) {
    const meta = CATALOG[gameId];
    if (!meta) return;
    activeGameId = gameId;
    gameHost.setGame(gameId);

    el.gameTabs.querySelectorAll('.game-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.game === gameId);
    });

    el.startTag.textContent = meta.tag;
    el.startGameTitle.textContent = meta.title;
    el.startGameSubtitle.innerHTML = `${meta.subtitle} Pass your score to friends in a 4-player relay!`;
    el.startControlsHint.innerHTML = meta.controls.map((c) => `<span>${c}</span>`).join('');
    el.statExtraLabel.textContent = meta.extraLabel;

    if (resetOverlays) {
      if (autoAdvanceTimer) {
        clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = null;
      }
      el.resultOverlay.classList.add('hidden');
      el.startOverlay.classList.remove('hidden');
    }
  }

  // --- Render Initial Chain State ---
  function renderInitialChainBanner() {
    el.headerChainText.textContent = `Relay ${currentHop} / ${MAX_HOPS}`;
    updateFooterWaitlistCounter();

    if (priorPlayers.length === 0) {
      el.challengeBanner.classList.add('hidden');
      return;
    }

    const meta = CATALOG[activeGameId] || { title: 'Jam Drop' };
    const lastChallenger = priorPlayers[priorPlayers.length - 1];
    el.challengeHopBadge.textContent = `PLAYER ${currentHop} OF ${MAX_HOPS}`;
    el.challengeHeadline.textContent = `${lastChallenger.n} challenged you on ${meta.title} to beat ${lastChallenger.s.toLocaleString()} pts!`;

    el.challengeTrail.innerHTML = '';
    priorPlayers.forEach((p, idx) => {
      const chip = document.createElement('span');
      chip.className = 'trail-chip';
      chip.textContent = `${idx + 1}. ${p.n}: ${p.s.toLocaleString()}`;
      el.challengeTrail.appendChild(chip);
    });

    const youChip = document.createElement('span');
    youChip.className = 'trail-chip';
    youChip.textContent = `${currentHop}. You (up next)`;
    el.challengeTrail.appendChild(youChip);

    el.challengeBanner.classList.remove('hidden');
  }

  function updateFooterWaitlistCounter() {
    const count = BASE_WAITLIST_OFFSET + getWaitlistEntries().length;
    el.waitlistCounterText.textContent = `${count}+ on waitlist`;
  }

  function buildNextHopUrl() {
    const rawName = el.playerNameInput.value.trim();
    const playerName = rawName || `Player ${currentHop}`;
    const nextChain = [...priorPlayers, { n: playerName, s: lastRoundResult.score }];
    const token = encodeChain(activeGameId, nextChain);
    const base = window.location.href.split('?')[0].split('#')[0];
    return `${base}?c=${token}`;
  }

  function renderRelayTracker(allCompleted = false) {
    const nodes = el.relayTracker.querySelectorAll('.relay-node');
    const lines = el.relayTracker.querySelectorAll('.relay-line');

    nodes.forEach((node, idx) => {
      const hopNum = idx + 1;
      const labelEl = node.querySelector('.node-lbl');
      node.classList.remove('done', 'active');

      if (hopNum <= priorPlayers.length) {
        node.classList.add('done');
        labelEl.textContent = priorPlayers[idx].n;
      } else if (hopNum === currentHop) {
        node.classList.add(allCompleted ? 'done' : 'active');
        labelEl.textContent = el.playerNameInput.value.trim() || 'You';
      } else {
        labelEl.textContent = hopNum === 4 ? '4th' : `Friend ${hopNum}`;
      }
    });

    lines.forEach((line, idx) => {
      line.classList.toggle('filled', idx < currentHop - (allCompleted ? 0 : 1));
    });
  }

  function showResultOverlay(result) {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }

    const meta = CATALOG[activeGameId] || { title: 'Game', extraLabel: 'Score' };
    el.finalScoreValue.textContent = result.score.toLocaleString();
    el.statBestCombo.textContent = `x${result.bestCombo}`;
    el.statExtraLabel.textContent = meta.extraLabel;
    el.statNotesCaught.textContent = result.extraCount;

    el.shareFeedback.classList.add('hidden');
    el.waitlistChoiceBtns.classList.remove('hidden');
    el.waitlistForm.classList.add('hidden');
    el.waitlistSuccess.classList.add('hidden');
    el.chainLeaderboard.classList.add('hidden');

    if (priorPlayers.length > 0) {
      const prev = priorPlayers[priorPlayers.length - 1];
      if (result.score > prev.s) {
        el.resultVerdict.textContent = `You beat ${prev.n}'s ${meta.title} score of ${prev.s.toLocaleString()} pts!`;
      } else if (result.score === prev.s) {
        el.resultVerdict.textContent = `Exact tie with ${prev.n} at ${prev.s.toLocaleString()} pts!`;
      } else {
        el.resultVerdict.textContent = `${prev.n} scored ${prev.s.toLocaleString()} pts — pass it on or try again!`;
      }
    } else {
      el.resultVerdict.textContent = `Awesome ${meta.title} run! Send this challenge to your friend to start the 4-person chain.`;
    }

    if (currentHop < MAX_HOPS) {
      el.resultStatusTag.textContent = `${meta.title} · RELAY ${currentHop} OF ${MAX_HOPS}`;
      el.shareInstruction.innerHTML = `Send this <strong>${meta.title}</strong> challenge to <strong>Friend #${currentHop + 1}</strong> to keep the 4-person chain alive!`;
      el.sharePanel.classList.remove('hidden');
      el.waitlistPanel.classList.add('hidden');
      el.overlayFooterActions.classList.remove('hidden');
      renderRelayTracker(false);
    } else {
      el.resultStatusTag.textContent = '4 / 4 RELAY COMPLETE!';
      el.sharePanel.classList.add('hidden');
      el.overlayFooterActions.classList.add('hidden');
      renderRelayTracker(true);
      revealWaitlistPanel(true);
    }

    el.resultOverlay.classList.remove('hidden');
  }

  function revealWaitlistPanel(isChainComplete = false) {
    el.sharePanel.classList.add('hidden');
    el.overlayFooterActions.classList.add('hidden');
    el.waitlistPanel.classList.remove('hidden');

    if (isChainComplete) {
      el.waitlistAskTitle.innerHTML = `4-Friend Chain Complete! Loved the game? Join the <span class="brand-inline">jammie.ai</span> waitlist?`;
      el.waitlistAskSub.textContent = 'Your whole 4-person crew played! Reserve your early-access spot on jammie.ai.';
      renderChainLeaderboard();
    } else {
      el.waitlistAskTitle.innerHTML = `Did you enjoy the game? Want to join the <span class="brand-inline">jammie.ai</span> waitlist?`;
      el.waitlistAskSub.textContent = 'Get early access when jammie.ai opens — players who pass the chain get priority invites.';
    }
  }

  function renderChainLeaderboard() {
    const myName = el.playerNameInput.value.trim() || `Player ${currentHop} (You)`;
    const entries = [
      ...priorPlayers.map((p, i) => ({ name: `${i + 1}. ${p.n}`, score: p.s })),
      { name: `${currentHop}. ${myName}`, score: lastRoundResult.score },
    ].sort((a, b) => b.score - a.score);

    el.chainLeaderboard.innerHTML = '<div class="lb-title">4-FRIEND RELAY LEADERBOARD</div>';
    entries.forEach((entry, rank) => {
      const row = document.createElement('div');
      row.className = 'lb-row';
      const left = document.createElement('span');
      left.textContent = `#${rank + 1} ${entry.name}`;
      const right = document.createElement('strong');
      right.textContent = `${entry.score.toLocaleString()} pts`;
      row.appendChild(left);
      row.appendChild(right);
      el.chainLeaderboard.appendChild(row);
    });
    el.chainLeaderboard.classList.remove('hidden');
  }

  function startRound() {
    el.startOverlay.classList.add('hidden');
    el.resultOverlay.classList.add('hidden');
    gameHost.startGame();
  }

  function scheduleWaitlistPrompt() {
    if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = setTimeout(() => {
      revealWaitlistPanel(false);
    }, 1400);
  }

  // --- Event Listeners ---
  el.gameTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.game-tab');
    if (!tab) return;
    const nextGame = tab.dataset.game;
    if (nextGame && CATALOG[nextGame]) {
      selectGame(nextGame, true);
    }
  });

  el.startGameBtn.addEventListener('click', startRound);
  el.replayQuickBtn.addEventListener('click', startRound);
  el.declineWaitlistBtn.addEventListener('click', startRound);
  el.playAgainAfterWaitlistBtn.addEventListener('click', startRound);

  el.soundToggleBtn.addEventListener('click', () => {
    const next = !gameHost.sound.enabled;
    gameHost.sound.setEnabled(next);
    el.soundToggleBtn.setAttribute('aria-pressed', String(next));
    el.soundIcon.textContent = next ? '🔊' : '🔇';
  });

  el.playerNameInput.addEventListener('input', () => {
    renderRelayTracker(currentHop === MAX_HOPS);
  });

  el.copyLinkBtn.addEventListener('click', async () => {
    const url = buildNextHopUrl();
    try {
      await navigator.clipboard.writeText(url);
      el.shareFeedback.textContent = `Challenge link for Friend #${currentHop + 1} copied!`;
    } catch {
      el.shareFeedback.textContent = `Share this link with Friend #${currentHop + 1}: ${url}`;
    }
    el.shareFeedback.classList.remove('hidden');
    scheduleWaitlistPrompt();
  });

  el.whatsappShareBtn.addEventListener('click', () => {
    const url = buildNextHopUrl();
    const meta = CATALOG[activeGameId] || { title: 'Arcade Relay' };
    const myName = el.playerNameInput.value.trim() || `Player ${currentHop}`;
    const text = `${myName} just scored ${lastRoundResult.score.toLocaleString()} pts in ${meta.title}! You're Player #${currentHop + 1} in our 4-friend chain — beat this score and pass it on: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    el.shareFeedback.textContent = `Opened WhatsApp for Friend #${currentHop + 1}!`;
    el.shareFeedback.classList.remove('hidden');
    scheduleWaitlistPrompt();
  });

  el.nativeShareBtn.addEventListener('click', async () => {
    const url = buildNextHopUrl();
    const meta = CATALOG[activeGameId] || { title: 'Arcade Relay' };
    try {
      await navigator.share({
        title: `${meta.title} — Beat my score! | jammie.ai`,
        text: `I scored ${lastRoundResult.score.toLocaleString()} pts in ${meta.title}! You're Player #${currentHop + 1} in our 4-friend relay:`,
        url,
      });
      el.shareFeedback.textContent = `Shared with Friend #${currentHop + 1}!`;
      el.shareFeedback.classList.remove('hidden');
      scheduleWaitlistPrompt();
    } catch {
      // User dismissed native share sheet
    }
  });

  el.previewNextHopBtn.addEventListener('click', () => {
    window.location.href = buildNextHopUrl();
  });

  el.goToWaitlistBtn.addEventListener('click', () => {
    if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
    revealWaitlistPanel(false);
  });

  el.acceptWaitlistBtn.addEventListener('click', () => {
    el.waitlistChoiceBtns.classList.add('hidden');
    el.waitlistForm.classList.remove('hidden');
    if (el.playerNameInput.value.trim() && !el.wlNameInput.value) {
      el.wlNameInput.value = el.playerNameInput.value.trim();
    }
    el.wlNameInput.focus();
  });

  el.waitlistForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.wlNameInput.value.trim();
    const email = el.wlEmailInput.value.trim();
    if (!name || !email) return;

    const { position, alreadyJoined } = saveWaitlistEntry(name, email, {
      gameId: activeGameId,
      score: lastRoundResult.score,
      hop: currentHop,
    });

    el.waitlistForm.classList.add('hidden');
    el.waitlistSuccessText.textContent = alreadyJoined
      ? `Welcome back, ${name}! You're already #${position} on the jammie.ai waitlist.`
      : `Welcome, ${name}! You're #${position} on the jammie.ai early-access waitlist.`;
    el.waitlistSuccess.classList.remove('hidden');
    updateFooterWaitlistCounter();
  });

  el.startFreshChainBtn.addEventListener('click', () => {
    window.location.href = window.location.href.split('?')[0].split('#')[0];
  });

  // --- Quick Waitlist Modal ---
  function openQuickModal() {
    el.quickWaitlistForm.classList.remove('hidden');
    el.quickWaitlistSuccess.classList.add('hidden');
    el.quickWaitlistModal.classList.remove('hidden');
    el.quickWlName.focus();
  }

  function closeQuickModal() {
    el.quickWaitlistModal.classList.add('hidden');
  }

  el.openWaitlistQuickBtn.addEventListener('click', openQuickModal);
  el.promoJoinLink.addEventListener('click', (e) => {
    e.preventDefault();
    openQuickModal();
  });
  el.closeQuickModalBtn.addEventListener('click', closeQuickModal);
  el.quickWaitlistModal.addEventListener('click', (e) => {
    if (e.target === el.quickWaitlistModal) closeQuickModal();
  });

  el.quickWaitlistForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.quickWlName.value.trim();
    const email = el.quickWlEmail.value.trim();
    if (!name || !email) return;

    const { position, alreadyJoined } = saveWaitlistEntry(name, email, {
      gameId: activeGameId,
      score: lastRoundResult.score,
      hop: currentHop,
    });

    el.quickWaitlistForm.classList.add('hidden');
    el.quickWaitlistSuccessMsg.textContent = alreadyJoined
      ? `Welcome back, ${name}! You're #${position} on the jammie.ai waitlist.`
      : `Awesome, ${name}! You're #${position} on the jammie.ai waitlist.`;
    el.quickWaitlistSuccess.classList.remove('hidden');
    updateFooterWaitlistCounter();
  });

  selectGame(activeGameId, true);
  renderInitialChainBanner();
})();
