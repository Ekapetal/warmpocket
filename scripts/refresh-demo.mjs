// Refresh the demo data: cancel the legacy Chinese-titled plan and create an
// English-titled recurring plan that is claimable right away.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GnoJSONRPCProvider, GnoWallet } from '@gnolang/gno-js-client';
import { TransactionEndpoint } from '@gnolang/tm2-js-client';

const here = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(here, '..', '..');
const note = fs.readFileSync(path.join(workspace, 'Adena wallet 4585907@qq.com.txt'), 'utf8');
const match = note.match(/private\s*key:\s*([0-9a-fA-F]{64})/i);
if (!match) throw new Error('Private key not found');

const PKG_PATH = 'gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocketen';
const RPC = 'https://rpc.onyx.testnets.gno.land:443';
const provider = await GnoJSONRPCProvider.create(RPC);
const wallet = await GnoWallet.fromPrivateKey(new Uint8Array(Buffer.from(match[1], 'hex')));
wallet.connect(provider);
const me = await wallet.getAddress();

const fee = { gas_wanted: 10000000n, gas_fee: '10000ugnot' };
const endpoint = TransactionEndpoint.BROADCAST_TX_COMMIT;

async function call(func, args, ugnot = 0) {
  const funds = new Map([['ugnot', ugnot]]);
  const maxDeposit = new Map([['ugnot', ugnot + 1000000]]);
  const res = await wallet.callMethod(PKG_PATH, func, args, endpoint, funds, maxDeposit, fee);
  console.log(func, '=>', res.deliver_tx?.ResponseBase?.Log || 'ok', res.hash);
  return res;
}

// 1. Refund and retire the legacy Chinese-titled plan.
await call('Cancel', ['G2'], 0);

// 2. English-titled recurring plan, claimable from the first moment.
await call('CreatePlan', [
  'growth2026en',
  'Growth fund｜Every step, with someone beside you',
  'kids',
  'g1mm2hly28c4hej6trj9xcum2jqju8hgw5as5p7e',
  '500000',
  '1',
  '6',
  String(Math.floor(Date.now() / 1000)),
], 3000000);

console.log('sender:', me);
console.log('claim URL: http://127.0.0.1:8777/index.html?c=growth2026en');
