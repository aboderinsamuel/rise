// Temporary: lets whoever holds the code ask test questions. Removed after use.
const crypto = require('crypto'), ai = require('./ai.js');
module.exports = async (req, res) => {
  if (crypto.createHash('sha256').update(String(req.headers['x-test'] || '')).digest('hex') !== '7f65a91a5e1c3aab87d8f1e23d8c623cbf04330cc5febd25d0d8d04e0f477541') return res.status(404).end();
  const b = req.body || {}; res.setHeader('cache-control', 'no-store'); res.status(200).json(await ai.ask(b.kind, b.data));
};
