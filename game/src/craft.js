import {dist} from './fx.js';
import {addItem} from './inventory.js';
export const recipes={campfire:{wood:5,stone:4},wall:{wood:4},spikes:{wood:3,stone:1},tent:{wood:6,pelt:3},workbench:{wood:6,stone:2},torch:{wood:2}};
export function buildAt(w,kind,x,y){const cost=recipes[kind];if(!cost||dist(x,y,1920,1080)>650||Object.entries(cost).some(([k,n])=>(w.inventory[k]||0)<n))return null;for(const [k,n] of Object.entries(cost))w.inventory[k]-=n;if(kind==='torch'){addItem(w.inventory,'torch',1);w.stats.built++;return {kind,x,y}}const b={kind,x,y,hp:100};w.buildings.push(b);w.stats.built++;return b}
function nearby(w,kind,r=115){return w.buildings.some(b=>b.kind===kind&&dist(b.x,b.y,w.player.x,w.player.y)<r)}
export function cookAllMeat(w){if(!nearby(w,'campfire'))return 0;const n=w.inventory.meat;w.inventory.meat=0;w.inventory.cooked+=n;return n}
export function eatFood(w,kind){const values={berry:15,mushroom:12,meat:20,cooked:40};if(!values[kind]||!w.inventory[kind])return false;w.inventory[kind]--;w.player.hunger=Math.min(100,w.player.hunger+values[kind]);if(kind==='meat'&&w.rand()<.2)w.player.hp=Math.max(1,w.player.hp-10);return true}
export function sleepAtTent(w){if(!nearby(w,'tent')||w.time<90)return 'Find a tent at night';w.time=0;w.day++;w.player.hp=Math.min(100,w.player.hp+30);if(w.day>5)w.screen='win';return null}
export function upgradeAxe(w){if(!nearby(w,'workbench')||w.player.axeLevel>1||w.inventory.wood<2||w.inventory.stone<3)return 'Need a workbench, 2 wood and 3 stone';w.inventory.wood-=2;w.inventory.stone-=3;w.player.axeLevel=2;return null}
