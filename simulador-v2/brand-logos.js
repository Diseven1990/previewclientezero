/* Cliente Zero | original, deterministic visual identities for fictional companies.
   No external image services or brand impersonation. */
const czBrandKits = {
  restauracao:{palettes:[["#302018","#f6e1bd","#d67940"],["#17352b","#f7edda","#cf9c55"],["#f5e9d6","#702e21","#ba7048"],["#282321","#fff4db","#d6a154"]],font:"Georgia,serif",marks:[
    '<path d="M27 5c4 13-9 15-8 26 1 10 10 15 20 12 11-3 14-15 7-23-1 8-6 9-7 6-4-4 2-13-12-21Z" fill="ACC"/><path d="M32 23c2 8-5 9-5 15 1 6 8 8 12 3 4-5 0-11-7-18Z" fill="FG"/>',
    '<circle cx="32" cy="28" r="18" fill="none" stroke="FG" stroke-width="2.5"/><circle cx="32" cy="28" r="13" fill="none" stroke="ACC" stroke-width="1.5"/><path d="M22 29h20M25 24l5 5-5 5M39 24l-5 5 5 5" fill="none" stroke="FG" stroke-width="2.2" stroke-linecap="round"/>',
    '<path d="M13 34h38M16 31c0-10 7-17 16-17s16 7 16 17M32 10v4M10 39h44" fill="none" stroke="FG" stroke-width="2.5" stroke-linecap="round"/><circle cx="32" cy="9" r="2.5" fill="ACC"/>']},
  saude:{palettes:[["#f2f7f5","#12605c","#53aa99"],["#e9f3f7","#215d78","#54a7b3"],["#124e4a","#f3fffa","#7fd4b9"]],font:"Arial,sans-serif",marks:[
    '<rect x="26" y="9" width="12" height="38" rx="6" fill="ACC"/><rect x="13" y="22" width="38" height="12" rx="6" fill="FG"/><circle cx="32" cy="28" r="5" fill="BG"/>',
    '<path d="M32 44C9 32 10 17 21 14c5-2 9 1 11 5 2-4 6-7 11-5 11 3 12 18-11 30Z" fill="none" stroke="FG" stroke-width="3"/><path d="M14 29h10l4-6 6 11 4-5h12" stroke="ACC" stroke-width="3" fill="none" stroke-linecap="round"/>',
    '<path d="M32 8c11 10 20 18 14 29-5 9-22 10-28 0-6-11 3-19 14-29Z" fill="ACC"/><path d="M23 29l6 6 12-13" fill="none" stroke="FG" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>']},
  fitness:{palettes:[["#142221","#f1fbef","#b4e346"],["#1a1d29","#fff","#f67d45"],["#202020","#fff","#ed4763"],["#e8eee8","#113d30","#389b75"]],font:"Arial,sans-serif",marks:[
    '<path d="M13 39 29 16h10L23 39Z" fill="FG"/><path d="M30 39 46 16h7L37 39Z" fill="ACC"/>',
    '<path d="M9 28h14l5-12 8 25 5-13h14" fill="none" stroke="FG" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="54" cy="28" r="3" fill="ACC"/>',
    '<path d="M14 16h7v24h-7zM43 16h7v24h-7zM21 25h22v6H21z" fill="FG"/><path d="M9 22h5v12H9zM50 22h5v12h-5z" fill="ACC"/>']},
  retalho:{palettes:[["#f5ede5","#563e35","#b99171"],["#252422","#fbf4e7","#cdb092"],["#e9e4e0","#402d39","#9b728a"],["#ebece6","#34473a","#a8a575"]],font:"Georgia,serif",marks:[
    '<path d="M20 19h24l4 25H16Z" fill="none" stroke="FG" stroke-width="2"/><path d="M25 20v-6a7 7 0 0 1 14 0v6" fill="none" stroke="ACC" stroke-width="2.5" stroke-linecap="round"/>',
    '<path d="M32 9c5 13 10 20 20 20-10 0-15 7-20 20-5-13-10-20-20-20 10 0 15-7 20-20Z" fill="ACC"/><circle cx="32" cy="29" r="4" fill="FG"/>',
    '<path d="M15 43V13l17 22 17-22v30" fill="none" stroke="FG" stroke-width="2.5" stroke-linejoin="round"/><path d="M25 43h14" stroke="ACC" stroke-width="2.5" stroke-linecap="round"/>']},
  imobiliario:{palettes:[["#183849","#f6efe0","#c49b60"],["#ece9de","#394c3c","#ab8d65"],["#20362e","#f1eadb","#9dc094"]],font:"Georgia,serif",marks:[
    '<path d="M12 28 32 12l20 16M17 25v20h30V25M27 45V32h10v13" fill="none" stroke="FG" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M43 14v8" stroke="ACC" stroke-width="4"/>',
    '<path d="M14 42V25l18-15 18 15v17H14Z" fill="ACC"/><path d="M24 42V27l8-7 8 7v15" fill="none" stroke="FG" stroke-width="3"/>',
    '<circle cx="23" cy="25" r="10" fill="none" stroke="FG" stroke-width="3"/><path d="M31 33 47 49M40 42l5-5M45 47l5-5" fill="none" stroke="ACC" stroke-width="4" stroke-linecap="round"/>']},
  turismo:{palettes:[["#eef0e3","#1e5d68","#d89b5b"],["#1c4658","#fff0d7","#e5b868"],["#e6e9dc","#3c5f48","#b89756"]],font:"Georgia,serif",marks:[
    '<circle cx="32" cy="24" r="13" fill="ACC"/><path d="M9 34q12-8 23 0t23 0M9 43q12-8 23 0t23 0" stroke="FG" stroke-width="3" fill="none" stroke-linecap="round"/>',
    '<path d="m10 43 17-27 8 13 6-9 13 23Z" fill="FG"/><path d="m27 16 8 13-8 2-6-5Z" fill="ACC"/><circle cx="45" cy="13" r="5" fill="ACC"/>',
    '<circle cx="32" cy="28" r="19" stroke="FG" stroke-width="2" fill="none"/><path d="m41 16-5 16-13 8 5-16Z" fill="ACC"/><circle cx="32" cy="28" r="2.5" fill="FG"/>']},
  beleza:{palettes:[["#f3e8e6","#794b57","#dca5a9"],["#eeded1","#6d483d","#b78669"],["#34302f","#f3e7dc","#cda59a"]],font:"Georgia,serif",marks:[
    '<path d="M32 45c-11-5-17-12-17-20 6 1 13 5 17 12 4-7 11-11 17-12 0 8-6 15-17 20Z" fill="FG"/><path d="M32 34c-9-10-8-18 0-26 8 8 9 16 0 26Z" fill="ACC"/>',
    '<path d="M12 29c9-13 29-13 40 0-11 13-31 13-40 0Z" fill="none" stroke="FG" stroke-width="2.5"/><circle cx="32" cy="29" r="6" fill="ACC"/><path d="m46 12 2-5 2 5 5 2-5 2-2 5-2-5-5-2Z" fill="ACC"/>',
    '<path d="M32 10C19 24 16 29 19 38a14 14 0 0 0 26 0c3-9 0-14-13-28Z" fill="none" stroke="FG" stroke-width="2.5"/><path d="M24 35c1 5 4 8 9 9" fill="none" stroke="ACC" stroke-width="3" stroke-linecap="round"/>']},
  educacao:{palettes:[["#e8edf3","#234b69","#e4aa55"],["#183b58","#fff","#f0bf68"],["#e9f1e7","#356245","#88a67a"]],font:"Arial,sans-serif",marks:[
    '<path d="M10 18q11-4 22 3v23q-11-7-22-3ZM54 18q-11-4-22 3v23q11-7 22-3Z" fill="none" stroke="FG" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 9v7M24 12l4 5M40 12l-4 5" stroke="ACC" stroke-width="3" stroke-linecap="round"/>',
    '<path d="m8 24 24-12 24 12-24 12Z" fill="FG"/><path d="M16 31v9q16 12 32 0v-9M53 27v14" fill="none" stroke="ACC" stroke-width="3"/>',
    '<path d="M15 42V30h9v12ZM27 42V22h9v20ZM39 42V13h9v29Z" fill="FG"/><path d="m14 24 11-7 9 1 12-10" fill="none" stroke="ACC" stroke-width="2.5" stroke-linecap="round"/>']},
  tecnologia:{palettes:[["#1a223a","#ecf3fe","#71a6ff"],["#142b2b","#effff7","#5cd9b7"],["#eeeaf7","#493a75","#9781d4"],["#202433","#fff","#f69d61"]],font:"Arial,sans-serif",marks:[
    '<path d="m32 8 18 10v20L32 48 14 38V18Z" fill="none" stroke="FG" stroke-width="3"/><path d="m14 18 18 11 18-11M32 29v19" fill="none" stroke="ACC" stroke-width="3"/>',
    '<path d="M17 15h13v13H17zM34 15h13v13H34zM17 32h13v13H17z" fill="FG"/><path d="M34 32h13v13H34z" fill="ACC"/>',
    '<ellipse cx="32" cy="28" rx="22" ry="12" transform="rotate(-32 32 28)" fill="none" stroke="FG" stroke-width="2.5"/><circle cx="32" cy="28" r="8" fill="ACC"/><circle cx="48" cy="14" r="4" fill="FG"/>']},
  eventos:{palettes:[["#282132","#fff","#d99dec"],["#faf0db","#6c3556","#eaa65a"],["#212951","#fff","#7b9cf8"]],font:"Arial,sans-serif",marks:[
    '<path d="m32 7 4 15 15 4-15 4-4 16-4-16-15-4 15-4Z" fill="ACC"/><path d="m13 11 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM51 34l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="FG"/>',
    '<path d="M15 17h34v25H15Z" fill="none" stroke="FG" stroke-width="3"/><path d="m21 27 8 6 13-12M25 10l7 7 7-7" fill="none" stroke="ACC" stroke-width="3" stroke-linecap="round"/>',
    '<path d="M14 13h36v10L35 33v11h-6V33L14 23Z" fill="FG"/><path d="M19 18h26v4H19Z" fill="ACC"/>']},
  alimentar:{palettes:[["#eee6d4","#4c5737","#b77d42"],["#294935","#fcf0d9","#c8a15f"],["#f1e6d7","#7a4e32","#ba924e"]],font:"Georgia,serif",marks:[
    '<path d="M32 45V13M32 30c-2-11-7-14-16-15 0 9 6 15 16 15ZM32 37c2-11 7-14 16-15 0 9-6 15-16 15Z" fill="none" stroke="FG" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 19c-2-8 1-12 4-14 4 4 5 9 0 14Z" fill="ACC"/>',
    '<path d="M32 43C9 44 8 18 38 11c-2 9 20 15 8 26-3 4-7 6-14 6Z" fill="ACC"/><path d="M15 44 40 18M28 31l-1-10M28 31l11 2" fill="none" stroke="FG" stroke-width="2.5" stroke-linecap="round"/>',
    '<path d="M12 41q10-24 20-15t20-12v27Z" fill="FG"/><circle cx="22" cy="13" r="7" fill="ACC"/>']},
  automovel:{palettes:[["#19262d","#f5f6f6","#d8aa4d"],["#27272b","#fff","#d65049"],["#e8ebee","#273b4c","#4d8cc9"]],font:"Arial,sans-serif",marks:[
    '<path d="M9 31l7-13h32l7 13v10H9Z" fill="none" stroke="FG" stroke-width="3" stroke-linejoin="round"/><path d="M13 30h38" stroke="ACC" stroke-width="3"/><circle cx="19" cy="41" r="5" fill="FG"/><circle cx="45" cy="41" r="5" fill="FG"/>',
    '<path d="M12 40 23 18h9L22 40ZM31 40l11-22h10L41 40Z" fill="FG"/><path d="M12 44h40" stroke="ACC" stroke-width="3" stroke-linecap="round"/>',
    '<circle cx="32" cy="28" r="20" fill="none" stroke="FG" stroke-width="3"/><circle cx="32" cy="28" r="12" fill="none" stroke="ACC" stroke-width="2"/><path d="M12 28h40M32 28v20" stroke="FG" stroke-width="3"/>']}
};
function czLogoArtwork(client, full) {
  const kit=czBrandKits[client.sector]||czBrandKits.tecnologia;
  const ident=stableHash(client.id+":"+client.company);
  const [bg,fg,accent]=kit.palettes[ident%kit.palettes.length];
  const words=client.company.trim().split(/\s+/);
  let main=words.shift()||client.company,sub=words.join(" ");
  if(["Clínica","Restaurante","Ginásio","Loja"].includes(main)&&words.length){sub=main;main=words.join(" ");}
  const mark=kit.marks[Math.floor(ident/5)%kit.marks.length].replaceAll("FG",fg).replaceAll("ACC",accent).replaceAll("BG",bg);
  const safeMain=esc(main.toUpperCase()),safeSub=esc(sub.toUpperCase());
  const fontSize=Math.max(8,Math.min(15,84/(Math.max(4,main.length)*.62)));
  const subSize=Math.max(6,Math.min(8,82/(Math.max(4,sub.length)*.62)));
  const viewBox=full?"0 0 96 96":"0 0 64 64";
  const symbol=full?`<g transform="translate(16 3)">${mark}</g>`:`<g transform="translate(0 3)">${mark}</g>`;
  return `<svg class="real-brand-logo" viewBox="${viewBox}" role="img" aria-label="Logótipo de ${esc(client.company)}" style="fill:none;stroke:none"><rect width="100%" height="100%" rx="${full?12:8}" fill="${bg}"/>${symbol}${full?`<text x="48" y="66" text-anchor="middle" fill="${fg}" stroke="none" font-family="${kit.font}" font-weight="700" font-size="${fontSize}" letter-spacing=".35">${safeMain}</text><path d="M33 73h30" stroke="${accent}" stroke-width="1.5" stroke-linecap="round"/>${sub?`<text x="48" y="84" text-anchor="middle" fill="${fg}" stroke="none" font-family="Arial,sans-serif" font-size="${subSize}" letter-spacing=".55">${safeSub}</text>`:""}`:""}</svg>`;
}
projectLogo = function(client,className="") {
  const full=className.includes("brief-logo");
  return `<span class="project-logo ${className} designed-logo">${czLogoArtwork(client,full)}</span>`;
};

/* Reserve a distinct portrait for every generated client in a session.
   Order is stable: adding a referred client never changes an earlier portrait. */
const czOriginalPortrait=generatedAvatarPhoto;
const czFemaleNames=new Set(["Ana","Carla","Eva","Gabriela","Iara","Leonor","Nádia","Patrícia","Sara","Vera","Beatriz","Filipa"]);
const czFemalePortraits=[0,2,4,6,8,10,12,14,15,17,19,21,23,25,27,29,31,33,35,37,39,41,43,45,47,49];
const czMalePortraits=[1,3,5,7,9,11,13,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48];
function czSessionPortraits(clients){
 const assigned=new Map(),used=new Set();
 for(const client of clients){
  if(client.photo)continue;
  const pool=czFemaleNames.has(client.person.split(" ")[0])?czFemalePortraits:czMalePortraits;
  const start=textHash(client.id)%pool.length;
  let portrait;
  for(let offset=0;offset<pool.length;offset++){
   const candidate=pool[(start+offset)%pool.length];if(!used.has(candidate)){portrait=candidate;break;}
  }
  if(portrait===undefined)portrait=pool[start];
  assigned.set(client.id,portrait);used.add(portrait);
 }
 return assigned;
}
generatedAvatarPhoto=function(client){
 const clients=state?.clients;
 if(!clients?.some(c=>c.id===client.id))return czOriginalPortrait(client);
 const portrait=czSessionPortraits(clients).get(client.id);
 if(portrait===undefined)return czOriginalPortrait(client);
 const sheet=portrait<25?"01":"02",cell=portrait%25;
 return `<span class="generated-photo" role="img" aria-label="Fotografia de ${esc(client.person)}" style="--portrait-url:url('assets/client-portraits-${sheet}.webp');--portrait-x:${(cell%5)*25}%;--portrait-y:${Math.floor(cell/5)*25}%"></span>`;
};
