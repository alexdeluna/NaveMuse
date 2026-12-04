(function(){
"use strict";
/* ================= helpers ================= */
var $ = function(id){ return document.getElementById(id); };
var clamp = function(v,a,b){ return v<a?a:(v>b?b:v); };
var rand = function(a,b){ return a + Math.random()*(b-a); };
var fmt = function(n){ return Math.floor(n).toLocaleString('pt-BR'); };
var fmtTime = function(s){ s=Math.floor(s); var m=Math.floor(s/60), ss=s%60; return m+":"+(ss<10?"0":"")+ss; };

/* ================= audio ================= */
var audioCtx=null, soundOn=true;
function ac(){
  if(!audioCtx){ try{ audioCtx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ audioCtx=null; } }
  if(audioCtx && audioCtx.state==='suspended'){ audioCtx.resume(); }
  return audioCtx;
}
function beep(freq,dur,type,vol,slideTo){
  if(!soundOn) return;
  var ctx=ac(); if(!ctx) return;
  var o=ctx.createOscillator(), g=ctx.createGain();
  o.type=type||'square'; o.frequency.setValueAtTime(freq, ctx.currentTime);
  if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo), ctx.currentTime+dur);
  g.gain.setValueAtTime(vol||0.05, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime+dur);
}
var SFX = {
  shoot:function(){ beep(880,0.07,'square',0.018,220); },
  boom:function(){ beep(160,0.25,'sawtooth',0.06,40); },
  bigBoom:function(){ beep(90,0.6,'sawtooth',0.09,30); },
  hit:function(){ beep(220,0.2,'sawtooth',0.07,60); },
  power:function(){ beep(520,0.09,'square',0.05); setTimeout(function(){beep(780,0.12,'square',0.05);},70); },
  life:function(){ beep(660,0.1,'square',0.05); setTimeout(function(){beep(880,0.1,'square',0.05);},90); setTimeout(function(){beep(1320,0.18,'square',0.05);},180); },
  bomb:function(){ beep(70,0.7,'sawtooth',0.1,25); },
  bossWarn:function(){ beep(196,0.28,'square',0.06); setTimeout(function(){beep(196,0.28,'square',0.06);},320); },
  clear:function(){ beep(523,0.12,'square',0.05); setTimeout(function(){beep(659,0.12,'square',0.05);},110); setTimeout(function(){beep(784,0.2,'square',0.05);},220); }
};

/* ================= config ================= */
var W=480, H=640;
var EXTRA_LIFE_EVERY = 5000;
/* Velocidades escolhíveis da nave (níveis 1–5), em px/s.
   A antiga velocidade 1 (185 px/s, a dos disparos dos inimigos atiradores)
   virou o MÁXIMO: agora é o nível 5. A nova velocidade 1 é a metade disso:
   93 px/s. Os níveis sobem em intervalos iguais de ~23 px/s. */
var SPEED_LEVELS = [93, 116, 139, 162, 185];
var speedLevel = 3; // nível salvo da sessão; pré-selecionado ao reabrir a tela
var PHASES = [
  {n:1,  name:"Órbita Baixa",      wave:26, spawn:1.05, spd:1.00, boss:"Sentinela V-1",   bossHp:70},
  {n:2,  name:"Cinturão de Rochas",wave:28, spawn:0.95, spd:1.08, boss:"Devorador K-2",   bossHp:100},
  {n:3,  name:"Nebulosa Azul",     wave:30, spawn:0.86, spd:1.16, boss:"Vigia Ônix",      bossHp:135},
  {n:4,  name:"Setor Carmesim",    wave:30, spawn:0.78, spd:1.24, boss:"Carrasco R-4",    bossHp:170},
  {n:5,  name:"Deriva Verde",      wave:32, spawn:0.72, spd:1.32, boss:"Colosso T-5",     bossHp:210},
  {n:6,  name:"Fronteira Sombria", wave:32, spawn:0.66, spd:1.40, boss:"Espectro N-6",    bossHp:255},
  {n:7,  name:"Tempestade Ígnea",  wave:34, spawn:0.60, spd:1.48, boss:"Incinerador F-7", bossHp:300},
  {n:8,  name:"Vazio Profundo",    wave:34, spawn:0.55, spd:1.56, boss:"Leviatã A-8",     bossHp:350},
  {n:9,  name:"Muralha Estelar",   wave:36, spawn:0.50, spd:1.64, boss:"Guardião Z-9",    bossHp:405},
  {n:10, name:"Coração da Frota",  wave:36, spawn:0.46, spd:1.72, boss:"Almirante X-10",  bossHp:465},
  {n:11, name:"DESAFIO FINAL",     wave:14, spawn:0.62, spd:1.60, boss:"NAVE-MÃE ÔMEGA",  bossHp:820, final:true}
];

/* ================= state ================= */
var canvas=$('game'), ctx=canvas.getContext('2d');
var state='menu'; // menu | setup | playing | paused | phaseclear | gameover | victory
var keys={};
var joy={x:0,y:0,firing:false}; // manche virtual (analógico, -1..1 por eixo)
var ranking=[]; // {name, score, phase, date} — memória da sessão
var pilotName='PILOTO';

var G=null;
function newGame(){
  return {
    score:0, lives:3, bombs:3, kills:0, time:0,
    phaseIdx:0, nextLifeAt:EXTRA_LIFE_EVERY,
    phaseStartScore:0, phaseStartLives:3, phaseStartBombs:3, phaseStartWeapon:1,
    waveTimer:0, spawnTimer:0, bossSpawned:false, bossDefeated:false, bossWarnT:0,
    cleanTime:0, mult:1, survivalAcc:0,
    shake:0
  };
}
var player=null;
function newPlayer(){
  // Velocidade ÚNICA e constante durante a partida (física clássica de shmup):
  // sem inércia, sem aceleração e sem variação por controle ou fase. O valor é o
  // nível 1–5 escolhido na tela de velocidade antes da aventura.
  return { x:W/2, y:H-90, r:13, speed:SPEED_LEVELS[speedLevel-1], weapon:1, fireCd:0, invuln:0, shieldT:0, shieldCd:0, alive:true, respawnT:0 };
}
var bullets=[], ebullets=[], enemies=[], parts=[], powers=[], stars=[];
for(var i=0;i<110;i++){ stars.push({x:Math.random()*W, y:Math.random()*H, s:Math.random()*2+0.4, v:rand(18,90)}); }

/* ================= HUD / panels ================= */
function bestEntry(){ return ranking.length? ranking[0] : null; }
function refreshBest(){
  var b=bestEntry();
  $('hudBest').textContent = b? fmt(b.score) : '0';
  $('menuBestScore').textContent = b? fmt(b.score) : '0';
  $('menuBestName').textContent = b? ('por ' + b.name + ' • fase ' + b.phase) : 'Nenhum piloto ainda — seja o primeiro!';
}
function renderRanking(){
  var wrap=$('rankWrap');
  if(!ranking.length){
    wrap.innerHTML='<p class="empty-rank">Nenhuma partida registrada ainda nesta sessão. Jogue a primeira e coloque seu nome no topo!</p>';
    return;
  }
  var html='<table class="rank"><thead><tr><th>#</th><th>Piloto</th><th style="text-align:right">Pontos</th><th style="text-align:right">Fase</th></tr></thead><tbody>';
  ranking.slice(0,10).forEach(function(r,i){
    html+='<tr class="'+(i===0?'top1':'')+'"><td class="pos">'+(i+1)+'º</td><td>'+escapeHtml(r.name)+'</td><td class="pts">'+fmt(r.score)+'</td><td class="fase">'+r.phase+'</td></tr>';
  });
  html+='</tbody></table>';
  wrap.innerHTML=html;
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function renderPhaseList(){
  var el=$('phaseList'); var html='';
  PHASES.forEach(function(p,i){
    var cls='phase-item'+(p.final?' final':'');
    if(G){
      if(i < G.phaseIdx) cls+=' done';
      else if(i===G.phaseIdx && (state==='playing'||state==='paused'||state==='phaseclear')) cls+=' current';
    }
    html+='<div class="'+cls+'"><div class="n">'+(p.final?'☠':p.n)+'</div><div>'+escapeHtml(p.name)+'<small>Chefão: '+escapeHtml(p.boss)+'</small></div></div>';
  });
  el.innerHTML=html;
}
function updateHUD(){
  if(!G){ return; }
  $('hudScore').textContent=fmt(G.score);
  var p=PHASES[G.phaseIdx];
  $('hudPhase').textContent = p? (p.final? 'FINAL' : p.n+' / 10') : '—';
  var hearts='';
  for(var i=0;i<Math.max(0,G.lives);i++) hearts+='🛸';
  $('hudLives').textContent = hearts || '—';
  $('hudLives').style.color='';
  $('miniScore').textContent=fmt(G.score);
  $('miniPhase').textContent = p? (p.final? 'FINAL' : p.n+' / 10') : '—';
  $('miniLives').textContent = hearts || '—';
  $('miniBombs').textContent = G.bombs;
  $('miniSpeed').textContent = speedLevel;
  $('hudSpeed').textContent = 'Nv. '+speedLevel+' ('+SPEED_LEVELS[speedLevel-1]+' px/s)';
  $('hudCombo').textContent = Math.floor(G.cleanTime)+'s';
  $('hudMult').textContent = G.mult;
  $('hudWeapon').textContent = 'Nv. '+(player? player.weapon : 1);
  $('hudBombs').textContent = G.bombs;
  var sh=$('hudShield'), dot=$('hudShieldDot');
  if(player && player.shieldT>0){ sh.textContent='ATIVO '+Math.ceil(player.shieldT)+'s'; dot.style.background='var(--blue)'; }
  else if(player && player.shieldCd>0){ sh.textContent='recarga '+Math.ceil(player.shieldCd)+'s'; dot.style.background='#33415f'; }
  else { sh.textContent='pronto'; dot.style.background='var(--green)'; }
}
var toastTimer=null;
function toast(t1,t2,color){
  $('toastT1').textContent=t1; $('toastT2').textContent=t2||'';
  $('toastT1').style.color = color||'var(--yellow)';
  $('toast').classList.add('show');
  if(toastTimer) clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){ $('toast').classList.remove('show'); },1900);
}
var OVERLAYS=['ovMenu','ovSpeed','ovPause','ovPhaseClear','ovGameOver','ovVictory'];
function showOverlay(id){
  OVERLAYS.forEach(function(o){ $(o).classList.toggle('show', o===id); });
  if(!id){ OVERLAYS.forEach(function(o){ $(o).classList.remove('show'); }); }
}

/* ================= scoring ================= */
function addScore(n){
  G.score+=n;
  while(G.score>=G.nextLifeAt){
    G.nextLifeAt+=EXTRA_LIFE_EVERY;
    if(G.lives<6){ G.lives++; toast('+1 VIDA!','Você alcançou '+fmt(G.nextLifeAt-EXTRA_LIFE_EVERY)+' pontos','var(--green)'); SFX.life(); }
    else { G.score+=0; toast('VIDAS NO MÁXIMO','+ bônus de pontos mantido','var(--green)'); }
  }
  updateHUD();
}

/* ================= flow ================= */
/* ---------- tela de velocidade ---------- */
function applySpeed(n){
  speedLevel = clamp(n,1,5);
  if(player) player.speed = SPEED_LEVELS[speedLevel-1]; // responde na hora, inclusive na apresentação
  document.querySelectorAll('.speed-opt').forEach(function(b){
    var on = parseInt(b.getAttribute('data-level'),10)===speedLevel;
    b.classList.toggle('sel', on);
    b.setAttribute('aria-checked', on? 'true':'false');
  });
  $('speedCurrent').textContent = 'Nível '+speedLevel+' — '+SPEED_LEVELS[speedLevel-1]+' px/s';
  var tl=$('speedTestLabel'); if(tl) tl.textContent = 'Nível '+speedLevel+' — '+SPEED_LEVELS[speedLevel-1]+' px/s';
  $('miniSpeed').textContent = speedLevel;
  $('hudSpeed').textContent = 'Nv. '+speedLevel+' ('+SPEED_LEVELS[speedLevel-1]+' px/s)';
}
function openSpeedSetup(){
  // mini-apresentação jogável: nave de verdade, sem inimigos nem dano — só teste
  if(!player) player=newPlayer();
  player.alive=true; player.x=W/2; player.y=H-90;
  player.invuln=0; player.shieldT=0;
  bullets=[]; ebullets=[]; enemies=[]; powers=[]; parts=[]; boss=null;
  $('bossBar').classList.remove('show');
  applySpeed(speedLevel); // pré-seleciona o nível salvo nesta sessão
  $('ovSpeed').classList.remove('testing'); // abre sempre com o seletor visível
  state='setup';
  showOverlay('ovSpeed');
  ac();
}
function showSpeedTest(){ // painel some: nave livre na tela, só os 2 botões
  if(state!=='setup') return;
  $('ovSpeed').classList.add('testing'); ac();
}
function showSpeedPicker(){ // "Alterar velocidade": seletor volta
  if(state!=='setup') return;
  $('ovSpeed').classList.remove('testing'); ac();
}
function startGame(){
  var name=($('pilotName').value||'').trim().toUpperCase();
  pilotName = name || 'PILOTO';
  $('pilotName').value=pilotName;
  G=newGame(); player=newPlayer();
  bullets=[]; ebullets=[]; enemies=[]; parts=[]; powers=[];
  startPhase(0,true);
  state='playing'; showOverlay(null);
  ac();
  toast('FASE 1', PHASES[0].name);
  renderPhaseList(); updateHUD();
}
function startPhase(idx, fresh){
  G.phaseIdx=idx;
  var p=PHASES[idx];
  G.waveTimer=p.wave; G.spawnTimer=0.6;
  G.bossSpawned=false; G.bossDefeated=false; G.bossWarnT=0;
  enemies=enemies.filter(function(e){return false;});
  ebullets=[]; bullets=[];
  if(!fresh){
    G.phaseStartScore=G.score; G.phaseStartLives=G.lives; G.phaseStartBombs=G.bombs; G.phaseStartWeapon=player.weapon;
  } else {
    G.phaseStartScore=0; G.phaseStartLives=3; G.phaseStartBombs=3; G.phaseStartWeapon=1;
  }
  player.x=W/2; player.y=H-90; player.invuln=Math.max(player.invuln,1);
  $('bossBar').classList.remove('show');
  renderPhaseList(); updateHUD();
}
function restartPhase(){
  if(!G) return;
  G.score=G.phaseStartScore; G.lives=G.phaseStartLives; G.bombs=G.phaseStartBombs;
  G.nextLifeAt = (Math.floor(G.score/EXTRA_LIFE_EVERY)+1)*EXTRA_LIFE_EVERY;
  G.cleanTime=0; G.mult=1;
  player=newPlayer(); player.weapon=G.phaseStartWeapon;
  bullets=[]; ebullets=[]; enemies=[]; powers=[]; parts=[];
  var idx=G.phaseIdx;
  G.phaseIdx=idx;
  var p=PHASES[idx];
  G.waveTimer=p.wave; G.spawnTimer=0.6; G.bossSpawned=false; G.bossDefeated=false; G.bossWarnT=0;
  $('bossBar').classList.remove('show');
  state='playing'; showOverlay(null);
  toast('FASE '+(p.final?'FINAL':p.n), p.name+' — de novo!');
  renderPhaseList(); updateHUD();
}
function pauseGame(){
  if(state!=='playing') return;
  state='paused';
  $('btnMiniPause').textContent='▶ Continuar';
  var p=PHASES[G.phaseIdx];
  $('pauseInfo').textContent='Fase '+(p.final?'Final':p.n)+' — '+p.name+' • '+fmt(G.score)+' pontos • '+G.lives+' vida(s)';
  showOverlay('ovPause');
}
function resumeGame(){ if(state!=='paused') return; state='playing'; $('btnMiniPause').textContent='⏸ Pausar'; showOverlay(null); ac(); }
function quitToMenu(){
  state='menu'; G=null; player=null;
  bullets=[]; ebullets=[]; enemies=[]; parts=[]; powers=[];
  $('bossBar').classList.remove('show');
  $('hudScore').textContent='0'; $('hudPhase').textContent='—'; $('hudLives').textContent='🛸🛸🛸';
  $('hudCombo').textContent='0s'; $('hudMult').textContent='1'; $('hudWeapon').textContent='Nv. 1'; $('hudBombs').textContent='3'; $('hudShield').textContent='pronto';
  refreshBest(); renderPhaseList(); showOverlay('ovMenu');
}
function finishRun(won){
  var p=PHASES[G.phaseIdx];
  var phaseReached = p.final? 'Final' : p.n;
  ranking.push({name:pilotName, score:Math.floor(G.score), phase:phaseReached});
  ranking.sort(function(a,b){return b.score-a.score;});
  ranking=ranking.slice(0,20);
  renderRanking(); refreshBest();
  var isRecord = ranking[0] && ranking[0].score===Math.floor(G.score) && ranking[0].name===pilotName;
  if(won){
    state='victory';
    $('vicScore').textContent=fmt(G.score);
    $('vicKills').textContent=G.kills;
    $('vicLives').textContent=G.lives;
    $('vicTime').textContent=fmtTime(G.time);
    $('vicRecordNote').textContent = isRecord? '🏆 Novo recorde da sessão!' : '';
    showOverlay('ovVictory'); SFX.clear();
  } else {
    state='gameover';
    $('goScore').textContent=fmt(G.score);
    $('goPhase').textContent=phaseReached;
    $('goKills').textContent=G.kills;
    $('goTime').textContent=fmtTime(G.time);
    $('gameOverInfo').textContent='Sua nave foi destruída na fase '+(p.final?'Final':p.n)+' — '+p.name+'.';
    $('goRecordNote').textContent = isRecord? '🏆 Novo recorde da sessão!' : '';
    showOverlay('ovGameOver');
  }
  $('bossBar').classList.remove('show');
  renderPhaseList();
}
function phaseCleared(bossBonus){
  var p=PHASES[G.phaseIdx];
  SFX.clear();
  if(p.final){ finishRun(true); return; }
  state='phaseclear';
  $('phaseClearInfo').textContent='Você derrotou '+p.boss+' e limpou "'+p.name+'". Prepare-se: a próxima frota é mais rápida e atira mais.';
  $('pcScore').textContent=fmt(G.score);
  $('pcBonus').textContent='+'+fmt(bossBonus);
  $('pcLives').textContent=G.lives;
  $('pcNext').textContent = PHASES[G.phaseIdx+1].final? 'FINAL' : PHASES[G.phaseIdx+1].n;
  showOverlay('ovPhaseClear');
  renderPhaseList();
}

/* ================= entities ================= */
function spawnEnemy(){
  var p=PHASES[G.phaseIdx];
  var roll=Math.random();
  var type='basic';
  var ph=G.phaseIdx+1;
  if(ph>=5 && roll>0.90) type='tank';
  else if(ph>=3 && roll>0.76) type='kamikaze';
  else if(ph>=2 && roll>0.58) type='shooter';
  else if(roll>0.34) type='zig';
  var x=rand(30,W-30);
  var base={x:x,y:-30,t:rand(0,6.28),fireCd:rand(1,2.4)};
  if(type==='basic'){ base.hp=1; base.r=15; base.vy=rand(95,130)*p.spd; base.vx=0; base.pts=100; }
  if(type==='zig'){ base.hp=2; base.r=15; base.vy=rand(85,115)*p.spd; base.vx=0; base.amp=rand(40,80); base.pts=150; }
  if(type==='shooter'){ base.hp=3; base.r=16; base.vy=rand(65,90)*p.spd; base.vx=0; base.pts=200; }
  if(type==='kamikaze'){ base.hp=1; base.r=13; base.vy=rand(60,80)*p.spd; base.vx=0; base.pts=250; }
  if(type==='tank'){ base.hp=10; base.r=26; base.vy=rand(38,52)*p.spd; base.vx=0; base.pts=300; }
  base.type=type;
  enemies.push(base);
}
var boss=null;
function spawnBoss(){
  var p=PHASES[G.phaseIdx];
  boss={ x:W/2, y:-70, targetY:96, r:p.final?54:44, hp:p.bossHp, maxHp:p.bossHp, t:0, fireCd:1.2, fireCd2:2.6, spawnCd:6, dir:1, final:!!p.final, name:p.boss };
  $('bossName').textContent='👹 '+p.boss;
  $('bossBar').classList.add('show');
  SFX.bossWarn();
  toast('⚠ CHEFÃO ⚠', p.boss, 'var(--red)');
  $('canvasWrap').classList.remove('warn-flash'); void $('canvasWrap').offsetWidth; $('canvasWrap').classList.add('warn-flash');
}
function explode(x,y,color,n,big){
  for(var i=0;i<(n||14);i++){
    var a=Math.random()*6.283, sp=rand(30,big?260:170);
    parts.push({x:x,y:y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:rand(0.3,big?0.9:0.6),max:0.9,color:color,size:rand(1.5,big?4.5:3.2)});
  }
}
function maybeDrop(x,y){
  var r=Math.random();
  var kind=null;
  if(r<0.10) kind='weapon';
  else if(r<0.16) kind='shield';
  else if(r<0.21) kind='bomb';
  else if(r<0.23) kind='life';
  if(kind) powers.push({x:x,y:y,vy:95,r:12,kind:kind,t:0});
}
function damagePlayer(){
  if(player.invuln>0 || player.shieldT>0 || !player.alive) return;
  G.lives--; G.cleanTime=0; G.mult=1; G.survivalAcc=0;
  player.weapon=Math.max(1,player.weapon-1);
  explode(player.x,player.y,'#ff2e4d',22,true);
  G.shake=10; SFX.hit();
  updateHUD();
  if(G.lives<0){ player.alive=false; explode(player.x,player.y,'#ffd60a',40,true); SFX.bigBoom(); setTimeout(function(){ if(state==='playing') finishRun(false); },650); }
  else { player.invuln=2.2; player.x=W/2; player.y=H-90; toast('ATINGIDO!','Vidas restantes: '+G.lives,'var(--red)'); }
}
function useBomb(){
  if(state!=='playing' || !G || G.bombs<=0) return;
  G.bombs--; SFX.bomb(); G.shake=14;
  enemies.slice().forEach(function(e){ e.hp-=6; if(e.hp<=0) killEnemy(e,true); });
  enemies=enemies.filter(function(e){return e.hp>0;});
  if(boss){ boss.hp-=28; explode(boss.x,boss.y,'#ffd60a',26,true); if(boss.hp<=0) killBoss(); }
  ebullets=[];
  powers.forEach(function(pw){});
  explode(player.x,player.y-40,'#38bdf8',30,true);
  updateHUD();
}
function useShield(){
  if(state!=='playing' || !player || player.shieldCd>0 || player.shieldT>0) return;
  player.shieldT=3; player.shieldCd=9; SFX.power(); updateHUD();
}
function killEnemy(e,byBomb){
  G.kills++; addScore(e.pts);
  explode(e.x,e.y, e.type==='tank'?'#38bdf8':(e.type==='kamikaze'?'#39ff5a':'#ff7a45'), e.type==='tank'?26:14, e.type==='tank');
  SFX.boom();
  if(!byBomb) maybeDrop(e.x,e.y);
}
function killBoss(){
  var p=PHASES[G.phaseIdx];
  var bonus = p.final? 5000 : (1000 + 200*p.n);
  explode(boss.x,boss.y,'#ffd60a',60,true); explode(boss.x,boss.y,'#ff2e4d',40,true);
  SFX.bigBoom(); G.shake=16;
  addScore(bonus);
  G.bombs=Math.min(5,G.bombs+1);
  boss=null; $('bossBar').classList.remove('show');
  G.bossDefeated=true;
  setTimeout(function(){ if(state==='playing') phaseCleared(bonus); },800);
}

/* ================= update ================= */
// Movimento da nave — velocidade única e constante para TODOS os controles
// (teclado, D-pad e manche), sem inércia: apertou, anda na velocidade cheia do
// nível escolhido; soltou, para na hora. O manche fornece só a DIREÇÃO.
function moveShip(dt){
  var mvx=0, mvy=0;
  if(keys.ArrowLeft||keys.a) mvx-=1;
  if(keys.ArrowRight||keys.d) mvx+=1;
  if(keys.ArrowUp||keys.w) mvy-=1;
  if(keys.ArrowDown||keys.s) mvy+=1;
  if(joy.x||joy.y){ mvx+=joy.x; mvy+=joy.y; }
  if(mvx||mvy){
    var mlen=Math.sqrt(mvx*mvx+mvy*mvy);
    mvx/=mlen; mvy/=mlen; // normaliza: diagonal não é mais rápida que o movimento reto
    player.x=clamp(player.x+mvx*player.speed*dt, 20, W-20);
    player.y=clamp(player.y+mvy*player.speed*dt, H*0.35, H-24);
  }
}
function update(dt){
  // stars always drift
  stars.forEach(function(s){ s.y+=s.v*dt*(state==='playing'?1.9:1); if(s.y>H){s.y=-2; s.x=Math.random()*W;} });
  if(state==='setup'){ // apresentação de teste: só mover a nave, sem inimigos nem dano
    if(player && player.alive) moveShip(dt);
    updateParts(dt); return;
  }
  if(state!=='playing' || !G) { updateParts(dt); return; }

  var p=PHASES[G.phaseIdx];
  G.time+=dt;

  // survival scoring
  if(player.alive){
    G.cleanTime+=dt; G.survivalAcc+=dt;
    G.mult = clamp(1+Math.floor(G.cleanTime/5),1,5);
    while(G.survivalAcc>=1){ G.survivalAcc-=1; addScore(15*G.mult); }
  }

  // player movement — mesma função da apresentação de teste (moveShip)
  moveShip(dt);
  if(player.invuln>0) player.invuln-=dt;
  if(player.shieldT>0) player.shieldT-=dt;
  if(player.shieldCd>0) player.shieldCd-=dt;

  // shooting
  player.fireCd-=dt;
  if((keys.z||keys[' ']||joy.firing) && player.alive && player.fireCd<=0){
    player.fireCd = player.weapon>=3? 0.13 : 0.16;
    var bx=player.x, by=player.y-18;
    if(player.weapon===1){ bullets.push({x:bx,y:by,vx:0,vy:-560,r:4}); }
    else if(player.weapon===2){ bullets.push({x:bx-9,y:by+4,vx:0,vy:-560,r:4}); bullets.push({x:bx+9,y:by+4,vx:0,vy:-560,r:4}); }
    else { bullets.push({x:bx,y:by,vx:0,vy:-580,r:4}); bullets.push({x:bx-11,y:by+5,vx:-90,vy:-520,r:4}); bullets.push({x:bx+11,y:by+5,vx:90,vy:-520,r:4}); }
    SFX.shoot();
  }

  // waves -> boss
  if(!G.bossSpawned){
    G.waveTimer-=dt;
    G.spawnTimer-=dt;
    if(G.waveTimer>0 && G.spawnTimer<=0){ spawnEnemy(); G.spawnTimer=p.spawn*rand(0.7,1.25); }
    if(G.waveTimer<=0 && !boss){
      G.bossSpawned=true; spawnBoss();
    }
  }

  // enemies
  enemies.forEach(function(e){
    e.t+=dt;
    if(e.type==='zig'){ e.y+=e.vy*dt; e.x+=Math.sin(e.t*3.2)*e.amp*dt; }
    else if(e.type==='kamikaze'){
      e.y+=e.vy*dt;
      if(e.y>60 && player.alive){ var dx=player.x-e.x; e.x+=clamp(dx,-1,1)*130*dt; e.y+=95*dt; }
    } else { e.y+=e.vy*dt; e.x+=(e.vx||0)*dt; }
    if(e.type==='shooter' || e.type==='tank'){
      e.fireCd-=dt;
      if(e.fireCd<=0 && e.y>0 && e.y<H*0.6 && player.alive){
        e.fireCd = e.type==='tank'? 1.5 : rand(1.6,2.6);
        var dx=player.x-e.x, dy=player.y-e.y, len=Math.sqrt(dx*dx+dy*dy)||1, sp=e.type==='tank'?215:185;
        ebullets.push({x:e.x,y:e.y+e.r,vx:dx/len*sp,vy:dy/len*sp,r:5});
        if(e.type==='tank'){ ebullets.push({x:e.x-14,y:e.y+e.r,vx:dx/len*sp-40,vy:dy/len*sp,r:5}); ebullets.push({x:e.x+14,y:e.y+e.r,vx:dx/len*sp+40,vy:dy/len*sp,r:5}); }
      }
    }
  });
  enemies=enemies.filter(function(e){ return e.y<H+50 && e.hp>0; });

  // boss
  if(boss){
    boss.t+=dt;
    if(boss.y<boss.targetY) boss.y+=70*dt;
    else {
      boss.x += Math.sin(boss.t*(boss.final?0.9:0.7)) * (boss.final?95:70) * dt;
      boss.x = clamp(boss.x, boss.r+8, W-boss.r-8);
      boss.fireCd-=dt; boss.fireCd2-=dt; boss.spawnCd-=dt;
      var hpFrac=boss.hp/boss.maxHp;
      if(boss.fireCd<=0 && player.alive){
        boss.fireCd = boss.final? (hpFrac<0.5?0.55:0.8) : Math.max(0.65, 1.25 - G.phaseIdx*0.05);
        var dx=player.x-boss.x, dy=player.y-boss.y, len=Math.sqrt(dx*dx+dy*dy)||1, sp=235;
        ebullets.push({x:boss.x,y:boss.y+boss.r*0.6,vx:dx/len*sp,vy:dy/len*sp,r:5});
        if(G.phaseIdx>=3 || boss.final){ ebullets.push({x:boss.x-16,y:boss.y+boss.r*0.6,vx:dx/len*sp-55,vy:dy/len*sp,r:5}); ebullets.push({x:boss.x+16,y:boss.y+boss.r*0.6,vx:dx/len*sp+55,vy:dy/len*sp,r:5}); }
      }
      if(boss.fireCd2<=0 && player.alive && (G.phaseIdx>=4 || boss.final)){
        boss.fireCd2 = boss.final? 3.1 : 4.2;
        var n = boss.final? 14 : 10;
        for(var i=0;i<n;i++){ var a=(i/n)*6.283 + boss.t; ebullets.push({x:boss.x,y:boss.y,vx:Math.cos(a)*130,vy:Math.sin(a)*130+55,r:5}); }
      }
      if(boss.spawnCd<=0 && (G.phaseIdx>=6 || boss.final)){
        boss.spawnCd = boss.final? 5 : 7;
        spawnEnemy(); spawnEnemy();
      }
    }
    $('bossFill').style.width = clamp(boss.hp/boss.maxHp*100,0,100)+'%';
    $('bossHpText').textContent = Math.max(0,Math.ceil(boss.hp))+' HP';
  }

  // bullets
  bullets.forEach(function(b){ b.x+=b.vx*dt; b.y+=b.vy*dt; });
  bullets=bullets.filter(function(b){ return b.y>-20 && b.x>-20 && b.x<W+20; });
  ebullets.forEach(function(b){ b.x+=b.vx*dt; b.y+=b.vy*dt; });
  ebullets=ebullets.filter(function(b){ return b.y<H+20 && b.y>-30 && b.x>-20 && b.x<W+20; });

  // powerups
  powers.forEach(function(pw){ pw.t+=dt; pw.y+=pw.vy*dt; pw.x+=Math.sin(pw.t*3)*22*dt; });
  powers=powers.filter(function(pw){ return pw.y<H+24; });

  // collisions: bullets vs enemies/boss
  bullets.forEach(function(b){
    if(b.dead) return;
    for(var i=0;i<enemies.length;i++){
      var e=enemies[i], dx=b.x-e.x, dy=b.y-e.y;
      if(dx*dx+dy*dy < (b.r+e.r)*(b.r+e.r)){ b.dead=true; e.hp-=1; explode(b.x,b.y,'#ffe14d',3,false); if(e.hp<=0) killEnemy(e,false); break; }
    }
    if(!b.dead && boss && boss.y>0){
      var dx2=b.x-boss.x, dy2=b.y-boss.y;
      if(dx2*dx2+dy2*dy2 < (b.r+boss.r)*(b.r+boss.r)){ b.dead=true; boss.hp-=1; explode(b.x,b.y,'#ffe14d',3,false); if(boss.hp<=0) killBoss(); }
    }
  });
  bullets=bullets.filter(function(b){return !b.dead;});
  enemies=enemies.filter(function(e){return e.hp>0;});

  // collisions: enemies vs player
  if(player.alive){
    enemies.forEach(function(e){
      var dx=e.x-player.x, dy=e.y-player.y;
      if(dx*dx+dy*dy < (e.r+player.r-3)*(e.r+player.r-3)){ e.hp=0; killEnemySilent(e); damagePlayer(); }
    });
    enemies=enemies.filter(function(e){return e.hp>0;});
    ebullets.forEach(function(b){
      var dx=b.x-player.x, dy=b.y-player.y;
      if(dx*dx+dy*dy < (b.r+player.r-3)*(b.r+player.r-3)){ b.dead=true; damagePlayer(); }
    });
    ebullets=ebullets.filter(function(b){return !b.dead;});
    if(boss && boss.y>0){
      var dx=boss.x-player.x, dy=boss.y-player.y;
      if(dx*dx+dy*dy < (boss.r+player.r-6)*(boss.r+player.r-6)){ damagePlayer(); }
    }
    // powerups pickup
    powers.forEach(function(pw){
      var dx=pw.x-player.x, dy=pw.y-player.y;
      if(dx*dx+dy*dy < (pw.r+player.r+6)*(pw.r+player.r+6)){
        pw.dead=true; SFX.power();
        if(pw.kind==='weapon'){ player.weapon=Math.min(3,player.weapon+1); toast('ARMA MELHORADA!','Nível '+player.weapon,'var(--yellow)'); addScore(50); }
        if(pw.kind==='shield'){ player.shieldCd=0; player.shieldT=3; toast('ESCUDO ATIVO!','3 segundos de proteção','var(--blue)'); addScore(50); }
        if(pw.kind==='bomb'){ G.bombs=Math.min(5,G.bombs+1); toast('+1 BOMBA','Você tem '+G.bombs+' bombas','var(--yellow)'); addScore(50); }
        if(pw.kind==='life'){ if(G.lives<6){ G.lives++; toast('+1 VIDA!','Vidas: '+G.lives,'var(--green)'); SFX.life(); } else addScore(300); }
        updateHUD();
      }
    });
    powers=powers.filter(function(pw){return !pw.dead;});
  }

  updateParts(dt);
  if(G.shake>0) G.shake=Math.max(0,G.shake-dt*26);
  updateHUD();
}
function killEnemySilent(e){ explode(e.x,e.y,'#ff7a45',14,false); SFX.boom(); }
function updateParts(dt){
  parts.forEach(function(pt){ pt.x+=pt.vx*dt; pt.y+=pt.vy*dt; pt.vx*=(1-1.6*dt); pt.vy*=(1-1.6*dt); pt.life-=dt; });
  parts=parts.filter(function(pt){return pt.life>0;});
}

/* ================= draw ================= */
function drawShip(x,y,scale,shield,invuln,flame){
  ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale);
  if(invuln && Math.floor(performance.now()/90)%2===0) ctx.globalAlpha=0.35;
  // flame
  if(flame){ ctx.fillStyle='#ff9f1c'; ctx.beginPath(); ctx.moveTo(-5,16); ctx.lineTo(0,16+10+Math.random()*8); ctx.lineTo(5,16); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.moveTo(-2.5,16); ctx.lineTo(0,16+6+Math.random()*5); ctx.lineTo(2.5,16); ctx.closePath(); ctx.fill(); }
  // wings
  ctx.fillStyle='#2563eb';
  ctx.beginPath(); ctx.moveTo(0,-6); ctx.lineTo(-19,14); ctx.lineTo(-8,16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0,-6); ctx.lineTo(19,14); ctx.lineTo(8,16); ctx.closePath(); ctx.fill();
  // body
  var grad=ctx.createLinearGradient(0,-20,0,16); grad.addColorStop(0,'#e0f2fe'); grad.addColorStop(0.45,'#38bdf8'); grad.addColorStop(1,'#1d4ed8');
  ctx.fillStyle=grad;
  ctx.beginPath(); ctx.moveTo(0,-21); ctx.lineTo(7,4); ctx.lineTo(9,15); ctx.lineTo(-9,15); ctx.lineTo(-7,4); ctx.closePath(); ctx.fill();
  // cockpit
  ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.ellipse(0,-6,3.4,6.5,0,0,6.283); ctx.fill();
  // wing tips
  ctx.fillStyle='#ff2e4d'; ctx.fillRect(-19,11,4,5); ctx.fillRect(15,11,4,5);
  ctx.restore();
  if(shield){
    ctx.save(); ctx.strokeStyle='rgba(56,189,248,0.9)'; ctx.lineWidth=2.5;
    ctx.beginPath(); ctx.arc(x,y,26+Math.sin(performance.now()/140)*2,0,6.283); ctx.stroke();
    ctx.strokeStyle='rgba(56,189,248,0.3)'; ctx.beginPath(); ctx.arc(x,y,31,0,6.283); ctx.stroke(); ctx.restore();
  }
}
function drawEnemy(e){
  ctx.save(); ctx.translate(e.x,e.y);
  if(e.type==='basic'){
    ctx.fillStyle='#ff2e4d';
    ctx.beginPath(); ctx.moveTo(0,16); ctx.lineTo(-13,-9); ctx.lineTo(-5,-13); ctx.lineTo(5,-13); ctx.lineTo(13,-9); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(0,0,3.6,0,6.283); ctx.fill();
  } else if(e.type==='zig'){
    ctx.fillStyle='#ffb703';
    ctx.beginPath(); ctx.moveTo(0,15); ctx.lineTo(-14,2); ctx.lineTo(-7,-12); ctx.lineTo(7,-12); ctx.lineTo(14,2); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#111'; ctx.beginPath(); ctx.arc(0,-1,3.4,0,6.283); ctx.fill();
  } else if(e.type==='shooter'){
    ctx.fillStyle='#7c3aed';
    ctx.beginPath(); ctx.moveTo(0,17); ctx.lineTo(-15,6); ctx.lineTo(-11,-13); ctx.lineTo(11,-13); ctx.lineTo(15,6); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#38bdf8'; ctx.beginPath(); ctx.arc(0,2,4.4,0,6.283); ctx.fill();
    ctx.fillStyle='#e0f2fe'; ctx.fillRect(-2,12,4,7);
  } else if(e.type==='kamikaze'){
    ctx.fillStyle='#39ff5a';
    ctx.beginPath(); ctx.moveTo(0,16); ctx.lineTo(-9,-4); ctx.lineTo(0,-13); ctx.lineTo(9,-4); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ff2e4d'; ctx.beginPath(); ctx.arc(0,2,3.2,0,6.283); ctx.fill();
    if(Math.floor(performance.now()/160)%2===0){ ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(0,2,5.4,0,6.283); ctx.globalAlpha=0.4; ctx.fill(); ctx.globalAlpha=1; }
  } else if(e.type==='tank'){
    ctx.fillStyle='#1e40af';
    ctx.beginPath(); ctx.moveTo(0,26); ctx.lineTo(-24,10); ctx.lineTo(-20,-18); ctx.lineTo(20,-18); ctx.lineTo(24,10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#38bdf8'; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle='#0ea5e9'; ctx.beginPath(); ctx.arc(0,0,8,0,6.283); ctx.fill();
    ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(0,0,3.6,0,6.283); ctx.fill();
    // hp mini bar
    ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(-22,-30,44,5);
    ctx.fillStyle='#39ff5a'; ctx.fillRect(-22,-30,44*clamp(e.hp/10,0,1),5);
  }
  ctx.restore();
}
function drawBoss(){
  if(!boss) return;
  ctx.save(); ctx.translate(boss.x,boss.y);
  var r=boss.r, fin=boss.final;
  var pulse = 1 + Math.sin(boss.t*3)*0.02; ctx.scale(pulse,pulse);
  // side pods
  ctx.fillStyle= fin? '#7f1d2e' : '#3b0764';
  ctx.beginPath(); ctx.ellipse(-r*0.95,6,r*0.34,r*0.5,0,0,6.283); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r*0.95,6,r*0.34,r*0.5,0,0,6.283); ctx.fill();
  ctx.fillStyle='#ff2e4d'; ctx.beginPath(); ctx.arc(-r*0.95,10,5,0,6.283); ctx.arc(r*0.95,10,5,0,6.283); ctx.fill();
  // hull
  var grad=ctx.createLinearGradient(0,-r,0,r); grad.addColorStop(0, fin?'#450a16':'#1e1b4b'); grad.addColorStop(0.55, fin?'#991b2e':'#4c1d95'); grad.addColorStop(1, fin?'#450a16':'#1e1b4b');
  ctx.fillStyle=grad;
  ctx.beginPath(); ctx.moveTo(0,r); ctx.lineTo(-r*0.72,r*0.35); ctx.lineTo(-r*0.9,-r*0.4); ctx.lineTo(-r*0.4,-r*0.85); ctx.lineTo(r*0.4,-r*0.85); ctx.lineTo(r*0.9,-r*0.4); ctx.lineTo(r*0.72,r*0.35); ctx.closePath(); ctx.fill();
  ctx.strokeStyle= fin? '#ff2e4d' : '#a78bfa'; ctx.lineWidth=2.5; ctx.stroke();
  // core
  var coreR = r*0.3 + Math.sin(boss.t*4)*2;
  ctx.fillStyle='rgba(255,214,10,0.25)'; ctx.beginPath(); ctx.arc(0,0,coreR+9,0,6.283); ctx.fill();
  ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(0,0,coreR,0,6.283); ctx.fill();
  ctx.fillStyle='#ff2e4d'; ctx.beginPath(); ctx.arc(0,0,coreR*0.45,0,6.283); ctx.fill();
  // cannons
  ctx.fillStyle='#e5e7eb'; ctx.fillRect(-r*0.45,r*0.5,6,12); ctx.fillRect(r*0.45-6,r*0.5,6,12); ctx.fillRect(-3,r*0.62,6,14);
  ctx.restore();
}
function drawPower(pw){
  var icons={weapon:'⬆',shield:'🛡',bomb:'💣',life:'❤️'};
  var colors={weapon:'#ffd60a',shield:'#38bdf8',bomb:'#ff8fa0',life:'#ff2e4d'};
  ctx.save(); ctx.translate(pw.x,pw.y);
  ctx.fillStyle='rgba(5,9,20,0.9)'; ctx.strokeStyle=colors[pw.kind]; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(0,0,13,0,6.283); ctx.fill(); ctx.stroke();
  ctx.font='13px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(icons[pw.kind],0,1);
  ctx.restore();
}
function draw(){
  ctx.clearRect(0,0,W,H);
  var bg=ctx.createLinearGradient(0,0,0,H); bg.addColorStop(0,'#02020e'); bg.addColorStop(0.6,'#030612'); bg.addColorStop(1,'#050a1e');
  ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
  // nebula blobs (static-ish, subtle)
  ctx.fillStyle='rgba(37,99,235,0.07)'; ctx.beginPath(); ctx.ellipse(90,150,130,80,0.4,0,6.283); ctx.fill();
  ctx.fillStyle='rgba(255,46,77,0.05)'; ctx.beginPath(); ctx.ellipse(400,470,140,90,-0.3,0,6.283); ctx.fill();
  // stars
  stars.forEach(function(s){ ctx.globalAlpha=0.35+s.s*0.3; ctx.fillStyle='#dbeafe'; ctx.fillRect(s.x,s.y,s.s,s.s*2.2); });
  ctx.globalAlpha=1;

  ctx.save();
  if(G && G.shake>0) ctx.translate(rand(-G.shake,G.shake)*0.5, rand(-G.shake,G.shake)*0.5);

  powers.forEach(drawPower);
  enemies.forEach(drawEnemy);
  drawBoss();

  // enemy bullets
  ebullets.forEach(function(b){
    ctx.fillStyle='rgba(255,46,77,0.3)'; ctx.beginPath(); ctx.arc(b.x,b.y,9,0,6.283); ctx.fill();
    ctx.fillStyle='#ff5c77'; ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,6.283); ctx.fill();
    ctx.fillStyle='#ffe4e9'; ctx.beginPath(); ctx.arc(b.x,b.y,2,0,6.283); ctx.fill();
  });
  // player bullets
  bullets.forEach(function(b){
    ctx.fillStyle='rgba(255,214,10,0.3)'; ctx.fillRect(b.x-4,b.y-13,8,18);
    ctx.fillStyle='#ffd60a'; ctx.fillRect(b.x-2,b.y-11,4,14);
  });
  // player
  if(player && player.alive && state!=='menu') drawShip(player.x,player.y,1,player.shieldT>0,player.invuln>0,true);
  // particles
  parts.forEach(function(pt){
    ctx.globalAlpha=clamp(pt.life/pt.max,0,1); ctx.fillStyle=pt.color;
    ctx.fillRect(pt.x-pt.size/2,pt.y-pt.size/2,pt.size,pt.size);
  });
  ctx.globalAlpha=1;
  ctx.restore();

  // wave progress hint during wave phase
  if(state==='playing' && G && !G.bossSpawned){
    ctx.fillStyle='rgba(5,9,20,0.75)'; ctx.fillRect(10,H-26,150,16);
    ctx.fillStyle='#1c2a52'; ctx.fillRect(12,H-24,146,12);
    ctx.fillStyle='#38bdf8';
    var p=PHASES[G.phaseIdx]; var frac=clamp(1-(G.waveTimer/p.wave),0,1);
    ctx.fillRect(12,H-24,146*frac,12);
    ctx.fillStyle='#eef2ff'; ctx.font='700 10px Rajdhani, sans-serif'; ctx.textAlign='left';
    ctx.fillText('CHEFÃO EM ' + Math.ceil(Math.max(0,G.waveTimer)) + 's', 166, H-14);
  }
  if(state==='playing' && G && boss){
    ctx.fillStyle='rgba(238,242,255,0.85)'; ctx.font='700 11px Rajdhani, sans-serif'; ctx.textAlign='center';
    ctx.fillText('Destrua o chefão para avançar de fase!', W/2, H-14);
  }
}

/* ================= loop ================= */
var lastT=0, chromePlaying=null, chromeSetup=null;
function loop(ts){
  var dt=Math.min(0.033,(ts-lastT)/1000||0.016); lastT=ts;
  // topo minimizado durante a partida e na tela de velocidade; volta sozinho no menu e no fim do jogo
  var playingNow = (state==='playing'||state==='paused'||state==='setup');
  if(playingNow!==chromePlaying){
    chromePlaying=playingNow;
    document.body.classList.toggle('is-playing', playingNow);
    if(playingNow){ window.scrollTo(0,0); }
  }
  var setupNow = (state==='setup');
  if(setupNow!==chromeSetup){
    chromeSetup=setupNow;
    document.body.classList.toggle('is-setup', setupNow);
  }
  update(dt); draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ================= input ================= */
document.addEventListener('keydown',function(e){
  var k=e.key;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].indexOf(k)>=0) e.preventDefault();
  if(k===' ') keys[' ']=true;
  else if(k.length===1) keys[k.toLowerCase()]=true;
  else keys[k]=true;

  if(k.toLowerCase()==='z') keys.z=true;
  if(k.toLowerCase()==='x'){ if(!e.repeat) useBomb(); }
  if(k.toLowerCase()==='c'){ if(!e.repeat) useShield(); }
  if(k.toLowerCase()==='p' || k==='Escape'){
    if(state==='playing') pauseGame();
    else if(state==='paused') resumeGame();
  }
  if(k.toLowerCase()==='r'){
    if(state==='playing'||state==='paused') restartPhase();
  }
  if(state==='setup' && ['1','2','3','4','5'].indexOf(k)>=0){ applySpeed(parseInt(k,10)); showSpeedTest(); }
  if(k==='Enter'){
    // na tela de velocidade, NENHUMA tecla fecha a tela: só o botão "Iniciar aventura"
    if(state==='menu') openSpeedSetup();
    else if(state==='phaseclear') nextPhase();
    else if(state==='gameover'||state==='victory') openSpeedSetup();
  }
});
document.addEventListener('keyup',function(e){
  var k=e.key;
  if(k===' ') keys[' ']=false;
  else if(k.length===1) keys[k.toLowerCase()]=false;
  else keys[k]=false;
});
// touch buttons
document.querySelectorAll('.tbtn').forEach(function(btn){
  var k=btn.getAttribute('data-k');
  function on(e){ e.preventDefault(); btn.classList.add('on');
    if(k==='up')keys.ArrowUp=true; if(k==='down')keys.ArrowDown=true; if(k==='left')keys.ArrowLeft=true; if(k==='right')keys.ArrowRight=true;
    if(k==='z')keys.z=true; if(k==='x')useBomb(); if(k==='c')useShield();
    ac();
  }
  function off(e){ if(e) e.preventDefault(); btn.classList.remove('on');
    if(k==='up')keys.ArrowUp=false; if(k==='down')keys.ArrowDown=false; if(k==='left')keys.ArrowLeft=false; if(k==='right')keys.ArrowRight=false;
    if(k==='z')keys.z=false;
  }
  btn.addEventListener('pointerdown',on);
  btn.addEventListener('pointerup',off);
  btn.addEventListener('pointerleave',off);
  btn.addEventListener('pointercancel',off);
});
// virtual joystick (manche): empurre o knob para mover a nave; empurrar também atira
var stickEl=$('stick'), knobEl=$('stickKnob'), stickId=null;
function stickMove(e){
  // usa o evento mais recente do navegador (coalesced) para não ficar um passo atrás do dedo
  var ev=e;
  if(e.getCoalescedEvents){ var co=e.getCoalescedEvents(); if(co && co.length) ev=co[co.length-1]; }
  var r=stickEl.getBoundingClientRect();
  var max=r.width/2-4;
  var dx=ev.clientX-(r.left+r.width/2), dy=ev.clientY-(r.top+r.height/2);
  var len=Math.sqrt(dx*dx+dy*dy);
  if(len>max){ dx*=max/len; dy*=max/len; len=max; }
  knobEl.style.transform='translate3d(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px), 0)';
  var DEAD=4; // zona morta pequena: a nave responde ao primeiro toque de inclinação
  if(len<DEAD){ joy.x=0; joy.y=0; joy.firing=false; }
  else {
    // Manche = só DIREÇÃO: vetor normalizado (magnitude 1), independente de
    // quanto o jogador inclinou. A velocidade é sempre a mesma constante.
    joy.x=dx/len; joy.y=dy/len; joy.firing=true;
    // resposta imediata: move a nave já neste evento, sem esperar o próximo quadro,
    // na mesma velocidade constante dos demais controles
    if((state==='playing'||state==='setup') && player && player.alive){
      player.x=clamp(player.x+joy.x*player.speed*(1/60), 20, W-20);
      player.y=clamp(player.y+joy.y*player.speed*(1/60), H*0.35, H-24);
    }
  }
}
function stickReset(){
  stickId=null; joy.x=0; joy.y=0; joy.firing=false;
  knobEl.style.transform='translate(-50%,-50%)';
  stickEl.classList.remove('on');
}
stickEl.addEventListener('pointerdown',function(e){
  e.preventDefault(); stickId=e.pointerId;
  try{ stickEl.setPointerCapture(e.pointerId); }catch(err){}
  stickEl.classList.add('on'); stickMove(e); ac();
});
stickEl.addEventListener('pointermove',function(e){ if(stickId===e.pointerId) stickMove(e); });
stickEl.addEventListener('pointerup',function(e){ if(stickId===e.pointerId) stickReset(); });
stickEl.addEventListener('pointercancel',function(e){ if(stickId===e.pointerId) stickReset(); });
// drag on canvas to move (touch/mouse)
var dragging=false;
canvas.addEventListener('pointerdown',function(e){ dragging=true; movePlayerTo(e); });
canvas.addEventListener('pointermove',function(e){ if(dragging) movePlayerTo(e); });
window.addEventListener('pointerup',function(){ dragging=false; });
function movePlayerTo(e){
  if((state!=='playing'&&state!=='setup')||!player) return;
  var r=canvas.getBoundingClientRect();
  player.x=clamp((e.clientX-r.left)/r.width*W,20,W-20);
  player.y=clamp((e.clientY-r.top)/r.height*H,H*0.3,H-24);
  keys.z=true; // auto-fire while dragging
  clearTimeout(movePlayerTo._t);
  movePlayerTo._t=setTimeout(function(){ if(!document.querySelector('.tbtn.z.on')) keys.z=false; },120);
}

/* ================= buttons ================= */
function nextPhase(){
  if(state!=='phaseclear'||!G) return;
  var idx=G.phaseIdx+1;
  startPhase(idx,false);
  if(player.weapon<G.phaseStartWeapon) player.weapon=G.phaseStartWeapon;
  G.phaseStartScore=G.score; G.phaseStartLives=G.lives; G.phaseStartBombs=G.bombs; G.phaseStartWeapon=player.weapon;
  state='playing'; showOverlay(null);
  var p=PHASES[idx];
  if(p.final){ toast('☠ DESAFIO FINAL ☠','Destrua a '+p.boss,'var(--red)'); SFX.bossWarn(); }
  else toast('FASE '+p.n, p.name);
  renderPhaseList(); updateHUD();
}
$('btnStart').addEventListener('click',openSpeedSetup);
$('btnAdventure').addEventListener('click',function(){
  // ÚNICO jeito de sair da tela de velocidade: este botão. Aplica e salva o
  // nível escolhido (speedLevel fica na sessão) e começa a partida.
  if(state==='setup') startGame();
});
$('btnAdventure2').addEventListener('click',function(){ if(state==='setup') startGame(); });
$('btnTestSpeed').addEventListener('click',showSpeedTest);
$('btnChangeSpeed').addEventListener('click',showSpeedPicker);
document.querySelectorAll('.speed-opt').forEach(function(b){
  b.addEventListener('click',function(){ applySpeed(parseInt(b.getAttribute('data-level'),10)); showSpeedTest(); });
});
$('btnPlay2').addEventListener('click',function(){
  if(state==='menu'||state==='gameover'||state==='victory') openSpeedSetup();
  else if(state==='paused') resumeGame();
  else if(state==='phaseclear') nextPhase();
});
$('btnPause').addEventListener('click',function(){ if(state==='playing') pauseGame(); else if(state==='paused') resumeGame(); });
$('btnMiniPause').addEventListener('click',function(){ if(state==='playing') pauseGame(); else if(state==='paused') resumeGame(); });
$('btnMiniRestart').addEventListener('click',function(){ if(G&&(state==='playing'||state==='paused')) restartPhase(); });
$('btnRestart').addEventListener('click',function(){ if(G&&(state==='playing'||state==='paused'||state==='phaseclear')) restartPhase(); });
$('btnResume').addEventListener('click',resumeGame);
$('btnRestartFromPause').addEventListener('click',restartPhase);
$('btnQuitFromPause').addEventListener('click',quitToMenu);
$('btnNextPhase').addEventListener('click',nextPhase);
$('btnAgain').addEventListener('click',openSpeedSetup);
$('btnAgainVic').addEventListener('click',openSpeedSetup);
$('btnMenuFromOver').addEventListener('click',quitToMenu);
$('btnMenuFromVic').addEventListener('click',quitToMenu);
$('btnResetRank').addEventListener('click',function(){ ranking=[]; renderRanking(); refreshBest(); });
$('btnSound').addEventListener('click',function(){
  soundOn=!soundOn;
  $('btnSound').textContent = soundOn? '🔊 Som: ligado' : '🔇 Som: desligado';
  if(soundOn) SFX.power();
});
$('pilotName').addEventListener('keydown',function(e){ e.stopPropagation(); if(e.key==='Enter'){ openSpeedSetup(); } });
document.addEventListener('pointerdown',function(){ ac(); },{once:true});

/* init */
refreshBest(); renderRanking(); renderPhaseList();
player=newPlayer();
})();
