const { incrementCounter } = require('./_store');

const ALLOWED_EVENTS = new Set(['result', 'share', 'waitlist_click', 'waitlist_signup']);

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const event = String(body.event || '');

    if (!ALLOWED_EVENTS.has(event)) {
      return res.status(400).json({ ok: false, error: 'Invalid event type' });
    }

    const stats = await incrementCounter(event);
    return res.status(200).json({ ok: true, stats });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to track event' });
  }
};
