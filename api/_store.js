const { TEAM_TAG } = require('./_chain');

const KEY_PREFIX = `jammie:${TEAM_TAG}`;
const COUNTERS_KEY = `${KEY_PREFIX}:counters`;
const WAITLIST_KEY = `${KEY_PREFIX}:waitlist`;

// Fallback in-memory store when KV / Upstash env vars are not configured yet
const memoryStore = globalThis.__jammieTeamArceusStore || {
  results: 0,
  shares: 0,
  waitlistClicks: 0,
  waitlistSignups: 0,
  waitlistEmails: [],
};
globalThis.__jammieTeamArceusStore = memoryStore;

function getKvConfig() {
  const url =
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.STORAGE_KV_REST_API_URL ||
    process.env.STORAGE_UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.STORAGE_KV_REST_API_TOKEN ||
    process.env.STORAGE_UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
}

async function kvPipeline(commands) {
  const kv = getKvConfig();
  if (!kv) return null;
  const res = await fetch(`${kv.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    throw new Error(`KV pipeline failed with status ${res.status}`);
  }
  return res.json();
}

function formatStats(raw, storage) {
  return {
    team: TEAM_TAG,
    results: Number(raw.results || 0),
    shares: Number(raw.shares || 0),
    waitlistClicks: Number(raw.waitlistClicks || 0),
    waitlistSignups: Number(raw.waitlistSignups || 0),
    storage,
  };
}

async function getStats() {
  const kv = getKvConfig();
  if (!kv) {
    return formatStats(memoryStore, 'memory');
  }

  try {
    const data = await kvPipeline([['HGETALL', COUNTERS_KEY]]);
    const arr = Array.isArray(data?.[0]?.result) ? data[0].result : [];
    const map = {};
    for (let i = 0; i < arr.length; i += 2) {
      map[arr[i]] = Number(arr[i + 1] || 0);
    }
    return formatStats(map, 'kv');
  } catch {
    return formatStats(memoryStore, 'memory');
  }
}

const EVENT_FIELD_MAP = {
  result: 'results',
  share: 'shares',
  waitlist_click: 'waitlistClicks',
  waitlist_signup: 'waitlistSignups',
};

async function incrementCounter(eventType) {
  const field = EVENT_FIELD_MAP[eventType];
  if (!field) {
    return getStats();
  }

  const kv = getKvConfig();
  if (!kv) {
    memoryStore[field] = (memoryStore[field] || 0) + 1;
    return formatStats(memoryStore, 'memory');
  }

  try {
    await kvPipeline([
      ['HINCRBY', COUNTERS_KEY, field, 1],
    ]);
    return getStats();
  } catch {
    memoryStore[field] = (memoryStore[field] || 0) + 1;
    return formatStats(memoryStore, 'memory');
  }
}

async function addWaitlistEntry(entry) {
  const cleanEmail = String(entry.email || '').trim().toLowerCase();
  const kv = getKvConfig();

  if (!kv) {
    const existingIdx = memoryStore.waitlistEmails.findIndex((e) => e === cleanEmail);
    if (existingIdx >= 0) {
      const stats = await getStats();
      return { position: existingIdx + 1, alreadyJoined: true, stats };
    }
    memoryStore.waitlistEmails.push(cleanEmail);
    memoryStore.waitlistSignups += 1;
    const stats = formatStats(memoryStore, 'memory');
    return { position: memoryStore.waitlistEmails.length, alreadyJoined: false, stats };
  }

  try {
    const check = await kvPipeline([
      ['SISMEMBER', `${WAITLIST_KEY}:emails`, cleanEmail],
      ['SCARD', `${WAITLIST_KEY}:emails`],
    ]);
    const alreadyJoined = Number(check?.[0]?.result || 0) === 1;
    const currentCount = Number(check?.[1]?.result || 0);

    if (alreadyJoined) {
      const stats = await getStats();
      return { position: Math.max(1, currentCount), alreadyJoined: true, stats };
    }

    await kvPipeline([
      ['SADD', `${WAITLIST_KEY}:emails`, cleanEmail],
      ['RPUSH', `${WAITLIST_KEY}:entries`, JSON.stringify({ ...entry, email: cleanEmail, team: TEAM_TAG })],
      ['HINCRBY', COUNTERS_KEY, 'waitlistSignups', 1],
    ]);

    const stats = await getStats();
    return { position: currentCount + 1, alreadyJoined: false, stats };
  } catch {
    memoryStore.waitlistEmails.push(cleanEmail);
    memoryStore.waitlistSignups += 1;
    const stats = formatStats(memoryStore, 'memory');
    return { position: memoryStore.waitlistEmails.length, alreadyJoined: false, stats };
  }
}

module.exports = {
  getStats,
  incrementCounter,
  addWaitlistEntry,
};
