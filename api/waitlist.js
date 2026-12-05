const { addWaitlistEntry, incrementCounter } = require('./_store');
const { TEAM_TAG } = require('./_chain');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const name = String(body.name || '').trim().slice(0, 60);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 120);

    if (!name || !email || !email.includes('@')) {
      return res.status(400).json({ ok: false, error: 'Valid name and email are required' });
    }

    // Count this waitlist interaction & persist entry
    await incrementCounter('waitlist_click');

    const record = {
      name,
      email,
      gameId: String(body.gameId || 'jam').slice(0, 24),
      score: Math.max(0, Math.round(Number(body.score || 0))),
      hop: Math.min(4, Math.max(1, Math.round(Number(body.hop || 1)))),
      team: TEAM_TAG,
      joinedAt: new Date().toISOString(),
    };

    const result = await addWaitlistEntry(record);

    // Optional upstream forwarding using server-only API key
    const webhookUrl = process.env.JAMMIE_WAITLIST_WEBHOOK_URL;
    const apiKey = process.env.JAMMIE_API_KEY;
    if (webhookUrl) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify(record),
      }).catch(() => {});
    }

    return res.status(200).json({
      ok: true,
      position: result.position,
      alreadyJoined: result.alreadyJoined,
      team: TEAM_TAG,
      stats: result.stats,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to save waitlist entry' });
  }
};
