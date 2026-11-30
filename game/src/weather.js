export function updateWeather(w,dt){w.weatherTimer-=dt;if(w.weatherTimer<=0){w.weather=['sun','rain','fog'][Math.floor(w.rand()*3)];w.weatherTimer=40+w.rand()*35}w.rain=(w.rain+dt*360)%720}
