// Franjas de las áreas. Con ratón se abre la que señalas. En móvil crece un
// poco la que queda en el centro de la pantalla. El alto total no cambia.
(() => {
 const lista=document.querySelector('.franjas');
 if(!lista)return;
 const franjas=[...lista.children];
 const movil=matchMedia('(max-width:860px)');
 const quieto=matchMedia('(prefers-reduced-motion: reduce)');
 for(const franja of franjas){
  const abrir=()=>{for(const otra of franjas)otra.classList.toggle('ve',otra===franja)};
  franja.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')abrir()});
  franja.addEventListener('focus',abrir);
 }
 let espera=0;
 function crecer(){
  espera=0;
  const marco=lista.getBoundingClientRect(),alto=marco.height/franjas.length;
  franjas.forEach((franja,i)=>{
   const d=(marco.top+alto*(i+.5)-innerHeight/2)/alto;
   const g=movil.matches&&!quieto.matches?1+.42*Math.exp(-d*d*1.1):1;
   franja.style.setProperty('--g',g.toFixed(3));
  });
 }
 const pedir=()=>{espera=espera||requestAnimationFrame(crecer)};
 addEventListener('scroll',pedir,{passive:true});
 addEventListener('resize',pedir);
 crecer();
})();
