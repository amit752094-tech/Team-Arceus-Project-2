const { getStats } = require('./_store');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const stats = await getStats();
    return res.status(200).json({ ok: true, ...stats });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to load stats' });
  }
};
