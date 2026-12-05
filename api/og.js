import { ImageResponse } from '@vercel/og';

export const config = {
  runtime: 'edge',
};

const GAME_TITLES = {
  jam: 'JAM DROP',
  circuit: 'CIRCUIT',
  blocks: 'BLOCKS',
  ladder: 'LADDER',
  target: 'TARGET',
};

function decodeChain(token) {
  if (!token) return { gameId: 'jam', players: [] };
  try {
    const pad = token.length % 4 === 0 ? '' : '='.repeat(4 - (token.length % 4));
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    const gameId = parsed && GAME_TITLES[parsed.g] ? parsed.g : 'jam';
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

function el(type, style, children) {
  return {
    type,
    key: null,
    props: { style, children },
  };
}

export default function handler(req) {
  const { searchParams } = new URL(req.url);
  const { gameId, players } = decodeChain(searchParams.get('c'));
  const queryGame = searchParams.get('game');
  const activeGame = GAME_TITLES[queryGame] ? queryGame : gameId;
  const gameTitle = GAME_TITLES[activeGame] || 'JAM DROP';
  const lastPlayer = players.length > 0 ? players[players.length - 1] : null;
  const hop = Math.min(4, players.length + 1);

  const headline = lastPlayer
    ? `${lastPlayer.n} scored ${lastPlayer.s.toLocaleString()} pts!`
    : '30-Second Arcade Relay';

  const subline = lastPlayer
    ? `Player ${hop} of 4 — Tap to beat their ${gameTitle} score`
    : 'Play 5 mini-games in 30s & challenge 3 friends — no sign-up first';

  const tree = el(
    'div',
    {
      width: '1200px',
      height: '630px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '54px 64px',
      background: 'linear-gradient(135deg, #080810 0%, #15142d 55%, #1c1030 100%)',
      color: '#f4f4fb',
      fontFamily: 'sans-serif',
    },
    [
      // Top row: jammie.ai + team-arceus badge
      el(
        'div',
        {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
        },
        [
          el(
            'div',
            {
              display: 'flex',
              alignItems: 'center',
              fontSize: '34px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
            },
            [
              el('span', { color: '#ffffff' }, 'jammie'),
              el('span', { color: '#22d3ee' }, '.ai'),
            ]
          ),
          el(
            'div',
            {
              display: 'flex',
              alignItems: 'center',
              padding: '10px 22px',
              borderRadius: '999px',
              background: 'rgba(34, 211, 238, 0.14)',
              border: '2px solid rgba(34, 211, 238, 0.45)',
              color: '#22d3ee',
              fontSize: '22px',
              fontWeight: 700,
            },
            `TEAM: TEAM-ARCEUS · RELAY ${hop}/4`
          ),
        ]
      ),

      // Center hero
      el(
        'div',
        {
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        },
        [
          el(
            'div',
            {
              fontSize: '26px',
              fontWeight: 700,
              color: '#ff4d8d',
              letterSpacing: '0.12em',
            },
            gameTitle
          ),
          el(
            'div',
            {
              fontSize: '68px',
              fontWeight: 800,
              lineHeight: 1.08,
              color: '#ffffff',
            },
            headline
          ),
          el(
            'div',
            {
              fontSize: '30px',
              color: '#a1a6c2',
              lineHeight: 1.35,
            },
            subline
          ),
        ]
      ),

      // Footer bar
      el(
        'div',
        {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: '1px solid rgba(255,255,255,0.14)',
          paddingTop: '24px',
          fontSize: '24px',
          color: '#a1a6c2',
        },
        [
          el('span', {}, 'Lands straight on the toy · Result in <30s'),
          el(
            'span',
            {
              padding: '10px 24px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #8b5cf6, #ff4d8d)',
              color: '#ffffff',
              fontWeight: 700,
            },
            '▶ Play Now'
          ),
        ]
      ),
    ]
  );

  return new ImageResponse(tree, {
    width: 1200,
    height: 630,
  });
}
