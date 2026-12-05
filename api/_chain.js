const TEAM_TAG = 'team-arceus';

const GAME_META = {
  jam: {
    id: 'jam',
    title: 'Jam Drop',
    tagline: 'Catch glowing Jam Notes, dodge Static Glitches, and beat the 30s score!',
  },
  circuit: {
    id: 'circuit',
    title: 'Circuit',
    tagline: 'Rotate glowing wires to link Source to Core in 30 seconds!',
  },
  blocks: {
    id: 'blocks',
    title: 'Blocks',
    tagline: 'Smash neon blocks before the 30-second clock runs out!',
  },
  ladder: {
    id: 'ladder',
    title: 'Ladder',
    tagline: 'Climb 4 floors, grab Stars & Notes, and dodge Sparks in 30s!',
  },
  target: {
    id: 'target',
    title: 'Target',
    tagline: 'Hit shrinking bullseyes and avoid decoys in a 30s aim blitz!',
  },
};

function decodeChainToken(token) {
  if (!token || typeof token !== 'string') return { gameId: 'jam', players: [] };
  try {
    const pad = token.length % 4 === 0 ? '' : '='.repeat(4 - (token.length % 4));
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));

    const gameId = parsed && typeof parsed.g === 'string' && GAME_META[parsed.g] ? parsed.g : 'jam';
    const rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.p) ? parsed.p : [];
    const players = rawList
      .filter((item) => item && typeof item.s === 'number')
      .slice(0, 3)
      .map((item, idx) => ({
        n: String(item.n || `Player ${idx + 1}`).slice(0, 20),
        s: Math.max(0, Math.round(item.s)),
      }));

    return { gameId, players };
  } catch {
    return { gameId: 'jam', players: [] };
  }
}

module.exports = {
  TEAM_TAG,
  GAME_META,
  decodeChainToken,
};
