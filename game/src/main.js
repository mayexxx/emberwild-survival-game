import {createWorld,stepWorld} from './world.js';
import {createInput} from './input.js';
import {playerAttack} from './gather.js';
import {buildAt,cookAllMeat,eatFood,sleepAtTent,upgradeAxe} from './craft.js';
import {slots} from './inventory.js';
import {render} from './render.js';
import {stageShot} from './shots.js';
import {playSound} from './audio.js';
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),input=createInput(canvas),params=new URLSearchParams(location.search);let world=createWorld(Number(params.get('seed'))||1),menu='',last=0,acc=0;const shot=params.get('shot');if(shot)stageShot(shot,world);
function tick(){if(input.take('Enter')&&world.screen==='title')world.screen='play';if(input.take('KeyR')){world=createWorld(Number(params.get('seed'))||1);menu=''}if(input.take('KeyP'))world.screen=world.screen==='play'?'pause':world.screen==='pause'?'play':world.screen;if(input.take('KeyB'))menu=menu==='build'?'':'build';if(input.take('Tab'))menu=menu==='pack'?'':'pack';if(world.screen==='play'){for(let i=1;i<=8;i++)if(input.take('Digit'+i)){if(menu==='build'&&i<=6){const kind=['campfire','wall','spikes','tent','workbench','torch'][i-1];buildAt(world,kind,world.player.x+65,world.player.y+45);menu=''}else world.selected=i-1}if(input.take('KeyF'))eatFood(world,slots[world.selected])||eatFood(world,'cooked')||eatFood(world,'berry')||eatFood(world,'mushroom')||eatFood(world,'meat');if(input.take('KeyE')){cookAllMeat(world);sleepAtTent(world);upgradeAxe(world)}const v={moveX:(input.keys.has('KeyD')?1:0)-(input.keys.has('KeyA')?1:0),moveY:(input.keys.has('KeyS')?1:0)-(input.keys.has('KeyW')?1:0)};if(input.mouse.down&&!menu&&playerAttack(world,input.mouse.x+world.player.x-640,input.mouse.y+world.player.y-350))playSound('hit');stepWorld(world,v,1/60)}}
function frame(t){if(!last)last=t;acc+=Math.min(.1,(t-last)/1000);last=t;while(acc>=1/60){if(!shot)tick();acc-=1/60}render(ctx,world,{menu});if(shot)window.__shotReady=true;requestAnimationFrame(frame)}requestAnimationFrame(frame);
