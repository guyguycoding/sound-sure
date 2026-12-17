const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
for(let i=-6;i<=6;i++){
  const head=document.createElement('i');
  head.style.transform='translateY('+ (92-Math.abs(i)*12+(i%2)*8)+'%)';
  $('seats').append(head);
}

const colors={Calm:'#91ddea',Warm:'#ffbf68',Excited:'#ffdd45',Angry:'#ff7467',Afraid:'#ceabff',Waiting:'#aaa1ba'};
const mouths={Calm:'M37 63Q50 70 63 63',Warm:'M31 59Q50 83 69 59',Excited:'M29 56Q50 62 71 56Q50 98 29 56Z',Angry:'M32 71Q50 54 68 71',Afraid:'M41 70a9 11 0 1 0 18 0a9 11 0 1 0 -18 0',Waiting:'M40 65H60'};
function face(mood){
  const brows=mood==='Angry'?'M22 28l19 9m18 0l19 -9':mood==='Afraid'?'M22 35l17 -8m22 0l17 8':'';
  return `<svg aria-hidden="true" class="face" viewBox="0 0 100 100">
  <g stroke="#191222" stroke-width="4" stroke-linecap="round">
  <circle cx="50" cy="50" r="47" fill="${colors[mood]}"/>
  <path d="M16 35Q21 21 35 16" stroke="#fff" opacity=".55"/>
  <path d="${brows}" fill="none"/>
  <path d="M33 44v5m34 -5v5" stroke-width="8"/>
  <path d="${mouths[mood]}" fill="${['Excited','Afraid'].includes(mood)?'#191222':'none'}"/>
  </g></svg>`;
}

// Each delivery group contains two true and two false claims.
const quiz=[
 ['An octopus has three hearts.',true,true,'Steady gaze. Calm voice.'],
 ['Spiders have six legs.',false,false,'Looks down. Fidgets.','They have eight.'],
 ['Penguins are mammals.',false,true,'Chin up. No hesitation.','They’re birds.'],
 ['Bats are mammals.',true,false,'Mumbles and says “um” twice.'],
 ['A whale is a fish.',false,false,'Voice cracks. Avoids eye contact.','Whales are mammals.'],
 ['A butterfly has six legs.',true,true,'Clear voice. Holds your gaze.'],
 ['An ostrich can fly.',false,true,'Big smile. Every word lands.','Ostriches can’t fly.'],
 ['A dolphin breathes air.',true,false,'Shaky voice. Twists a sleeve.']
];
let index=0, score=0, believed=0;
function showClaim(){
  const [claim,,sure,delivery]=quiz[index];
  $('round').textContent='Claim '+(index+1)+' / 8';
  $('speaker').innerHTML=face(sure?'Warm':'Afraid');
  $('claim').textContent=claim;
  $('styleNote').textContent=delivery;
  $('answer').textContent='';
  $('votes').hidden=false;
  $('next').hidden=true;
}
function vote(value){
  const [,truth,sure,,correction='']=quiz[index];
  if(value===truth) score++;
  if(value && sure) believed++;
  $('votes').hidden=true;
  $('answer').textContent=(value===truth?'Got it! ':'Fooled you! ')+(truth?'True. ':'Lie. ')+correction;
  index++;
  if(index===quiz.length){
    $('score').textContent=score+' / 8 correct. You believed '+believed+' of 4 confident speakers.';
    $('results').hidden=false;
    $('score').tabIndex=-1;
    $("score").focus({preventScroll:true}); $("answer").scrollIntoView({block:"center"});
  } else {
    $('next').hidden=false;
    $('next').focus();
  }
}
$('yes').onclick=()=>vote(true);
$('no').onclick=()=>vote(false);
$('next').onclick=()=>{showClaim();$('yes').focus()};
$('again').onclick=()=>{
  index=score=believed=0;
  $('results').hidden=true;
  $('quiz').scrollIntoView();
  showClaim(); $("yes").focus();
};
showClaim();

for(const mood of Object.keys(colors).slice(0,5)){
  $('dial').insertAdjacentHTML('beforeend',`<label><input type="radio" name="emotion" value="${mood}" ${mood==='Warm'?'checked':''}>${mood}</label>`);
}
let wave;
function spread(){
  clearInterval(wave);
  const mood=document.querySelector('[name=emotion]:checked').value;
  const power=Number($('power').value);
  $('actor').innerHTML=face(mood);
  let step=reduced.matches?4:-1;
  function draw(){
    step++;
    let count=0;
    $('crowd').innerHTML=Array.from({length:9},(_,i)=>{
      if(power && Math.abs(i-4)<=step){
        count++;
        return face(mood).replace('class="face"','class="face caught"');
      }
      return face('Waiting');
    }).join('');
    $('mood').value=Math.round(power*count/9);
    $('feeling').textContent=power?mood+' '+$('mood').value+'%':'Neutral';
    if(step>=4) clearInterval(wave);
  }
  draw();
  if(step<4)wave=setInterval(draw,530-power*4);
}
$('dial').onchange=$('power').oninput=spread;
spread();

const settings=[
 ['Pace','Slow','Fast',85,55,24],
 ['Pauses','None','Lots',15,55,18],
 ['Filler words “um”','None','Lots',65,0,22],
 ['Eye contact','Low','High',40,100,20],
 ['Volume','Quiet','Loud',35,75,14]
];
settings.forEach(([name,left,right,start],i)=>{
  $('mix').insertAdjacentHTML('beforeend',`<label>${name}<input type="range" id="slider${i}" value="${start}"><small><span>${left}</span><span>${right}</span></small></label>`);
});
function trust(){
  const real=$('truth').checked;
  const total=settings.reduce((sum,[,,,,ideal,weight],i)=>{
    const miss=Math.abs($('slider'+i).value-ideal);
    return sum+weight*(1-miss/Math.max(ideal,100-ideal));
  },real?2:0);
  $('trust').value=Math.round(total);
  $('rating').textContent=$('trust').value+' / 100';
  $('trustFace').innerHTML=face(total>89?'Excited':total>65?'Warm':'Waiting');
  $('state').textContent=real?'TRUE':'FALSE';
}
$('mix').oninput=trust;
$('truth').onchange=()=>{trust();$('punch').textContent='The audience barely noticed.'};
trust();

const words=$('reading').textContent.split(' ');
let timer;
function read(pauses){
  clearTimeout(timer);
  let n=0;
  function reveal(){
    $('reading').textContent=words.slice(0,++n).join(' ');
    if(n<words.length)timer=setTimeout(reveal,pauses && [5,9].includes(n)?1050:255);
  }
  reveal();
}
$('slow').onclick=()=>read(true);
$('fast').onclick=()=>read(false);
function chorus(target,button,lines){
  let i=0;
  const label=$(button).textContent;
  function add(){
    if(i===lines.length){$(target).replaceChildren();i=0}
    const line=document.createElement('div');
    line.textContent=lines[i];
    line.style.fontSize=(1.2+i*.42)+'em';
    $(target).append(line);
    i++;
    $(button).textContent=i===lines.length?'Start over':label;
  }
  $(button).onclick=add;
  add();
}
chorus('beat','build',['We ran a lap.','We ran a mile.','We ran the whole town.']);
chorus('echo','repeat',Array(3).fill('Yes we can'));
for(const id of ['number','story']){
  $(id).onclick=()=>{
    for(const el of document.querySelectorAll('.choice'))el.setAttribute('aria-pressed',el.id===id);
    $('response').textContent=id==='story'?'Now zoom out. Kai was one of twelve.':'You went for scale. Now imagine eleven more bags like Kai’s.';
  };
}

let reps=0;
$('give').onclick=()=>{
  const gain=Math.min(100-$('skill').value,3+4*$('feedback').checked+3*$('live').checked);
  $('skill').value+=gain;
  $('points').textContent=$('skill').value+' / 100';
  reps++;
  $('reps').textContent=reps+(reps===1?' speech':' speeches')+' (+'+gain+')';
  $('practiceFace').innerHTML=face($('skill').value>75?'Excited':'Warm');
  if($('skill').value===100){
    $('reps').textContent+=' Full marks!';
    $('give').disabled=true;
    $('reset').focus();
  }
};
$('reset').onclick=()=>{
  reps=0;
  $('skill').value=10;
  $('points').textContent='10 / 100';
  $('reps').textContent='0 speeches';
  $('practiceFace').innerHTML=face('Afraid');
  $('give').disabled=false;
};
$('reset').click();
