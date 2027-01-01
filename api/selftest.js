// Temporary: lets whoever holds the code ask test questions. Removed after use.
const crypto = require('crypto'), ai = require('./ai.js');
module.exports = async (req, res) => {
  if (crypto.createHash('sha256').update(String(req.headers['x-test'] || '')).digest('hex') !== 'ff788271240be8c48ac25381d3e60e87dae68913b72c393ff7b29a755614d00e') return res.status(404).end();
  const b = req.body || {}; res.setHeader('cache-control', 'no-store'); res.status(200).json(await ai.ask(b.kind, b.data));
};
