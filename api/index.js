const fs = require('fs');
const path = require('path');
const { GAME_META, TEAM_TAG, decodeChainToken } = require('./_chain');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function replaceMetaContent(html, attr, key, value) {
  const safe = escapeHtml(value);
  const regex = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")([^"]*)(")`, 'i');
  return html.replace(regex, `$1${safe}$3`);
}

module.exports = function handler(req, res) {
  const htmlPath = path.join(process.cwd(), 'index.html');
  let html = fs.readFileSync(htmlPath, 'utf8');

  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  const origin = `${proto}://${host}`;

  const urlObj = new URL(req.url || '/', origin);
  const cToken = urlObj.searchParams.get('c') || '';
  const queryGame = urlObj.searchParams.get('game') || '';

  const decoded = decodeChainToken(cToken);
  const activeGameId = cToken
    ? decoded.gameId
    : (GAME_META[queryGame] ? queryGame : 'jam');
  const meta = GAME_META[activeGameId] || GAME_META.jam;

  const lastPlayer = decoded.players.length > 0 ? decoded.players[decoded.players.length - 1] : null;
  const hop = Math.min(4, decoded.players.length + 1);

  const ogTitle = lastPlayer
    ? `${lastPlayer.n} scored ${lastPlayer.s.toLocaleString()} pts in ${meta.title}! Beat them | jammie.ai`
    : `Arcade Relay: ${meta.title} — 30s Challenge | jammie.ai`;

  const ogDescription = lastPlayer
    ? `You're Player ${hop} of 4 in our ${meta.title} relay (${TEAM_TAG}). Tap to play in under 30 seconds — no sign-up first!`
    : `${meta.tagline} Play in under 30 seconds, share with friends, and join jammie.ai (${TEAM_TAG}).`;

  const ogImageParams = new URLSearchParams();
  if (cToken) ogImageParams.set('c', cToken);
  else if (queryGame) ogImageParams.set('game', activeGameId);
  const ogImage = `${origin}/api/og${ogImageParams.toString() ? `?${ogImageParams.toString()}` : ''}`;
  const ogUrl = `${origin}${urlObj.search}`;

  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(ogTitle)}</title>`);
  html = replaceMetaContent(html, 'name', 'description', ogDescription);
  html = replaceMetaContent(html, 'property', 'og:title', ogTitle);
  html = replaceMetaContent(html, 'property', 'og:description', ogDescription);
  html = replaceMetaContent(html, 'property', 'og:image', ogImage);
  html = replaceMetaContent(html, 'property', 'og:url', ogUrl);
  html = replaceMetaContent(html, 'name', 'twitter:title', ogTitle);
  html = replaceMetaContent(html, 'name', 'twitter:description', ogDescription);
  html = replaceMetaContent(html, 'name', 'twitter:image', ogImage);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  return res.status(200).send(html);
};
