// Procedural Web Audio powertrain. Each periodic wave spans a complete
// four-stroke cycle, so the pulse train can retain bank and cylinder color.
// The rotary table spans two eccentric-shaft turns with four exhaust pulses.
const presets={
  supra:[6,.17,.00235,1,.72,.31,.41,.26,.14,.16,.11,.08,.08,.09],
  r34:  [6,.19,.00162,1,.47,.67,.36,.31,.31,.24,.18,.21,.12,.08],
  rx7:  [4,.24,.00113,.74,.90,.44,.73,.32,.42,.22,.33,.25,.13,.14],
  ae86: [4,.16,.00137,.9,.56,.86,.31,.49,.29,.22,.19,.17,.12,.13],
  r35:  [6,.41,.00208,1,.39,.61,.41,.24,.19,.15,.17,.13,.09,.04]
}
function ignition(ctx,id){
  const [pulses,bank,path,...profile]=presets[id]
  const n=pulses*(profile.length+1),real=new Float32Array(n),imag=new Float32Array(n)
  profile.forEach((amp,i)=>{
    const k=pulses*(i+1),phi=-.22*(i+1)**.82
    real[k]=amp*Math.sin(phi)
    imag[k]=amp*Math.cos(phi)
    // Unequal runners and alternating bank response add sidebands around
    // each combustion order. Browser wavetable synthesis removes aliasing.
    real[k-pulses/2]+=bank*amp*.57
    real[k+pulses/2]-=bank*amp*.43
    imag[k-1]+=amp*.092
    imag[k+1]-=amp*.054
  })
  imag[pulses/2]+=.13*bank
  imag[2]+=.23
  return {wave:ctx.createPeriodicWave(real,imag),path}
}
const ramp=(param,value,t,lag=.038)=>param.setTargetAtTime(value,t,lag)
const unit=x=>Math.min(1,Math.max(0,x))
export class EngineAudio {
  constructor() {
    this.ctx=null
    this.muted=false
    this.lastGas=this.lastHit=this.lastBoost=this.lastFire=this.lastShift=this.lastValve=0
  }
  mute(enabled=true) {
    this.muted=enabled
    if(this.ctx) ramp(this.master.gain,enabled?0:.71,this.ctx.currentTime)
  }
  start() {
    if(this.ctx) {
      if(this.ctx.state==='suspended') this.ctx.resume()
      return
    }
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)return
    const ctx=this.ctx=new Audio()
    const gain=(dst,value=0)=>{
      const node=ctx.createGain()
      node.gain.value=value
      node.connect(dst)
      return node
    }
    const stereo=(dst,x)=>{
      if(!ctx.createStereoPanner)return dst
      const node=ctx.createStereoPanner()
      node.pan.value=x
      node.connect(dst)
      return node
    }
    const filter=(dst,type,f,q=.67)=>{
      const node=ctx.createBiquadFilter()
      node.type=type
      node.frequency.value=f
      node.Q.value=q
      node.connect(dst)
      return node
    }
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-12
    limiter.knee.value=11
    limiter.ratio.value=4
    limiter.attack.value=.003
    limiter.release.value=.14
    limiter.connect(ctx.destination)
    this.master=gain(limiter,this.muted?0:.71)
    const bus=this.bus=filter(this.master,'lowpass',14500)
    // Two asymmetric sets of early reflections and damped wall bounces.
    this.echo=gain(this.master)
    for(const side of [-1,1]){
      const wall=stereo(this.echo,.67*side)
      const delay=ctx.createDelay(.5)
      delay.delayTime.value=.131+side*.012
      const bounced=filter(gain(wall,.51),'lowpass',3200)
      delay.connect(bounced)
      bounced.connect(gain(delay,.39))
      bus.connect(delay)
      const tap=ctx.createDelay(.5)
      tap.delayTime.value=.049+side*.008
      tap.connect(gain(wall,.29))
      bus.connect(tap)
    }
    const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
    const d=noise.getChannelData(0)
    for(let i=0;i<d.length;i++) d[i]=2*Math.random()-1
    const layer=(type,f,q,dst=bus)=>{
      const volume=gain(dst),band=filter(volume,type,f,q)
      const src=ctx.createBufferSource()
      src.buffer=noise
      src.loop=true
      src.connect(band)
      src.start(0,Math.random()*4)
      return {level:volume.gain,f:band.frequency}
    }
    const tone=(type,dst=bus)=>{
      const v=gain(dst),osc=ctx.createOscillator()
      osc.type=type
      osc.connect(v)
      osc.start()
      return {level:v.gain,f:osc.frequency,osc}
    }
    // Saturate only the mechanical bus. Wind, tire and collision transients
    // keep their full bandwidth and share the final linked compressor.
    const exhaust=ctx.createWaveShaper()
    exhaust.curve=Float32Array.from({length:513},(_,i)=>.69*Math.tanh(2.06*(i/256-1)))
    exhaust.oversample='2x'
    exhaust.connect(bus)
    const tail=this.tail=ctx.createDelay(.05)
    exhaust.connect(tail)
    tail.connect(gain(stereo(bus,.24),.24))
    this.pipe=filter(exhaust,'lowpass',2100,.78)
    this.engine=tone('sine',this.pipe)
    this.vibration=tone('triangle',this.pipe)
    this.chamber=layer('bandpass',290,.84,this.pipe)
    this.intake=layer('bandpass',640,1.6,stereo(bus,-.19))
    this.outdoors=gain(bus)
    this.nextCall=.93
    this.wet=Array.from([-1,1],side=>{
      const wheel=stereo(bus,.54*side)
      const tree=stereo(this.outdoors,.81*side)
      return {
        leaves:layer('bandpass',1460,.73,tree),
        breeze:layer('lowpass',274,.65,tree),
        song:tone('sine',tree),
        patter:layer('highpass',3900,.61,tree),
        rain:layer('bandpass',2200,.55,wheel),
        wind:layer('lowpass',380,.5,wheel),
        tread:layer('bandpass',510,1.74,wheel),
        squeal:layer('bandpass',1210,7,wheel),
        chirp:tone('sine',wheel)
      }
    })
    this.whine=tone('sine')
    this.compressor=layer('highpass',5200,.64)
    this.flutter=layer('bandpass',3100,2.2,stereo(bus,.21))
    this.pop=layer('lowpass',1150,.9)
    this.impact=layer('lowpass',350,1.65)
    this.clack=layer('bandpass',580,.9)
    this.knock=tone('sine')
    this.knock.f.value=66
    ctx.resume()
  }
  // Short, uneven phrases with a fast descending trill. The outdoors bus
  // can be closed mid-phrase at a tunnel portal without clicks.
  bird(t){
    const {f,level}=this.wet[Math.random()<.5?0:1].song
    const pitch=1640+Math.random()*640
    const notes=Math.random()<.4?2:4
    for(let i=0;i<notes;i++){
      const at=t+i*.116+Math.random()*.023
      const duration=i===0?.106:.074
      const base=pitch*(1.16-i*.086)
      f.setValueAtTime(base*.87,at)
      f.exponentialRampToValueAtTime(base*1.24,at+duration*.32)
      f.exponentialRampToValueAtTime(base*.79,at+duration)
      level.setValueAtTime(0,at)
      level.linearRampToValueAtTime(.0085*.82**i,at+.014)
      level.exponentialRampToValueAtTime(.00001,at+duration)
    }
    this.nextCall=t+5.2+9*Math.random()
  }
  update(car,dt,insideTunnel=false,cockpit=false,rate=1,rain=0) {
    if(!this.ctx || this.ctx.state!=='running')return
    const t=this.ctx.currentTime
    const {id,rpm,redline,throttle:gas,boost,shift,tireSlip,impact,backfire}=car
    const speed=Math.abs(car.speed),n=rpm/redline
    if(this.id!==id){
      this.id=id
      const {wave,path}=ignition(this.ctx,id)
      this.tail.delayTime.value=path
      this.engine.osc.setPeriodicWave(wave)
      this.lastGas=this.lastHit=this.lastBoost=this.lastFire=this.lastShift=this.lastValve=0
      this.nextFlutter=0
      this.flutter.level.cancelScheduledValues(t)
      ramp(this.flutter.level,0,t,.01)
    }
    const rateScale=Math.sqrt(Math.max(.23,rate))
    const hz=rpm/60*rateScale*(1+.003*Math.sin(31*t)+(.004+.015*(1-n)**4)*Math.sin(t*12))
    const load=car.engineLoad??gas*(1-.88*shift)
    ramp(this.engine.f,hz*.5,t,.016)
    ramp(this.engine.level,.16+.14*n+.22*load,t,.024)
    ramp(this.vibration.f,hz*(id==='r35'?1.5:1),t,.019)
    ramp(this.vibration.level,.084+.072*load,t)
    ramp(this.pipe.frequency,(700+1380*n+load*1850)*rateScale,t)
    ramp(this.chamber.f,(195+350*n)*rateScale,t)
    ramp(this.chamber.level,.083+.092*n+.15*load,t)
    ramp(this.intake.f,(310+920*n)*rateScale,t)
    ramp(this.intake.level,(.045+.10*n+.28*load)*(id==='ae86'?1.39:1),t)
    const wet=insideTunnel?0:unit(rain)
    const trees=car.z>154&&car.x>96||car.x<-75&&car.z>-65||car.z<-147&&Math.abs(car.x)<60
    const air=insideTunnel?0:cockpit?.27:1
    ramp(this.outdoors.gain,air,t,.18)
    if(air&&trees&&wet<.12&&speed<8&&t>this.nextCall)this.bird(t)
    this.wet.forEach((wheel,i)=>{
      const tire=car.wheels?.[2+i]
      const slip=unit((.69*(tire?.slip??tireSlip)+.31*tireSlip-.083)*1.17)
      const pressure=tire?unit(tire.load*4/(car.spec.mass*9.81)):.8
      const squeak=(905+290*slip+141*i+53*Math.sin(t*(31+i))+24*Math.sin(t*87))*rateScale
      const gust=1+.27*Math.sin(t*1.39+i)+.14*Math.sin(t*2.6+i*3)
      ramp(wheel.breeze.level,.052*gust,t,.26)
      ramp(wheel.leaves.level,(trees?.024:.007)*gust*(1-wet),t,.39)
      ramp(wheel.patter.level,.009*wet*(.79+.21*gust),t,.14)
      ramp(wheel.rain.level,(.017+Math.min(.093,.0022*speed)+slip*.046)*wet,t)
      ramp(wheel.wind.level,Math.min(.33,.000092*speed*speed)*(cockpit?.57:1),t)
      ramp(wheel.squeal.level,slip*(.25+.13*pressure)*(1-.32*wet),t)
      ramp(wheel.squeal.f,squeak,t)
      ramp(wheel.chirp.f,squeak*(.947+.017*Math.cos(t*67)),t,.018)
      ramp(wheel.chirp.level,.026*slip**2*(1+.23*Math.sin(t*117))*(1-.44*wet),t)
      ramp(wheel.tread.level,slip*.29+(.075-.039*wet)*unit(speed/26),t)
      ramp(wheel.tread.f,(370+Math.min(speed*7,500))*rateScale,t)
    })
    ramp(this.whine.f,(860+1800*boost+560*n)*rateScale,t,.09)
    ramp(this.whine.level,.013*boost,t)
    ramp(this.compressor.level,.038*boost,t)
    const shifted=shift>this.lastShift+.25
    const surge=car.flutter??0
    if((surge>this.lastValve+.13||(this.lastGas-gas>.045||shifted)&&this.lastBoost>.32)&&t>this.nextFlutter){
      this.nextFlutter=t+.38
      const f=this.flutter
      f.level.cancelScheduledValues(t)
      f.f.cancelScheduledValues(t)
      for(let i=0;i<5;i++){
        const at=t+(.048*i+.007*i*i)/rateScale
        ramp(f.level,Math.max(surge,this.lastBoost)*.58*.71**i,at,.007)
        ramp(f.f,(3700-360*i)*rateScale,at,.014)
        ramp(f.level,0,at+.019/rateScale,.016)
      }
    }
    const burst=(param,amount,decay)=>{
      param.cancelScheduledValues(t)
      ramp(param,amount,t,.002)
      ramp(param,0,t+.009,decay/rateScale)
    }
    if(shifted){
      burst(this.clack.level,.55,.022)
      burst(this.knock.level,.12,.05)
    }
    if(impact>this.lastHit+.14){
      burst(this.impact.level,impact*2.3,.085)
      burst(this.knock.level,impact*.47,.071)
    }
    if(backfire>this.lastFire+.15)burst(this.pop.level,1.45,.038)
    this.lastGas=gas
    this.lastHit=impact
    this.lastBoost=boost
    this.lastShift=shift
    this.lastFire=backfire
    this.lastValve=surge
    ramp(this.bus.frequency,cockpit?2450:15500,t,.095)
    ramp(this.echo.gain,insideTunnel?.81:.058,t,.18)
  }
}
