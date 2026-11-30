import {cpSync,mkdirSync,writeFileSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildDossier} from './vendor/makefun-game.ts';

const root=fileURLToPath(new URL('.',import.meta.url));
const output=resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
mkdirSync(output,{recursive:true});
for(const dir of ['game','screenshots']) cpSync(join(root,dir),join(output,dir),{recursive:true});
const dossier=buildDossier(output,{text_max_bytes:163840,screenshots:{max:4,max_bytes:262144},game_max_files:993,game_max_bytes:50331648,game_path_max_bytes:1000});
writeFileSync(join(output,'dossier.json'),dossier);
console.log(`dossier.json: ${statSync(join(output,'dossier.json')).size} bytes`);
