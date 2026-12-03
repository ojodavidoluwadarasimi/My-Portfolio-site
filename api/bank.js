/* Vercel function: POST /api/bank */
var handle = require('./_bank.js');
module.exports = function (req, res) {
  var r = handle(req.method, req.body, req.headers.origin, req.headers.host);
  Object.keys(r.headers).forEach(function (k) { res.setHeader(k, r.headers[k]); });
  res.status(r.status).send(JSON.stringify(r.body));
};
