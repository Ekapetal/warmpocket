/**
 * A tiny local bridge that exposes the Adena-style wallet API over HTTP.
 *
 * The web app only talks to `window.adena` (GetAccount / AddEstablish /
 * DoContract). For an unattended demo recording we inject a shim in the page
 * that forwards those calls here; this server signs and broadcasts REAL
 * transactions to the Gno.land testnet with the local key.
 *
 * The key never leaves this process and is never returned to the browser.
 */
import http from 'node:http';
import { callMethod, qeval, balance, PKG, RPC } from './gno-client.mjs';

const PORT = Number(process.env.BRIDGE_PORT || 8788);
const DEPLOYER = 'g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe';

const json = (res, code, obj) => {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  });
  res.end(body);
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  const url = new URL(req.url, `http://localhost:${PORT}`);

  try {
    if (url.pathname === '/health') {
      return json(res, 200, { ok: true, pkg: PKG, rpc: RPC });
    }

    if (url.pathname === '/account') {
      const bal = await balance(DEPLOYER);
      return json(res, 200, {
        code: 0,
        status: 'ok',
        data: {
          address: DEPLOYER,
          coins: String(bal),
          chainId: 'onyx-1',
          sequence: 0,
          publicKey: null,
          bech32: DEPLOYER,
        },
      });
    }

    if (url.pathname === '/establish') {
      return json(res, 200, {
        code: 0,
        status: 'ok',
        type: 'CONNECTION_SUCCESS',
        message: 'connection established',
        data: {},
      });
    }

    if (url.pathname === '/do-contract' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const payload = JSON.parse(raw || '{}');

      // Accept any of the wrapper shapes the web app may send.
      const msg =
        payload?.messages?.[0] ??
        payload?.tx?.messages?.[0] ??
        payload?.msgs?.[0] ??
        payload?.[0];
      if (!msg) return json(res, 400, { code: 1, message: 'no message in request' });

      const v = msg.value || msg;
      const func = v.func;
      const args = (v.args || []).map((a) => String(a));

      // Parse "123ugnot" into a number of ugnot.
      const sendRaw = String(v.send || '');
      const sendUgnot = sendRaw ? Number(sendRaw.replace(/[^0-9.]/g, '')) || 0 : 0;

      const funds = new Map();
      if (sendUgnot > 0) funds.set('ugnot', sendUgnot);

      console.log(`[bridge] ${func}(${args.join(', ')}) send=${sendUgnot}`);

      try {
        const result = await callMethod(func, args, { funds, pkg: v.pkg_path || PKG });
        console.log(`[bridge] tx ok ${result.hash}`);
        return json(res, 200, {
          code: 0,
          status: 'ok',
          txhash: result.hash,
          hash: result.hash,
          data: { txhash: result.hash },
        });
      } catch (e) {
        const message = String((e && e.message) || e);
        console.log(`[bridge] tx failed: ${message.slice(0, 200)}`);
        // Surface a wallet-like rejection so the app's error path renders.
        return json(res, 200, { code: 1, status: 'error', message: message.slice(0, 300) });
      }
    }

    if (url.pathname === '/qeval') {
      const expr = url.searchParams.get('expr') || '';
      const value = await qeval(expr);
      return json(res, 200, { code: 0, value });
    }

    return json(res, 404, { code: 1, message: 'not found' });
  } catch (e) {
    return json(res, 500, { code: 1, message: String((e && e.message) || e) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[bridge] wallet bridge on http://127.0.0.1:${PORT}`);
});
