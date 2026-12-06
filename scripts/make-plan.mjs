// Create a fresh, immediately claimable recurring plan for testing.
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

const CODE = process.argv[2] || 'growth2026en2';
const RECIPIENT = process.argv[3] || 'g1mm2hly28c4hej6trj9xcum2jqju8hgw5as5p7e';
const AMOUNT = 500000;      // 0.5 GNOT per installment
const INSTALLMENTS = 6;

const PKG_PATH = 'gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocketen';
const RPC = 'https://rpc.onyx.testnets.gno.land:443';
const provider = await GnoJSONRPCProvider.create(RPC);
const wallet = await GnoWallet.fromPrivateKey(new Uint8Array(Buffer.from(match[1], 'hex')));
wallet.connect(provider);

const fee = { gas_wanted: 10000000n, gas_fee: '10000ugnot' };
const funds = new Map([['ugnot', AMOUNT * INSTALLMENTS]]);
const maxDeposit = new Map([['ugnot', AMOUNT * INSTALLMENTS + 1000000]]);

const res = await wallet.callMethod(
  PKG_PATH,
  'CreatePlan',
  [
    CODE,
    'Growth fund｜Every step, with someone beside you',
    'kids',
    RECIPIENT,
    String(AMOUNT),
    '1',
    String(INSTALLMENTS),
    String(Math.floor(Date.now() / 1000)),
  ],
  TransactionEndpoint.BROADCAST_TX_COMMIT,
  funds,
  maxDeposit,
  fee
);

console.log('code    :', CODE);
console.log('tx hash :', res.hash);
console.log('claim   : http://127.0.0.1:8777/index.html?c=' + CODE);
