const host=document.getElementById('heroForgeScene'),hero=host?.closest('.hero'),about=document.querySelector('#about .about-grid');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let motion=!reduce.matches,renderer;
let roleTimer=0,heroVisible=false,roleIndex=0,roleCursor=0,rolePhase='typing';
const rolePhrases=[["Web & app developer.", "Founder of NOVYRA.", "AI & automation builder.", "Content creator."], ["مطوّر مواقع وتطبيقات.", "مؤسس NOVYRA.", "ببني أنظمة ذكية وأتمتة.", "صانع محتوى."]];
const roleNode=document.getElementById('heroRoleText'),roleDisplay=document.querySelector('.forge-role-display');
function roleWords(){return rolePhrases[document.documentElement.lang==='ar'?1:0];}
function roleLetters(){const value=roleWords()[roleIndex];return typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(document.documentElement.lang,{granularity:'grapheme'}).segment(value)].map(v=>v.segment):Array.from(value);}
function tickRole(){const letters=roleLetters();if(rolePhase==='typing'){roleNode.textContent=letters.slice(0,++roleCursor).join('');if(roleCursor>=letters.length)rolePhase='holding';}else if(rolePhase==='holding'){rolePhase='leaving';roleDisplay.classList.add('is-leaving');}else{roleIndex=(roleIndex+1)%roleWords().length;roleCursor=0;rolePhase='typing';roleNode.textContent='';roleDisplay.classList.remove('is-leaving');}scheduleRole();}
function scheduleRole(){clearTimeout(roleTimer);if(!roleNode)return;if(!motion||reduce.matches){roleNode.textContent=roleWords()[roleIndex];roleCursor=roleLetters().length;rolePhase='holding';roleDisplay.classList.remove('is-leaving');return;}if(!heroVisible||document.hidden||document.querySelector('#labBoot,.universe-modal.active'))return;roleTimer=setTimeout(tickRole,rolePhase==='holding'?2400:rolePhase==='leaving'?280:65);}
function resetRole(){clearTimeout(roleTimer);roleIndex=0;roleCursor=0;rolePhase='typing';roleDisplay?.classList.remove('is-leaving');if(roleNode)roleNode.textContent=motion&&!reduce.matches?'':roleWords()[0];scheduleRole();}
const text={
identityRole:['Developer · Creator · Builder','مطوّر · صانع محتوى · ببني'],
terminalTag:['PERSONAL README','الملف التعريفي'],
disciplines:['MY TOOLKIT / BUILT AROUND YOUR IDEA','تخصصاتي / مبنية حول فكرتك'],
profileLocation:['Alexandria, Egypt','الإسكندرية، مصر'],
hello:["HEY, I'M",'أهلًا، أنا'],
eyebrow:['Developer & creator, based in Alexandria.','مطوّر وصانع محتوى من الإسكندرية.'],
roleSummary:['Web and app developer, founder of NOVYRA, AI and automation builder.','مطوّر مواقع وتطبيقات، مؤسس NOVYRA، وببني أنظمة ذكية وأتمتة.'],
description:['I design and build websites, web apps and the systems behind them: from the first line to the final detail.','بصمّم وببني مواقع وتطبيقات ويب والأنظمة اللي وراها: من أول سطر لآخر تفصيلة.'],
start:['Start a project','ابدأ مشروعك'],
location:['Alexandria, Egypt · Working worldwide','الإسكندرية، مصر · بشتغل مع العالم'],
hint:['Choose a stage. Watch it take shape.','اختار مرحلة وشوفها بتتبني.'],
greet:['Replay build','إعادة التجميع'],
website:['Website','موقع'],automation:['Automation','أتمتة'],ai:['AI visuals','محتوى AI'],
demo:['INTERACTIVE CONCEPT','تصوّر تفاعلي'],
pause:['Pause motion','إيقاف الحركة'],resume:['Resume motion','تشغيل الحركة'],
label:['A short film showing selection, build, testing and delivery.','فيلم قصير يعرض الاختيار والبناء والفحص والتسليم.']};
function translate(){const i=document.documentElement.lang==='ar'?1:0;document.querySelectorAll('[data-forge]').forEach(el=>{el.textContent=text[el.dataset.forge]?.[i]||''});host?.setAttribute('aria-label',text.label[i]);syncMotion();formatRoles();resetRole();}
let aboutTimer=0,aboutCursor=0,aboutHold=false,aboutPhrase=0;
const buildPhrases=[["Building websites & apps.", "Connecting ideas with code.", "Creating AI-powered visuals.", "Automating the repetitive work."], ["ببني مواقع وتطبيقات.", "بربط الأفكار بالكود.", "بعمل محتوى بالذكاء الاصطناعي.", "بخلّي المهام المتكررة تشتغل تلقائي."]];
function formatRoles(){const lead=document.querySelector('#about .about-lead');if(!lead)return;clearTimeout(aboutTimer);aboutCursor=0;aboutHold=false;aboutPhrase=0;const ar=document.documentElement.lang==='ar';const roles=ar?['صانع محتوى','ببني منتجات','مطوّر']:['Creator','Builder','Developer'];lead.replaceChildren(...roles.map((role,i)=>{const span=document.createElement('span');span.className='about-role';span.style.setProperty('--role-order',i);span.textContent=role;return span;}));const build=document.getElementById('aboutBuildText');if(build)build.textContent=buildPhrases[ar?1:0][0];scheduleAbout();}
function scheduleAbout(){clearTimeout(aboutTimer);const node=document.getElementById('aboutBuildText');if(!node)return;const ar=document.documentElement.lang==='ar',value=buildPhrases[ar?1:0][aboutPhrase],letters=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(ar?'ar':'en',{granularity:'grapheme'}).segment(value)].map(v=>v.segment):Array.from(value);if(!motion||reduce.matches){node.textContent=value;aboutCursor=letters.length;aboutHold=true;return;}if(!terminalVisible||document.hidden||document.querySelector('#labBoot,.universe-modal.active'))return;node.textContent=letters.slice(0,aboutCursor).join('');aboutTimer=setTimeout(()=>{if(aboutHold){aboutCursor=0;aboutHold=false;aboutPhrase=(aboutPhrase+1)%4;}else if(++aboutCursor>=letters.length){aboutHold=true;}scheduleAbout();},aboutHold?2500:62);}
function syncMotion(){const active=motion&&!reduce.matches;document.documentElement.dataset.heroMotion=active?'on':'off';const btn=document.getElementById('heroMotionToggle');if(btn){btn.textContent=text[active?'pause':'resume'][document.documentElement.lang==='ar'?1:0];btn.setAttribute('aria-pressed',String(active));btn.disabled=reduce.matches;}renderer?.setMotion(active);updateTerminal();}
function reveal(){if(!hero||document.getElementById('labBoot')||!motion||reduce.matches)return;hero.classList.add('forge-reenter');requestAnimationFrame(()=>requestAnimationFrame(()=>hero.classList.remove('forge-reenter')));}
let terminalVisible=false;
function updateTerminal(){if(about)about.dataset.animating=String(terminalVisible&&motion&&!reduce.matches&&!document.hidden&&!document.querySelector('#labBoot,.universe-modal.active'));scheduleRole();scheduleAbout();}
translate();new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
document.getElementById('heroMotionToggle')?.addEventListener('click',()=>{motion=!motion;syncMotion();});
reduce.addEventListener('change',()=>{motion=!reduce.matches;syncMotion();});
document.addEventListener('visibilitychange',updateTerminal);
for(const name of ['mavis:modal-open','mavis:modal-close','mavis:lab-intro'])document.addEventListener(name,()=>{updateTerminal();if(name==='mavis:lab-intro')reveal();});
const visible=new IntersectionObserver(es=>es.forEach(e=>{if(e.target===about){terminalVisible=e.isIntersecting;updateTerminal();}else{heroVisible=e.isIntersecting;if(heroVisible)reveal();scheduleRole();}}),{threshold:.2});
if(about)visible.observe(about);if(hero)visible.observe(hero);
about?.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||!motion||reduce.matches)return;const r=about.getBoundingClientRect();about.style.setProperty('--about-yaw',((e.clientX-r.left)/r.width-.5)*1.5+'deg');about.style.setProperty('--about-pitch',-((e.clientY-r.top)/r.height-.5)+'deg');});
about?.addEventListener('pointerleave',()=>{about.style.setProperty('--about-yaw','0deg');about.style.setProperty('--about-pitch','0deg');});
if(host)import('./cinematic.js?v=20261102-autoplay').then(({HeroForge})=>{renderer=new HeroForge(host);syncMotion();}).catch(()=>{host.dataset.ready='false';});
// Mouse smoke removed at the owner request.
document.addEventListener('mavis:language',formatRoles);
window.addEventListener('pagehide',e=>{clearTimeout(roleTimer);clearTimeout(aboutTimer);if(!e.persisted)visible.disconnect();});window.addEventListener('pageshow',updateTerminal);
