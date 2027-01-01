// Temporary: lets whoever holds the code ask test questions. Removed after use.
const crypto = require('crypto'), ai = require('./ai.js');
module.exports = async (req, res) => {
  if (crypto.createHash('sha256').update(String(req.headers['x-test'] || '')).digest('hex') !== 'b7f6b7c295753522a9643f1de9957f789ae9dcdbac0c669f328c0d8e85d09471') return res.status(404).end();
  const at = Date.now(), b = req.body || {}, r = await ai.ask('ask', b.data, b.model, b.effort); res.setHeader('cache-control', 'no-store'); res.status(200).json({ ms: Date.now() - at, ...r });
};
