// --- Variables y canvas ---
const canvas = document.getElementById('lienzo');
const ctx = canvas.getContext('2d');

const estado = {
  avion: { activo: false, t: 0, dir: 1, ultimaMarca: 0 },
  datos: null,
  circle: null,
  line: null,
  quad: null,
  inters: null,
  puntosRecta: null,
  vista: null
};

// --- Utilidades ---
function leerNumero(id) { return parseFloat(document.getElementById(id).value); }

function obtenerEntradas() {
  return {
    h: leerNumero('h'),
    k: leerNumero('k'),
    r: Math.max(0.01, leerNumero('r')),
    x1: leerNumero('x1'),
    y1: leerNumero('y1'),
    x2: leerNumero('x2'),
    y2: leerNumero('y2')
  };
}

function fmt(n) { return n.toFixed(2); }

// --- Recta y cuadrática ---
function rectaPorDosPuntos(x1,y1,x2,y2) {
  if(x1===x2) return {tipo:'vertical', c:x1};
  const m = (y2-y1)/(x2-x1);
  const b = y1 - m*x1;
  return {tipo:'noVertical', m, b};
}

function coeficientesCuadratica(circle,line) {
  const {h,k,r} = circle;
  if(line.tipo==='noVertical'){
    const a = 1 + line.m*line.m;
    const bb = -2*h + 2*line.m*(line.b - k);
    const c = h*h + (line.b - k)*(line.b - k) - r*r;
    return {variable:'x', a, b:bb, c};
  } else {
    const a = 1;
    const bb = -2*k;
    const c = k*k + (line.c - h)*(line.c - h) - r*r;
    return {variable:'y', a, b:bb, c};
  }
}

function discriminante(a,b,c){ return b*b - 4*a*c; }

function resolverIntersecciones(circle,line,quad){
  const D = discriminante(quad.a,quad.b,quad.c);
  if(D<0) return {D,puntos:[]};
  const sqrtD = Math.sqrt(D);
  if(line.tipo==='noVertical'){
    const xA = (-quad.b+sqrtD)/(2*quad.a);
    const xB = (-quad.b-sqrtD)/(2*quad.a);
    const yA = line.m*xA+line.b;
    const yB = line.m*xB+line.b;
    return {D,puntos:D===0?[{x:xA,y:yA}]:[{x:xA,y:yA},{x:xB,y:yB}]};
  } else {
    const yA = (-quad.b+sqrtD)/(2*quad.a);
    const yB = (-quad.b-sqrtD)/(2*quad.a);
    return {D,puntos:D===0?[{x:line.c,y:yA}]:[{x:line.c,y:yA},{x:line.c,y:yB}]};
  }
}

// --- Transformación mundo -> canvas ---
function calcularEscalaYCentro(circle, puntosRecta, extras=[]){
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  function ext(x,y){ minX=Math.min(minX,x); maxX=Math.max(maxX,x); minY=Math.min(minY,y); maxY=Math.max(maxY,y); }
  ext(circle.h-circle.r,circle.k); ext(circle.h+circle.r,circle.k);
  ext(circle.h,circle.k-circle.r); ext(circle.h,circle.k+circle.r);
  puntosRecta.forEach(p=>ext(p.x,p.y));
  extras.forEach(p=>ext(p.x,p.y));
  const margen=1.5;
  minX-=margen; maxX+=margen; minY-=margen; maxY+=margen;
  const escalaX = canvas.width/(maxX-minX||1);
  const escalaY = canvas.height/(maxY-minY||1);
  const escala = Math.min(escalaX,escalaY);
  const centroMundoX = (minX+maxX)/2;
  const centroMundoY = (minY+maxY)/2;
  return {escala, centroMundoX, centroMundoY};
}

function mundoACanvas(x,y,vista){
  const {escala,centroMundoX,centroMundoY}=vista;
  const cx = canvas.width/2 + (x-centroMundoX)*escala;
  const cy = canvas.height/2 - (y-centroMundoY)*escala;
  return {cx,cy};
}

// --- Dibujo ---
function dibujar(circle,line,inters,puntosRecta,avion=null){
  const vista = calcularEscalaYCentro(circle,puntosRecta,inters.puntos);
  ctx.clearRect(0,0,canvas.width,canvas.height);

  // Circunferencia
  const pc = mundoACanvas(circle.h,circle.k,vista);
  const pr = mundoACanvas(circle.h+circle.r,circle.k,vista);
  const radioPix = Math.hypot(pr.cx-pc.cx, pr.cy-pc.cy);
  ctx.beginPath();
  ctx.arc(pc.cx,pc.cy,radioPix,0,Math.PI*2);
  ctx.strokeStyle='blue'; ctx.lineWidth=2; ctx.stroke();

  // Recta
  ctx.beginPath(); ctx.strokeStyle='red'; ctx.lineWidth=2;
  if(line.tipo==='noVertical'){
    const xLeft = circle.h - 5*circle.r; const yLeft = line.m*xLeft+line.b;
    const xRight = circle.h + 5*circle.r; const yRight = line.m*xRight+line.b;
    const p1 = mundoACanvas(xLeft,yLeft,vista); const p2 = mundoACanvas(xRight,yRight,vista);
    ctx.moveTo(p1.cx,p1.cy); ctx.lineTo(p2.cx,p2.cy);
  } else {
    const p1 = mundoACanvas(line.c,circle.k-5*circle.r,vista);
    const p2 = mundoACanvas(line.c,circle.k+5*circle.r,vista);
    ctx.moveTo(p1.cx,p1.cy); ctx.lineTo(p2.cx,p2.cy);
  }
  ctx.stroke();

  // Intersecciones
  ctx.fillStyle='green';
  inters.puntos.forEach(pt=>{
    const p=mundoACanvas(pt.x,pt.y,vista);
    ctx.beginPath(); ctx.arc(p.cx,p.cy,5,0,Math.PI*2); ctx.fill();
  });

  // Avión
  if(avion){
    const p = mundoACanvas(avion.x,avion.y,vista);
    ctx.save(); ctx.translate(p.cx,p.cy); ctx.rotate(-avion.angulo);
    ctx.fillStyle='orange'; ctx.beginPath();
    ctx.moveTo(10,0); ctx.lineTo(-6,5); ctx.lineTo(-6,-5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  return vista;
}

// --- Posición avión ---
function posicionAvion(){
  const {x1,y1,x2,y2}=estado.datos;
  const t=estado.avion.t;
  const x=x1+t*(x2-x1); const y=y1+t*(y2-y1);
  const ang = Math.atan2(y2-y1,x2-x1);
  return {x,y,angulo:ang};
}

// --- Actualizar ---
function actualizar(){
  const datos=obtenerEntradas();
  const circle={h:datos.h,k:datos.k,r:datos.r};
  const line=rectaPorDosPuntos(datos.x1,datos.y1,datos.x2,datos.y2);
  const quad=coeficientesCuadratica(circle,line);
  const inters=resolverIntersecciones(circle,line,quad);
  const puntosRecta=[{x:datos.x1,y:datos.y1},{x:datos.x2,y:datos.y2}];
  estado.datos=datos; estado.circle=circle; estado.line=line; estado.quad=quad; estado.inters=inters; estado.puntosRecta=puntosRecta;

  // Mostrar ecuaciones
  const ecuDiv=document.getElementById('ecuaciones');
  if(line.tipo==='noVertical'){
    ecuDiv.innerHTML=`Circunferencia: (x-${fmt(circle.h)})² + (y-${fmt(circle.k)})² = ${fmt(circle.r)}²<br>Recta: y=${fmt(line.m)}x+${fmt(line.b)}`;
  } else {
    ecuDiv.innerHTML=`Circunferencia: (x-${fmt(circle.h)})² + (y-${fmt(circle.k)})² = ${fmt(circle.r)}²<br>Recta: x=${fmt(line.c)}`;
  }

  // Cuadrática y discriminante
  document.getElementById('cuadratica').textContent=`Cuadrática en ${quad.variable}: ${fmt(quad.a)}·${quad.variable}² + (${fmt(quad.b)})·${quad.variable} + (${fmt(quad.c)})=0`;
  const D=inters.D; document.getElementById('discriminante').textContent=`Δ = ${fmt(D)}`;
  const ver = document.querySelector('#veredicto strong');
  if(D>0) ver.textContent='SECANTE → dron ENTRA';
  else if(D===0) ver.textContent='TANGENTE → dron ROZA';
  else ver.textContent='EXTERNA → dron EVITA';

  // Dibujo
  const posAvion=estado.avion.activo?posicionAvion():null;
  estado.vista=dibujar(circle,line,inters,puntosRecta,posAvion);
}

// --- Simulación ---
function loopAnim(ts){
  if(!estado.avion.activo) return;
  const vel=Math.max(0.01,leerNumero('velocidad'));
  if(!estado.avion.ultimaMarca) estado.avion.ultimaMarca=ts;
  const dt=(ts-estado.avion.ultimaMarca)/1000; estado.avion.ultimaMarca=ts;
  const {x1,y1,x2,y2}=estado.datos;
  const dist=Math.max(1e-6,Math.hypot(x2-x1,y2-y1));
  let deltaT=(vel*dt)/dist*estado.avion.dir;
  let t=estado.avion.t+deltaT;

  if(document.getElementById('idaVuelta').checked){
    if(t>1){ t=1-(t-1); estado.avion.dir=-1; }
    if(t<0){ t=-t; estado.avion.dir=1; }
  } else { if(t>1){ t=1; estado.avion.activo=false; } if(t<0){ t=0; estado.avion.activo=false; } }

  estado.avion.t=t;
  const posAvion=posicionAvion();
  estado.vista=dibujar(estado.circle,estado.line,estado.inters,estado.puntosRecta,posAvion);
  requestAnimationFrame(loopAnim);
}

function iniciarSimulacion(){ estado.avion.activo=true; if(estado.avion.t<0||estado.avion.t>1) estado.avion.t=0; estado.avion.ultimaMarca=0; requestAnimationFrame(loopAnim);}
function pausarSimulacion(){ estado.avion.activo=false; }
function resetVuelo(){ estado.avion.t=0; estado.avion.dir=1; actualizar(); }

// --- Eventos ---
document.getElementById('btnCalcular').addEventListener('click', actualizar);
document.getElementById('btnSimular').addEventListener('click', iniciarSimulacion);
document.getElementById('btnPausa').addEventListener('click', pausarSimulacion);
document.getElementById('btnResetVuelo').addEventListener('click', resetVuelo);
['h','k','r','x1','y1','x2','y2','velocidad','idaVuelta'].forEach(id=>document.getElementById(id).addEventListener('input', actualizar));

// Primer render
actualizar();
