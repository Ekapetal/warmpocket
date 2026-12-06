// Deploy the WarmPocket realm to the Gno.land testnet.
// The private key is read at runtime from the local wallet note and is never
// printed, logged, or copied into the repository.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GnoJSONRPCProvider, GnoWallet } from '@gnolang/gno-js-client';
import { TransactionEndpoint } from '@gnolang/tm2-js-client';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const workspace = path.resolve(root, '..');
const keyFile = path.join(workspace, 'Adena wallet 4585907@qq.com.txt');
const source = process.env.REALM_SRC || path.join(root, 'realm', 'warmpocket.gno');

const PKG_PATH = 'gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocketen';
const RPC = 'https://rpc.onyx.testnets.gno.land:443';

const note = fs.readFileSync(keyFile, 'utf8');
const match = note.match(/private\s*key:\s*([0-9a-fA-F]{64})/i);
if (!match) {
  throw new Error('Private key not found in the local wallet note');
}
const privateKey = new Uint8Array(Buffer.from(match[1], 'hex'));

const provider = await GnoJSONRPCProvider.create(RPC);
const wallet = await GnoWallet.fromPrivateKey(privateKey);
wallet.connect(provider);

const address = await wallet.getAddress();
console.log('Deployer:', address);
console.log('Balance :', await wallet.getBalance('ugnot'), 'ugnot');

const pkg = {
  name: 'warmpocketen',
  path: PKG_PATH,
  files: [
    { name: 'gnomod.toml', body: fs.readFileSync(path.join(path.dirname(source), 'gnomod.toml'), 'utf8') },
    { name: 'warmpocket.gno', body: fs.readFileSync(source, 'utf8') },
  ],
};

const fee = { gas_wanted: 30000000n, gas_fee: '30000ugnot' };
const maxDeposit = new Map([['ugnot', 5000000]]);

const result = await wallet.deployPackage(
  pkg,
  TransactionEndpoint.BROADCAST_TX_COMMIT,
  undefined,
  maxDeposit,
  fee,
);

console.log('Deployment result:', JSON.stringify(result, null, 2));
console.log('Realm URL: https://latest.testnets.gno.land/' + PKG_PATH.replace('gno.land', ''));
