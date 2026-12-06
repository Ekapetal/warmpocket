// Seed the deployed realm with two real transactions for the demo video.
// The private key is read at runtime and never printed.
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
const maxDeposit = new Map([['ugnot', 2000000]]);
const endpoint = TransactionEndpoint.BROADCAST_TX_COMMIT;

async function call(func, args, ugnot = 0) {
  const funds = new Map([['ugnot', ugnot]]);
  const res = await wallet.callMethod(PKG_PATH, func, args, endpoint, funds, maxDeposit, fee);
  console.log(func, '=>', res.deliver_tx?.ResponseBase?.Log || 'ok', res.hash);
  return res;
}

await call('CreateInstant', [
  'welcome2026',
  'Welcome to WarmPocket｜Your first on-chain gift',
  'community',
  '',
  '1000000',
], 1000000);

await call('CreatePlan', [
  'grow2026plan',
  'Growth fund｜Every step, with someone beside you',
  'kids',
  me,
  '500000',
  '1',
  '6',
  String(Math.floor(Date.now() / 1000)),
], 3000000);

await call('Claim', ['welcome2026'], 0);

console.log('Done. Sender/recipient:', me);
