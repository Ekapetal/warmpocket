// Send a real 0.25 GNOT gift to a specific address so the recipient can test claiming.
// The private key is read at runtime and never printed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GnoJSONRPCProvider, GnoWallet } from '@gnolang/gno-js-client';
import { TransactionEndpoint } from '@gnolang/tm2-js-client';

const RECIPIENT = process.argv[2] || 'g1mm2hly28c4hej6trj9xcum2jqju8hgw5as5p7e';
const AMOUNT_UGNOT = Number(process.argv[3] || 250000);
const CODE = process.argv[4] || 'claimtest025';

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
const maxDeposit = new Map([['ugnot', AMOUNT_UGNOT + 1000000]]);
const endpoint = TransactionEndpoint.BROADCAST_TX_COMMIT;

const funds = new Map([['ugnot', AMOUNT_UGNOT]]);
const res = await wallet.callMethod(
  PKG_PATH,
  'CreateInstant',
  [
    CODE,
    'Test gift',
    'community',
    RECIPIENT,
    String(AMOUNT_UGNOT),
  ],
  endpoint,
  funds,
  maxDeposit,
  fee
);

console.log('sender   :', me);
console.log('recipient:', RECIPIENT);
console.log('amount   :', (AMOUNT_UGNOT / 1000000).toFixed(2), 'GNOT');
console.log('code     :', CODE);
console.log('tx hash  :', res.hash);
console.log('claim URL: http://127.0.0.1:8777/index.html?c=' + CODE);
