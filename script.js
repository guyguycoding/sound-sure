'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = n => Math.min(1, Math.max(0, n));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function svg(parent, name, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  parent.append(node);
  return node;
}

// A stack of oscillating cross sections forms the cover's sound wave.
for (let i=0; i<48; i++) {
  svg($('.terrain'),'path',{d:`M-50 ${i*17-220} C450 ${i*5+450} 590 ${i*25-420} 1100 ${i*14+150}`});
}
for (let i=0; i<115; i++) {
  const t=i/114, a=t*Math.PI, r=12+Math.sin(a)**2*208;
  const x=15+570*t, y=300+55*Math.sin(4*a);
  svg($('#signal'),'ellipse',{cx:x,cy:y,rx:r*.32,ry:r,
    transform:`rotate(${30*Math.sin(3*a)} ${x} ${y})`,
    stroke:i>51 && i<61?'#d2ff00':'#282c20','stroke-width':2.8});
}
const sections=all('section');
const words=$('#words').textContent.split(' ');
$('#words').replaceChildren();
const tokens=words.map((word,i)=>{
  const span=document.createElement('span');
  span.textContent=word;
  if (/^(emotion|ethos|larp)\b/.test(word) || word==='sound' && words[i+1]==='sure.' || word==='sure.') span.className='key';
  $('#words').append(span,i===words.length-1?'':' ');
  return span;
});
function scrollState(){
  const height=innerHeight;
  const chapter=Math.max(0,sections.filter(s=>s.getBoundingClientRect().top<height*.45).length-2);
  $('#chapter').textContent='CH. 0'+chapter+' / 06';
  $('#progress').style.width=100*clamp(scrollY/Math.max(1,document.documentElement.scrollHeight-height))+'%';
  const rect=$('#words').getBoundingClientRect();
  const end=clamp((height*.84-rect.top)/(rect.height+height*.38))*tokens.length;
  tokens.forEach((node,i)=>node.classList.toggle('lit',i<end));
}
addEventListener('scroll',scrollState,{passive:true});
addEventListener('resize',scrollState);
if ('IntersectionObserver' in window && !reduced.matches) {
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting){
      entry.target.classList.remove('waiting','approach');
      observer.unobserve(entry.target);
    }
  });
  for(const el of all('.reveal,section:not(#top)')){
    el.classList.add(el.matches('section')?'approach':'waiting');
    observer.observe(el);
  }
}
addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse')return;
  const dot=$('#cursor');
  dot.style.cssText=`opacity:1;transform:translate(${event.clientX}px,${event.clientY}px)`;
  dot.classList.toggle('over',!!event.target.closest('button,a,input,label'));
});
document.addEventListener('mouseleave',()=>$('#cursor').style.opacity=0);
all('.band').forEach((band,i)=>{
  const track=band.querySelector('.track'), button=band.querySelector('button');
  for(let n=0;n<6;n++){
    const part=document.createElement('span');
    part.innerHTML=i?"THE CROWD DIDN'T CHECK.&nbsp;":"SOUND <em>sure</em> •&nbsp;";
    if(n)part.setAttribute('aria-hidden','true');
    track.append(part);
  }
  button.onclick=()=>{
    const paused=track.style.animationPlayState!=='paused';
    track.style.animationPlayState=paused?'paused':'running';
    button.textContent=paused?'▶':'Ⅱ';
    button.setAttribute('aria-label',paused?'Resume marquee':'Pause marquee');
  };
});

// Keep only one active reading, including delayed segments and fallback captions.
const synth=window.speechSynthesis;
let audible=!!(synth && window.SpeechSynthesisUtterance), sequence=0, finish;
function stopReading(){
  sequence++;
  finish?.();
  synth?.cancel();
  currentAudio?.pause();
  all('.playing,.caption .active').forEach(el=>el.classList.remove('playing','active'));
}
function soundLabel(){
  $('#sound').textContent=audible?'Sound on':synth && window.SpeechSynthesisUtterance?'Sound off':'Captions';
  $('#sound').setAttribute('aria-pressed',audible);
  $('#sound').disabled=!synth || !window.SpeechSynthesisUtterance;
}
soundLabel();
$('#sound').onclick=()=>{
  if(!synth || !window.SpeechSynthesisUtterance)return;
  audible=!audible;
  if(!audible){synth.cancel();currentAudio?.pause();}
  soundLabel();
};
function wave(box){
  const bars=document.createElement('span');
  bars.className='wave';
  for(let i=0;i<18;i++){
    const bar=document.createElement('i');
    bar.style.cssText=`height:${5+Math.abs(Math.sin(i*2)*Math.sin(i/6))*25}px;animation-delay:-${i*.11}s`;
    bars.append(bar);
  }
  box.replaceChildren(bars);
}
// Lakshya's cloned voice: pre-made clips keyed by their text. Speech synthesis stays as the fallback.
const CLIP_LIST=window.CLIP_LIST||[];
const keyOf=t=>t.toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const CLIPS=Object.fromEntries(CLIP_LIST.map(([file,text])=>[text?keyOf(text):file,file]));
const FILES=new Set(CLIP_LIST.map(([file])=>file));
let currentAudio;
function clipChain(line,override){
  if(override)return FILES.has(override)?['audio/'+override+'.mp3']:null;
  // Greedy longest match, so "um", chunks and full lines can combine.
  const words=keyOf(line).split(' ').filter(Boolean), out=[];
  for(let i=0;i<words.length;){
    let j=words.length;
    while(j>i && !CLIPS[words.slice(i,j).join(' ')])j--;
    if(j===i)return null;
    out.push('audio/'+CLIPS[words.slice(i,j).join(' ')]+'.mp3');
    i=j;
  }
  return out.length?out:null;
}
async function playChain(srcs,rate,volume,id){
  for(const src of srcs){
    if(id!==sequence)return false;
    const ok=await new Promise(resolve=>{
      const audio=new Audio(src);
      currentAudio=audio;
      audio.preservesPitch=true;
      audio.playbackRate=Math.min(2,Math.max(.5,rate));
      audio.volume=clamp(volume);
      audio.onended=()=>resolve(true);
      audio.onerror=()=>resolve(false);
      audio.play().catch(()=>resolve(false));
    });
    if(!ok)return false;
  }
  return true;
}
async function speak(text,{box,rate=1,pitch=1,volume=1,ums=0,gap=470,beat,clip}={}){
  stopReading();
  const id=sequence;
  const parts=text.split('|').map(s=>s.trim());
  if(ums){
    const words=text.replaceAll('|',' | ').split(/\s+/).filter(Boolean);
    const positions=words.map((word,i)=>word==='|'?-1:i).filter(i=>i>=0);
    for(let i=0;i<ums;i++){
      const at=positions[Math.floor(i*positions.length/ums)];
      words[at]='um, '+words[at];
    }
    parts.splice(0,parts.length,...words.join(' ').split('|').map(s=>s.trim()));
  }
  wave(box);
  box.classList.add('playing');
  for(const [index,line] of parts.entries()){
    if(id!==sequence)return false;
    if(index)await wait(gap);
    if(id!==sequence)return false;
    beat?.(index);
    const labels=line.split(/\s+/).map(word=>{
      const span=document.createElement('span');
      span.textContent=word;
      box.append(span);
      return span;
    });
    let current=-1;
    function highlight(i){
      if(id!==sequence || i<=current || !labels[i])return;
      labels[current]?.classList.remove('active');
      labels[i].classList.add('active');
      current=i;
    }
    highlight(0);
    await new Promise(resolve=>{
      let timer, watchdog, done=false;
      const duration=330/rate;
      function end(){
        done=true;
        clearInterval(timer);
        clearTimeout(watchdog);
        labels[current]?.classList.remove('active');
        if(finish===end)finish=null;
        resolve();
      }
      finish=end;
      let speaking=audible, boundaries=false;
      timer=setInterval(()=>{
        if(current+1<labels.length){
          if(!boundaries || !speaking)highlight(current+1);
        }
        else if(!speaking)end();
      },duration);
      if(!speaking)return;
      const chain=clipChain(line,parts.length===1?clip:null);
      if(chain){
        playChain(chain,rate,volume,id).then(ok=>{
          if(done)return;
          if(ok){labels.slice(current+1).forEach((_,k)=>highlight(current+1+k));end();}
          else speaking=false;
        });
        return;
      }
      try{
        const utterance=new SpeechSynthesisUtterance(line);
        Object.assign(utterance,{lang:'en-US',rate,pitch:typeof pitch==='function'?pitch(index):pitch,volume});
        utterance.onboundary=e=>{
          if(!done && e.name==='word'){
            boundaries=true;
            highlight(line.slice(0,e.charIndex).split(/\s+/).length-1);
          }
        };
        utterance.onend=end;
        utterance.onerror=()=>{speaking=false};
        watchdog=setTimeout(()=>{speaking=false;if(id===sequence)synth.cancel()},3000+duration*labels.length*2);
        synth.speak(utterance);
      }catch{speaking=false}
    });
  }
  if(id!==sequence)return false;
  box.classList.remove('playing');
  return true;
}
$('#hear').onclick=()=>speak(document.title,{box:$('#top .caption'),pitch:.95});

const claims=[
  ['An octopus has three hearts.',true,true],
  ['A whale is a fish.',false,false,'A whale is a mammal.'],
  ['Spiders have six legs.',false,true,'Spiders have eight legs.'],
  ['Bats are mammals.',true,false],
  ['Ostriches can fly.',false,false,'Ostriches cannot fly.'],
  ['Butterflies have six legs.',true,false],
  ['Penguins are mammals.',false,true,'Penguins are birds.'],
  ['Dolphins breathe air.',true,true]
];
const NERVOUS={
  'A whale is a fish.':'Um... a whale is, uh... a fish.',
  'Bats are mammals.':'Um... bats are... mammals?',
  'Ostriches can fly.':'Ostriches can, um... fly.',
  'Butterflies have six legs.':'Uh... butterflies have... um... six legs.'
};
let turn=0, correct=0, believed=0, best=0;
const quizBox=$('#round .caption');
function showClaim(){
  $('#count').textContent='Claim 0'+(turn+1)+' / 08 • '+(claims[turn][2]?'Confident voice: steady, no ums':'Nervous voice: shaky, says um');
  $('#claim').textContent=claims[turn][0];
  wave(quizBox);
}
function readClaim(){
  const [line,,steady]=claims[turn];
  if(steady)return speak(line,{box:quizBox});
  const shaky=NERVOUS[line];
  return clipChain(shaky)&&audible?speak(shaky,{box:quizBox}):speak(shaky,{box:quizBox,rate:1.15,pitch:1.2});
}
showClaim();
$('#listen').onclick=()=>{
  $('#listen').textContent='▶ Replay';
  $('#truth').disabled=$('#lie').disabled=false;
  readClaim();
};
function answer(yes){
  if(turn>=claims.length)return;
  stopReading();
  const [,truth,steady,why]=claims[turn++];
  if(yes===truth)correct++;
  if(yes && steady)believed++;
  $('#feedback').textContent=(yes===truth?'Correct. ':'Missed it. ')+(why||'That was true.');
  result();
  if(turn<claims.length){
    showClaim();
    readClaim();
  }else{
    $('#round').hidden=true;
    $('#score').hidden=false;
    $('#correct').textContent=correct+'/8';
    $('#believed').textContent=$('#feedback').textContent+' You believed the confident voice '+believed+' out of 4 times.';
    $('#score').focus({preventScroll:true});
  }
}
$('#truth').onclick=()=>answer(true);
$('#lie').onclick=()=>answer(false);

function crowd(selector){
  const grid=$(selector);
  grid.setAttribute('viewBox','0 0 300 160');
  return Array.from({length:120},(_,i)=>svg(grid,'circle',{
    cx:10+i%15*20,cy:10+Math.floor(i/15)*20,r:6,fill:'#525844'
  }));
}
const listeners=crowd('#emotion .crowd');
const emotions={
  Calm:[.85,1,.7,'#c4e9b5'],Warm:[.95,1.1,.85,'#f7ee82'],Excited:[1.25,1.3,1,'#d2ff00'],
  Angry:[1.15,.8,1,'#ffca51'],Afraid:[1.3,1.4,.85,'#8ef8be']
};
let ripple;
$('#intensity').oninput=e=>$('#level').value=e.target.value+'%';
for(const [name,[rate,pitch,volume,color]] of Object.entries(emotions)){
  const button=document.createElement('button');
  button.textContent=name;
  button.setAttribute('aria-pressed','false');
  $('#moods').append(button);
  button.onclick=()=>{
    all('#moods button').forEach(b=>b.setAttribute('aria-pressed',b===button));
    speak("They're here.",{box:$('#emotion .caption'),rate:FILES.has('e-'+name.toLowerCase())?1:rate,pitch,volume,clip:'e-'+name.toLowerCase()});
    cancelAnimationFrame(ripple);
    const start=performance.now(), strength=$('#intensity').value/100;
    function frame(time){
      const radius=reduced.matches?12:(time-start)*(.004+.014*strength);
      let lit=0;
      listeners.forEach((dot,i)=>{
        const on=Math.hypot(i%15-7,Math.floor(i/15))<=Math.min(radius,1+9*strength);
        dot.setAttribute('fill',on?color:'#525844');
        if(on)lit++;
      });
      $('#mood').textContent=Math.round(lit/1.2)+'%';
      if(radius<10)ripple=requestAnimationFrame(frame);
    }
    frame(start);
  };
}

const mix=[
  ['Pace',65,155,125,'%',5],['Pauses',0,3,0,'',1],['Filler “um”s',0,3,2,'',1],
  ['Eye contact',0,100,45,'%',5],['Volume',10,100,60,'%',5]
].map(([name,min,max,value,unit,step],i)=>{
  const label=document.createElement('label');
  label.innerHTML=`${name}<output></output><input type="range" min="${min}" max="${max}" value="${value}" step="${step}" aria-label="${name}">`;
  $('#mix').append(label);
  const input=label.querySelector('input');
  input.oninput=()=>{
    label.querySelector('output').value=input.value+unit;
    if(i===3)$('#head').style.transform=`rotate(${input.value*.9}deg)`;
  };
  input.oninput();
  return input;
});
const audience=crowd('#build .crowd');
let fact=true;
$('#toggle').onclick=()=>{
  fact=!fact;
  $('#toggle').textContent='Claim: '+(fact?'TRUE':'FALSE');
  $('#toggle').setAttribute('aria-checked',fact);
};
function trustScore(rate,pauses,ums,eyes,volume,truth){
  return Math.max(0,Math.round(98-Math.abs(rate-100)*.5-Math.abs(pauses-1)*6-ums*8-(100-eyes)*.3-(100-volume)*.2+(truth?2:0)));
}
$('#deliver').onclick=()=>{
  const [pace,pauses,ums,eyes,volume]=mix.map(input=>+input.value);
  const score=trustScore(pace,pauses,ums,eyes,volume,fact);
  best=Math.max(best,score);
  $('#trust').textContent=score;
  audience.forEach((dot,i)=>dot.setAttribute('fill',(i*47)%120<Math.round(score*1.2)?'#d2ff00':'#525844'));
  const chunks=['Drinking cold water','burns','more calories','than running.'];
  const umAt=[0,2,1].slice(0,ums);
  const line=chunks.map((s,i)=>(i && (pauses===3 || pauses===2 && i!==2 || pauses===1 && i===2)?'|':'')+(umAt.includes(i)?'um, ':'')+s).join(' ');
  speak(line,{box:$('#build .caption'),rate:pace/100,volume:volume/100});
  const win=!fact && score>85;
  $('#guide').textContent=win?"THE CROWD DIDN'T CHECK. Truth was worth just two points.":
    score>90?'Now flip to FALSE and deliver again.':'Try 100% pace, one pause, no fillers and both remaining sliders at 100%.';
  if(win){
    $('#punch').hidden=false;
    $('#punch').scrollIntoView({block:'center'});
  }
  result();
};

const deck=$('#deck'), cards=all('article');
function move(step){
  const width=cards[1].offsetLeft-cards[0].offsetLeft;
  const index=Math.round(deck.scrollLeft/width)+step;
  deck.scrollTo({left:index*width,behavior:reduced.matches?'instant':'smooth'});
}
$('#prev').onclick=()=>move(-1);
$('#next').onclick=()=>move(1);
deck.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    move(e.key==='ArrowLeft'?-1:1);
  }
};
const captions=all('article .caption');
$('#pause').onclick=()=>speak('I trained for six months | to sit on the bench.',{box:captions[0],gap:950});
$('#plain').onclick=()=>speak('I trained for six months to sit on the bench.',{box:captions[0]});
const beats=all('#beats span');
$('#rhythm').onclick=()=>{
  beats.forEach(span=>span.classList.remove('hit'));
  speak(beats.map(span=>span.textContent).join('|'),{
    box:captions[1],pitch:i=>.9+i*.2,beat:i=>beats[i].classList.add('hit'),gap:240
  });
};
const chorus=crowd('article .crowd');
let repeats=0;
$('#chant').onclick=()=>{
  repeats=Math.min(6,repeats+1);
  chorus.slice(0,repeats*20).forEach(dot=>dot.setAttribute('fill','#d2ff00'));
  $('#voices').textContent=repeats*20+' voices';
  speak('Yes we can',{box:captions[2],volume:.4+repeats*.1});
  captions[2].append(' × '+repeats*20);
};
all('.choice').forEach((choice,i)=>choice.onclick=()=>{
  $('#kai').textContent=i?'Kai was one of twelve. Did you picture him unpacking?':'Kai was one of twelve. Try his story now.';
  speak(choice.textContent,{box:captions[3]});
});

$('#ghost').onclick=async()=>{
  const lines=['Spiders have six legs.','Penguins are mammals.',NERVOUS['Bats are mammals.'],NERVOUS['Butterflies have six legs.']];
  const id0=sequence+1;
  for(const [i,line] of lines.entries()){
    all('.ghostcard').forEach(c=>c.classList.toggle('on',+c.dataset.g===i));
    const finished=await speak(line,{box:$('#ghostCap')});
    if(!finished)break;
    await wait(500);
  }
  all('.ghostcard').forEach(c=>c.classList.remove('on'));
  if(sequence>=id0)$('#ghostCap').textContent='The sure voices were lying. The shaky ones were right.';
};

let mic=null;
async function stopMic(){
  if(!mic)return;
  const m=mic; mic=null;
  cancelAnimationFrame(m.raf);
  m.stream.getTracks().forEach(t=>t.stop());
  m.ctx.close();
  $('#mic').textContent='● Try again';
  $('#meter i').style.width='0';
  const talk=m.speechFrames*m.dt, total=(performance.now()-m.start)/1000;
  if(talk<1.2){$('#micVerdict').textContent='We barely heard you. Get closer to the mic and go again.';$('#micScore').textContent='';$('#micStats').replaceChildren();return;}
  const rate=m.peaks/talk;
  const mean=m.sum/m.speechFrames, sd=Math.sqrt(Math.max(0,m.sumSq/m.speechFrames-mean*mean)), wobble=sd/mean;
  const loud=clamp((20*Math.log10(mean)+50)/30);
  const score=Math.max(0,Math.min(100,Math.round(100-Math.max(0,Math.abs(rate-4.2)-.6)*14-Math.abs(m.pauses-1.5)*5-m.hesitations*12-(1-loud)*25-Math.max(0,wobble-.55)*40)));
  best=Math.max(best,score);
  $('#micScore').textContent=score+' / 100';
  const rows=[
    ['Pace',rate.toFixed(1)+' syllables/sec',rate<3?'a bit slow':rate>5.4?'rushing':'right in the zone'],
    ['Pauses',m.pauses+(m.pauses===1?' pause':' pauses'),m.pauses<1?'add one before the payoff':m.pauses>3?'too choppy':'deliberate'],
    ['Hesitations',m.hesitations+' long gap'+(m.hesitations===1?'':'s'),m.hesitations?'that reads as unsure':'none, clean'],
    ['Volume',Math.round(loud*100)+'%',loud<.45?'project more':'carries'],
    ['Steadiness',Math.round(Math.max(0,1-wobble)*100)+'%',wobble>.8?'voice is shaky':'steady']
  ];
  $('#micStats').replaceChildren(...rows.map(([a,b,c])=>{const li=document.createElement('li');li.textContent=`${a}: ${b} (${c})`;return li;}));
  $('#micVerdict').textContent=score>=85?"The crowd would believe you. The claim is false. That's the whole point.":score>=65?'Close. Fix the weakest line above and go again.':'You sound unsure, and the claim is false anyway. Try again and own it.';
  result();
}
$('#mic').onclick=async()=>{
  if(mic)return stopMic();
  if(!navigator.mediaDevices?.getUserMedia){$('#micVerdict').textContent="This browser can't use a microphone.";return;}
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});}
  catch{$('#micVerdict').textContent='Mic blocked. Allow microphone access and try again.';return;}
  stopReading();
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const analyser=ctx.createAnalyser(); analyser.fftSize=1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const data=new Float32Array(analyser.fftSize);
  mic={stream,ctx,start:performance.now(),last:performance.now(),dt:0.016,floor:.004,speechFrames:0,sum:0,sumSq:0,peaks:0,pauses:0,hesitations:0,silent:0,spoke:false,prev:0,rising:false,lastPeak:0,raf:0};
  $('#mic').textContent='■ Done';
  $('#micVerdict').textContent='Listening… say the line, then hit Done.';
  $('#micScore').textContent='';$('#micStats').replaceChildren();
  function tick(now){
    if(!mic)return;
    const m=mic; m.dt=Math.min(.05,(now-m.last)/1000)||.016; m.last=now;
    analyser.getFloatTimeDomainData(data);
    let s=0; for(const v of data)s+=v*v;
    const rms=Math.sqrt(s/data.length);
    if(now-m.start<400)m.floor=Math.max(m.floor,rms*1.6);
    const talking=rms>Math.max(.012,m.floor*2.2);
    $('#meter i').style.width=Math.round(clamp(rms*12)*100)+'%';
    if(talking){
      if(m.spoke && m.silent>.25){ if(m.silent>1.4)m.hesitations++; else m.pauses++; }
      m.silent=0; m.spoke=true; m.speechFrames++; m.sum+=rms; m.sumSq+=rms*rms;
      if(rms>m.prev*1.08)m.rising=true;
      else if(m.rising && rms<m.prev*.92 && now-m.lastPeak>110){m.peaks++;m.lastPeak=now;m.rising=false;}
    }else if(m.spoke)m.silent+=m.dt;
    m.prev=rms;
    if(now-m.start>20000 || (m.spoke && m.silent>2.5))return stopMic();
    m.raf=requestAnimationFrame(tick);
  }
  mic.raf=requestAnimationFrame(tick);
};

let historyPoints=[0];
function drawSkill(){
  const count=historyPoints.length-1, skill=historyPoints[count];
  $('#repCount').textContent='Skill / '+count+(count===1?' rep':' reps');
  $('#skill').textContent=skill+'%';
  $('progress').value=skill;
  const path=$('#chart path');
  path.setAttribute('d',historyPoints.map((n,i)=>(i?'L':'M')+(2+296*i/Math.max(8,count))+' '+(77-n*.74)).join(' '));
  if(count && !reduced.matches && path.animate){
    const length=path.getTotalLength();
    path.animate([{strokeDasharray:length,strokeDashoffset:length},{strokeDasharray:length,strokeDashoffset:0}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  $('#practice').disabled=skill===100;
}
$('#practice').onclick=()=>{
  const gain=5+5*$('#review').checked+4*$('#audience').checked;
  historyPoints.push(Math.min(100,historyPoints.at(-1)+gain));
  drawSkill();
};
$('#reset').onclick=()=>{historyPoints=[0];drawSkill()};

function result(){
  $('#result').textContent=`You got ${correct}/8 right.${turn<8?' ('+turn+' answered.)':''} You believed the confident voice ${believed} ${believed===1?'time':'times'}. Trust you built: ${best}.`;
  $('#copied').textContent='';
  $('textarea').hidden=true;
}
$('#copy').onclick=async()=>{
  const text=$('#result').textContent.replace('You got','I got').replace('You believed','I believed').replace('you built','I built')+' https://sound-sure.vercel.app';
  try{
    await navigator.clipboard.writeText(text);
    $('#copied').textContent='Copied!';
  }catch{
    const field=$('textarea');
    field.value=text;
    field.hidden=false;
    field.select();
    $('#copied').textContent='Select and copy the text below.';
  }
};
result();
scrollState();
