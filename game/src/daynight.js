export function isNight(time){return time>=90}
export function daylightFactor(time){return time<90?1:0}
export function advanceDayNight(w,dt){w.time+=dt;if(w.time>=135){w.time-=135;w.day++;w.nightSpawnTimer=0;if(w.day>5){w.screen='win';}}}
