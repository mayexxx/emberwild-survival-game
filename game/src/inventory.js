import {PACK} from './config.js';
export const slots=['wood','stone','berry','mushroom','meat','cooked','pelt','torch'];
export function packCount(inv){return Object.values(inv).reduce((a,b)=>a+b,0)}
export function isPackFull(inv){return packCount(inv)>=PACK}
export function addItem(inv,kind,n){const amount=Math.max(0,Math.min(n,PACK-packCount(inv)));inv[kind]=(inv[kind]||0)+amount;return amount}
