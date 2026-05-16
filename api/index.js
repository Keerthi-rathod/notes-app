// Vercel serverless entry. The vercel.json rewrite sends every path here,
// and Express handles the routing inside the function.
const { createApp } = require('../src/app');

const app = createApp();

module.exports = (req, res) => app(req, res);
