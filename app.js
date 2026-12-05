(() => {
  const MAX_HOPS = 4;
  const TEAM_TAG = 'team-arceus';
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

  // --- Live Server Stats & Event Tracking ---
  const liveStats = {
    results: 0,
    shares: 0,
    waitlistClicks: 0,
    waitlistSignups: 0,
  };

  function applyLiveStats(stats) {
    if (!stats || typeof stats !== 'object') return;
    if (typeof stats.results === 'number') liveStats.results = stats.results;
    if (typeof stats.shares === 'number') liveStats.shares = stats.shares;
    if (typeof stats.waitlistClicks === 'number') liveStats.waitlistClicks = stats.waitlistClicks;
    if (typeof stats.waitlistSignups === 'number') liveStats.waitlistSignups = stats.waitlistSignups;

    if (el.liveResultsCount) el.liveResultsCount.textContent = liveStats.results.toLocaleString();
    if (el.liveSharesCount) el.liveSharesCount.textContent = liveStats.shares.toLocaleString();
    if (el.liveWaitlistCount) el.liveWaitlistCount.textContent = liveStats.waitlistClicks.toLocaleString();
  }

  async function fetchLiveStats() {
    try {
      const res = await fetch('/api/stats', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok) applyLiveStats(data);
    } catch {
      // Ignore if offline or opened directly via file://
    }
  }

  async function trackEvent(event, extra = {}) {
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, team: TEAM_TAG, ...extra }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok && data.stats) applyLiveStats(data.stats);
    } catch {
      // Ignore network errors
    }
  }

  async function submitWaitlistToServer(name, email, meta) {
    const res = await fetch('/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        gameId: meta.gameId || 'jam',
        score: meta.score || 0,
        hop: meta.hop || 1,
        team: TEAM_TAG,
      }),
    });
    if (!res.ok) throw new Error('Waitlist request failed');
    const data = await res.json();
    if (data && data.stats) applyLiveStats(data.stats);
    return {
      position: data.position || 1,
      alreadyJoined: Boolean(data.alreadyJoined),
    };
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
    linkedinShareBtn: document.getElementById('linkedinShareBtn'),
    shareCardBtn: document.getElementById('shareCardBtn'),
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
    liveResultsCount: document.getElementById('liveResultsCount'),
    liveSharesCount: document.getElementById('liveSharesCount'),
    liveWaitlistCount: document.getElementById('liveWaitlistCount'),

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
      trackEvent('result', { gameId: result.gameId, score: result.score });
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

  function generateShareCardBlob() {
    return new Promise((resolve) => {
      const card = document.createElement('canvas');
      card.width = 1200;
      card.height = 630;
      const ctx = card.getContext('2d');
      const meta = CATALOG[activeGameId] || { title: 'JAM DROP' };
      const myName = el.playerNameInput.value.trim() || `Player ${currentHop}`;

      // Background (Strawberry, White & Marmalade)
      const bg = ctx.createLinearGradient(0, 0, 1200, 630);
      bg.addColorStop(0, '#701037');
      bg.addColorStop(0.55, '#9d174d');
      bg.addColorStop(1, '#be185d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1200, 630);

      // Glows
      ctx.fillStyle = 'rgba(255, 140, 26, 0.25)';
      ctx.beginPath();
      ctx.arc(160, 110, 220, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.arc(1050, 520, 240, 0, Math.PI * 2);
      ctx.fill();

      // Brand + team-arceus pill
      ctx.font = '700 36px "Space Grotesk", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('jammie', 64, 88);
      const jw = ctx.measureText('jammie').width;
      ctx.fillStyle = '#ffb347';
      ctx.fillText('.ai', 64 + jw, 88);

      ctx.fillStyle = 'rgba(255, 140, 26, 0.22)';
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(810, 48, 326, 48, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`TEAM-ARCEUS · RELAY ${currentHop}/4`, 973, 79);

      // Main score
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffb347';
      ctx.font = '700 26px "JetBrains Mono", monospace';
      ctx.fillText(meta.title, 64, 195);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 84px "Space Grotesk", sans-serif';
      ctx.fillText(`${lastRoundResult.score.toLocaleString()} PTS`, 64, 292);

      ctx.fillStyle = '#ffe8ef';
      ctx.font = '500 30px "Inter", sans-serif';
      ctx.fillText(`${myName} · Best Combo x${lastRoundResult.bestCombo} · ${meta.extraLabel}: ${lastRoundResult.extraCount}`, 64, 355);

      // Footer bar
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      ctx.moveTo(64, 495);
      ctx.lineTo(1136, 495);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '600 26px "Inter", sans-serif';
      ctx.fillText('Result in <30s · No sign-up first · Beat my score!', 64, 558);

      const btnGrad = ctx.createLinearGradient(890, 520, 1136, 576);
      btnGrad.addColorStop(0, '#e11d48');
      btnGrad.addColorStop(1, '#ff8c1a');
      ctx.fillStyle = btnGrad;
      ctx.beginPath();
      ctx.roundRect(890, 520, 246, 56, 14);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▶ Play Now', 1013, 556);

      card.toBlob((blob) => resolve(blob), 'image/png');
    });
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
      el.shareInstruction.innerHTML = `4-friend chain complete! Share your final <strong>${meta.title}</strong> score on WhatsApp or LinkedIn:`;
      el.sharePanel.classList.remove('hidden');
      el.overlayFooterActions.classList.add('hidden');
      renderRelayTracker(true);
      revealWaitlistPanel(true);
    }

    el.resultOverlay.classList.remove('hidden');
  }

  function revealWaitlistPanel(isChainComplete = false) {
    if (!isChainComplete) {
      el.sharePanel.classList.add('hidden');
    }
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
    trackEvent('share', { channel: 'copy', gameId: activeGameId });
    if (currentHop < MAX_HOPS) scheduleWaitlistPrompt();
  });

  el.whatsappShareBtn.addEventListener('click', () => {
    const url = buildNextHopUrl();
    const meta = CATALOG[activeGameId] || { title: 'Arcade Relay' };
    const myName = el.playerNameInput.value.trim() || `Player ${currentHop}`;
    const text = `${myName} just scored ${lastRoundResult.score.toLocaleString()} pts in ${meta.title}! You're Player #${currentHop + 1} in our 4-friend chain — beat this score and pass it on: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    el.shareFeedback.textContent = `Opened WhatsApp for Friend #${currentHop + 1}!`;
    el.shareFeedback.classList.remove('hidden');
    trackEvent('share', { channel: 'whatsapp', gameId: activeGameId });
    if (currentHop < MAX_HOPS) scheduleWaitlistPrompt();
  });

  el.linkedinShareBtn.addEventListener('click', () => {
    const url = buildNextHopUrl();
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, '_blank', 'noopener');
    el.shareFeedback.textContent = 'Opened LinkedIn to share your challenge card!';
    el.shareFeedback.classList.remove('hidden');
    trackEvent('share', { channel: 'linkedin', gameId: activeGameId });
    if (currentHop < MAX_HOPS) scheduleWaitlistPrompt();
  });

  el.shareCardBtn.addEventListener('click', async () => {
    const blob = await generateShareCardBlob();
    if (!blob) return;
    const file = new File([blob], `jammie-${TEAM_TAG}-${activeGameId}.png`, { type: 'image/png' });
    const url = buildNextHopUrl();

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: `My ${CATALOG[activeGameId]?.title || 'Arcade'} Score | jammie.ai`,
          text: `Beat my score of ${lastRoundResult.score.toLocaleString()} pts! (${TEAM_TAG})`,
          url,
          files: [file],
        });
        el.shareFeedback.textContent = 'Shared your feed card!';
        el.shareFeedback.classList.remove('hidden');
        trackEvent('share', { channel: 'card_native', gameId: activeGameId });
        if (currentHop < MAX_HOPS) scheduleWaitlistPrompt();
        return;
      } catch {
        // Fallback to download if user cancels native share
      }
    }

    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `jammie-${TEAM_TAG}-${activeGameId}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);

    el.shareFeedback.textContent = 'Share card downloaded! Post it to your feed.';
    el.shareFeedback.classList.remove('hidden');
    trackEvent('share', { channel: 'card_download', gameId: activeGameId });
    if (currentHop < MAX_HOPS) scheduleWaitlistPrompt();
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
      trackEvent('share', { channel: 'native', gameId: activeGameId });
      if (currentHop < MAX_HOPS) scheduleWaitlistPrompt();
    } catch {
      // User dismissed native share sheet
    }
  });

  el.previewNextHopBtn.addEventListener('click', () => {
    window.location.href = buildNextHopUrl();
  });

  el.goToWaitlistBtn.addEventListener('click', () => {
    if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
    trackEvent('waitlist_click', { source: 'post_game_link' });
    revealWaitlistPanel(false);
  });

  el.acceptWaitlistBtn.addEventListener('click', () => {
    trackEvent('waitlist_click', { source: 'post_game_accept' });
    el.waitlistChoiceBtns.classList.add('hidden');
    el.waitlistForm.classList.remove('hidden');
    if (el.playerNameInput.value.trim() && !el.wlNameInput.value) {
      el.wlNameInput.value = el.playerNameInput.value.trim();
    }
    el.wlNameInput.focus();
  });

  el.waitlistForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el.wlNameInput.value.trim();
    const email = el.wlEmailInput.value.trim();
    if (!name || !email) return;

    try {
      const { position, alreadyJoined } = await submitWaitlistToServer(name, email, {
        gameId: activeGameId,
        score: lastRoundResult.score,
        hop: currentHop,
      });
      el.waitlistForm.classList.add('hidden');
      el.waitlistSuccessText.textContent = alreadyJoined
        ? `Welcome back, ${name}! You're already #${position} on the jammie.ai waitlist (${TEAM_TAG}).`
        : `Welcome, ${name}! You're #${position} on the jammie.ai early-access waitlist (${TEAM_TAG}).`;
      el.waitlistSuccess.classList.remove('hidden');
    } catch {
      el.waitlistForm.classList.add('hidden');
      el.waitlistSuccessText.textContent = `Thanks, ${name}! Your spot for ${TEAM_TAG} is saved.`;
      el.waitlistSuccess.classList.remove('hidden');
    }
  });

  el.startFreshChainBtn.addEventListener('click', () => {
    window.location.href = window.location.href.split('?')[0].split('#')[0];
  });

  // --- Quick Waitlist Modal ---
  function openQuickModal() {
    trackEvent('waitlist_click', { source: 'quick_modal' });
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

  document.querySelectorAll('.jammie-waitlist-ext, .promo-pill, .promo-brand-link, .brand').forEach((link) => {
    link.addEventListener('click', () => {
      trackEvent('waitlist_click', { source: 'external_badge' });
    });
  });

  el.quickWaitlistForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el.quickWlName.value.trim();
    const email = el.quickWlEmail.value.trim();
    if (!name || !email) return;

    try {
      const { position, alreadyJoined } = await submitWaitlistToServer(name, email, {
        gameId: activeGameId,
        score: lastRoundResult.score,
        hop: currentHop,
      });
      el.quickWaitlistForm.classList.add('hidden');
      el.quickWaitlistSuccessMsg.textContent = alreadyJoined
        ? `Welcome back, ${name}! You're #${position} on the jammie.ai waitlist (${TEAM_TAG}).`
        : `Awesome, ${name}! You're #${position} on the jammie.ai waitlist (${TEAM_TAG}).`;
      el.quickWaitlistSuccess.classList.remove('hidden');
    } catch {
      el.quickWaitlistForm.classList.add('hidden');
      el.quickWaitlistSuccessMsg.textContent = `Awesome, ${name}! Your spot for ${TEAM_TAG} is noted.`;
      el.quickWaitlistSuccess.classList.remove('hidden');
    }
  });

  selectGame(activeGameId, true);
  renderInitialChainBanner();
  fetchLiveStats();
})();
