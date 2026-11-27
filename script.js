// Navegação, menu responsivo e seção ativa
const menu=document.querySelector('.menu'),links=document.querySelector('.links');function closeMenu(){links.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Abrir menu')}menu.addEventListener('click',()=>{const open=links.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Fechar menu':'Abrir menu')});links.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});document.getElementById('year').textContent=new Date().getFullYear();const navLinks=[...links.querySelectorAll('a')],sections=[...document.querySelectorAll('main section[id]')];function activeNav(){let current=sections[0].id;for(const s of sections)if(s.getBoundingClientRect().top<=150)current=s.id;if(window.scrollY>0&&window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-5)current=sections[sections.length-1].id;navLinks.forEach(a=>{const active=a.hash==='#'+current;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})}window.addEventListener('scroll',activeNav,{passive:true});activeNav();
// Formspree: FormData sem cabeçalho Content-Type manual evita preflight desnecessário.
const contactForm = document.getElementById('contact-form');
const CONTACT_ENDPOINT = contactForm.action;
const typeField = document.getElementById('tipo');
const formStatus = document.getElementById('form-status');
const nativeRetry = document.getElementById('native-retry');
const submitButton = contactForm.querySelector('button[type=submit]');
let sendingForm = false;
function updateContactType() {
  const feedback = typeField.value === 'Feedback';
  document.getElementById('subject-field').hidden = feedback;
  document.getElementById('subject').disabled = feedback;
  document.getElementById('subject').required = !feedback;
  document.getElementById('rating-field').hidden = !feedback;
  document.getElementById('avaliacao').disabled = !feedback;
  for (const id of ['name', 'email']) document.getElementById(id).required = !feedback;
  document.getElementById('name-label').textContent = feedback ? 'Nome (opcional)' : 'Nome';
  document.getElementById('email-label').textContent = feedback ? 'E-mail (opcional)' : 'E-mail';
  document.getElementById('message-label').textContent = feedback ? 'Sua opinião' : 'Mensagem';
  document.getElementById('message').placeholder = feedback ? 'O que você gostou ou melhoraria?' : 'Escreva sua mensagem';
  document.getElementById('submit-label').textContent = feedback ? 'Enviar feedback' : 'Enviar mensagem';
  formStatus.hidden = true;
  nativeRetry.hidden = true;
}
function showFormStatus(message, state) {
  formStatus.hidden = false;
  formStatus.textContent = message;
  formStatus.dataset.state = state;
}
function formErrorMessage(error) {
  if (error.message === 'busy') return 'Já existe um envio em andamento.';
  if (error.message === 'spam') return 'Não foi possível enviar. Revise os campos.';
  if (error.name === 'AbortError') return 'O serviço demorou para responder. Confira se a mensagem chegou antes de tentar novamente.';
  if (!error.status) return 'O navegador não conseguiu confirmar o envio. Verifique a conexão e possíveis bloqueios de origem (localhost).';
  if (error.status === 429) return 'Limite de envios atingido (HTTP 429). Tente novamente mais tarde.';
  return 'Formspree recusou o envio (HTTP ' + error.status + ').' + (error.detail ? ' ' + error.detail : ' Confira as configurações do formulário.');
}
async function sendPortfolioMessage(data) {
  if (sendingForm) throw new Error('busy');
  const body = data instanceof FormData ? data : new FormData();
  if (!(data instanceof FormData)) for (const [key, value] of Object.entries(data)) body.append(key, value);
  if (body.get('_gotcha')) throw new Error('spam');
  sendingForm = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(CONTACT_ENDPOINT, {
      method: 'POST', headers: {'Accept': 'application/json'}, body, signal: controller.signal
    });
    let result;
    try { result = await response.json(); } catch { result = null; }
    if (!response.ok || !result || result.ok === false || (result.errors && result.errors.length)) {
      const error = new Error('formspree');
      error.status = response.status;
      error.detail = Array.isArray(result?.errors) ? result.errors.map(x => x.message || '').filter(Boolean).join(' ').slice(0, 300) : typeof result?.error === 'string' ? result.error.slice(0, 300) : '';
      if (response.ok && !result) { error.status = null; }
      throw error;
    }
  } finally { clearTimeout(timer); sendingForm = false; }
}
typeField.addEventListener('change', updateContactType);
updateContactType();
contactForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (submitButton.disabled || !contactForm.reportValidity()) return;
  const data = new FormData(contactForm);
  const feedback = data.get('tipo') === 'Feedback';
  // Campos opcionais vazios não precisam ser enviados.
  for (const key of ['name', 'email', 'avaliacao']) if (data.get(key) === '') data.delete(key);
  if (feedback) data.set('subject', 'Feedback do portfólio');
  submitButton.disabled = true;
  typeField.disabled = true;
  nativeRetry.hidden = true;
  showFormStatus('Enviando…', 'pending');
  try {
    await sendPortfolioMessage(data);
    contactForm.reset();
    updateContactType();
    showFormStatus(feedback ? 'Feedback enviado. Obrigado!' : 'Mensagem enviada. Obrigado pelo contato!', 'success');
  } catch (error) {
    console.warn('Falha no envio Formspree:', error.status || error.name, error.detail || error.message);
    showFormStatus(formErrorMessage(error) + ' Seus dados foram mantidos.', 'error');
    nativeRetry.hidden = !!error.status || ['busy','spam'].includes(error.message);
  } finally { submitButton.disabled = false; typeField.disabled = false; }
});
nativeRetry.addEventListener('click', () => {
  if (sendingForm || !contactForm.reportValidity()) return;
  if (!window.confirm('O envio anterior pode ter chegado. Confira o recebimento antes de reenviar. Continuar para o Formspree?')) return;
  HTMLFormElement.prototype.submit.call(contactForm);
});
function goToContact(type) {
  if (!sendingForm) { typeField.value = type; updateContactType(); }
  document.getElementById('contato').scrollIntoView({behavior:'smooth'});
  typeField.focus({preventScroll:true});
}

// Assistente PX: chat, voz e fluxo de contato
(()=>{
'use strict';
const $=id=>document.getElementById('pxa-'+id), panel=$('panel'), launch=$('launch'), log=$('log'), input=$('input'), compose=$('compose'), mic=$('mic'), voiceStatus=$('voice-status');
let mode='text', recognition=null, listening=false, step=null, lead={}, sending=false;
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
const normalize=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const scroll=()=>{log.scrollTop=log.scrollHeight};
function speak(t){if(mode==='voice'&&!panel.hidden&&'speechSynthesis'in window){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';speechSynthesis.speak(u)}catch{}}}
function msg(t,who='bot',read=true){const el=document.createElement('div');el.className='pxa-msg'+(who==='me'?' me':'');el.textContent=t;log.append(el);scroll();if(who==='bot'&&read)speak(t)}
function choices(items,confirm=false){const el=document.createElement('div');el.className=confirm?'pxa-confirm':'pxa-quick';items.forEach(([label,fn])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>{el.querySelectorAll('button').forEach(x=>x.disabled=true);fn()});el.append(b)});log.append(el);scroll()}
function welcome(){msg('Olá! Sou o assistente de demonstração do Pedro. Posso apresentar o trabalho dele, explicar as tecnologias que utiliza ou ajudar você a entrar em contato.', 'bot',false);choices([['Sobre o Pedro',()=>handle('Sobre o Pedro')],['Projetos',()=>handle('Quais são os projetos?')],['Tecnologias',()=>handle('Quais tecnologias utiliza?')],['Entrar em contato',()=>handle('Quero entrar em contato')],['Deixar feedback',()=>handle('Quero deixar feedback')]])}
function stopVoice(){if(recognition){try{recognition.abort()}catch{} recognition=null}listening=false;mic.dataset.listening='false';mic.setAttribute('aria-label','Iniciar gravação');if('speechSynthesis'in window)speechSynthesis.cancel()}
function open(v){panel.hidden=!v;launch.setAttribute('aria-expanded',String(v));launch.setAttribute('aria-label',v?'Fechar assistente PX':'Abrir assistente PX');if(v){if(!log.childElementCount)welcome();$('close').focus()}else{stopVoice();launch.focus()}}
launch.addEventListener('click',()=>open(panel.hidden));$('close').addEventListener('click',()=>open(false));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)open(false)});
$('reset').addEventListener('click',()=>{if(sending)return;stopVoice();step=null;lead={};log.replaceChildren();welcome()});
function setMode(next){stopVoice();mode=next;$('text-mode').setAttribute('aria-pressed',String(next==='text'));$('voice-mode').setAttribute('aria-pressed',String(next==='voice'));compose.hidden=next!=='text';$('voice').hidden=next!=='voice';voiceStatus.textContent=SpeechRecognition?'Toque para falar. O reconhecimento pode usar o serviço de voz do navegador.':'Reconhecimento de voz indisponível neste navegador. Use Texto.';mic.disabled=!SpeechRecognition;if(next==='text')input.focus();else mic.focus()}
$('text-mode').addEventListener('click',()=>setMode('text'));$('voice-mode').addEventListener('click',()=>setMode('voice'));
mic.addEventListener('click',()=>{if(!SpeechRecognition)return;if(listening){recognition?.stop();return}stopVoice();const r=new SpeechRecognition();recognition=r;r.lang='pt-BR';r.continuous=false;r.interimResults=false;r.onstart=()=>{if(recognition!==r)return;listening=true;mic.dataset.listening='true';mic.setAttribute('aria-label','Parar gravação');voiceStatus.textContent='Ouvindo… toque novamente para parar.'};r.onresult=e=>{if(recognition!==r||panel.hidden||mode!=='voice')return;const t=e.results[0][0].transcript.trim();if(t)handle(t)};r.onerror=e=>{if(recognition!==r)return;voiceStatus.textContent=e.error==='not-allowed'?'Permissão de microfone negada. Use Texto ou autorize o microfone.':'Não consegui reconhecer a fala. Tente novamente ou use Texto.'};r.onend=()=>{if(recognition!==r)return;listening=false;recognition=null;mic.dataset.listening='false';mic.setAttribute('aria-label','Iniciar gravação');if(voiceStatus.textContent.startsWith('Ouvindo'))voiceStatus.textContent='Toque para falar novamente.'};try{r.start()}catch{voiceStatus.textContent='Não foi possível iniciar o microfone. Use Texto.'}});
const prompts={name:'Qual é o seu nome?',email:'Qual é o seu e-mail para retorno?',subject:'Qual é o assunto do contato?',message:'Agora me conte sua mensagem ou proposta.'};
function begin(){lead={};step='name';msg('Posso coletar seus dados de contato. Os dados serão enviados ao Pedro pelo Formspree somente após sua confirmação. '+prompts.name)}
function cancel(){step=null;lead={};msg('Contato cancelado. Nenhum dado foi enviado.')}
function review(){step='review';msg('Confira seus dados antes de continuar:\nNome: '+lead.name+'\nE-mail: '+lead.email+'\nAssunto: '+lead.subject+'\nMensagem: '+lead.message+'\n\nPosso enviar esta mensagem ao Pedro pelo Formspree?');choices([['Confirmar envio',finish],['Corrigir dados',begin],['Cancelar',cancel]],true)}
async function finish(){
  if(step!=='review'||sending)return;
  sending=true;
  log.querySelectorAll('.pxa-confirm button').forEach(b=>b.disabled=true);
  try {
    msg('Enviando sua mensagem…');
    await sendPortfolioMessage({...lead,tipo:'Contato via assistente'});
    msg('Mensagem enviada! Obrigado pelo contato.');
    step=null;lead={};
  } catch {
    msg('Não consegui confirmar o envio. Seus dados continuam nesta conversa.');review();
  } finally {sending=false}
}
function handle(raw){const t=raw.trim();if(!t||sending)return;log.querySelectorAll('.pxa-quick button,.pxa-confirm button').forEach(b=>b.disabled=true);msg(t,'me');const n=normalize(t);if(step){if(/^(cancelar|cancela|desistir)$/.test(n)){cancel();return}if(step==='review'){if(/^(sim|confirmar|confirmo|enviar|preparar|pode|pode enviar|pode preparar)$/.test(n))finish();else if(/^(corrigir|editar|recomecar)$/.test(n))begin();else review();return}if(step==='email'&& !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)){msg('Informe um e-mail válido, como nome@exemplo.com. Se estiver usando voz, você pode mudar para Texto.');return}const limits={name:120,email:200,subject:180,message:5000};if(t.length>limits[step]){msg('Esse campo está muito longo. Envie uma versão mais curta.');return}lead[step]=t;step=({name:'email',email:'subject',subject:'message',message:'review'})[step];if(step==='review')review();else msg(prompts[step]);return}
if(/feedback|sugestao|avaliar|avaliacao/.test(n)){msg('Você pode deixar uma avaliação ou sugestão no formulário de contato.');choices([['Abrir formulário',()=>{open(false);goToContact('Feedback')}]]);return}
if(/contato|contratar|proposta|orcamento|oportunidade|falar com|mensagem|e-?mail/.test(n)){begin();return}
if(/projeto|portfolio|github|repositorio|bigdata|asla|pxtech/.test(n)){msg('A seção de projetos do portfólio ainda está sendo preparada. Você pode explorar os repositórios públicos do Pedro no GitHub pelo ícone no cabeçalho.');return}
if(/tecnologia|python|javascript|hermes|\bapis?\b|linguagem|stack|\bllms?\b|agente/.test(n)){msg('Pedro utiliza Python, JavaScript, Hermes Agent, modelos de linguagem e APIs, com foco em agentes de IA e automações aplicadas a problemas reais.');return}
if(/pedro|sobre|experiencia|quem|desenvolvedor|carreira|trabalho|\bcx\b|\bcs\b|automacao/.test(n)){msg('Pedro Xavier é desenvolvedor focado em automações. A experiência em atendimento ao cliente, CX e CS ajuda a entender como processos manuais, sistemas e dados impactam as empresas. Hoje, aplica tecnologias de IA e desenvolvimento para criar soluções.');return}
if(/^(oi|ola|bom dia|boa tarde|boa noite|e ai)[!?. ]*$/.test(n)){msg('Olá! Quer saber sobre o Pedro, os projetos, as tecnologias ou entrar em contato?');return}
if(/obrigad|valeu/.test(n)){msg('Por nada! Posso ajudar com outras dúvidas sobre o portfólio.');return}
msg('Nesta demonstração, só consigo responder a perguntas sobre o Pedro, suas tecnologias, projetos e contato. A integração com o agente de IA ainda está desligada.');}
compose.addEventListener('submit',e=>{e.preventDefault();const t=input.value;input.value='';handle(t);input.focus()});
})();

// Efeito visual do cursor no hero
const hero=document.querySelector('.hero');hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect();hero.style.setProperty('--mx',e.clientX-r.left+'px');hero.style.setProperty('--my',e.clientY-r.top+'px')});
// Mascote: estados, eventos e temporizadores
(()=>{const L=document.getElementById('pxa-launch'),P=document.getElementById('pxa-panel');if(!L||!P)return;let hov=null,t2=null;
const set=v=>L.dataset.state=v;
new MutationObserver(()=>{if(!P.hidden){set('headset');L.classList.remove('say')}else set('idle')}).observe(P,{attributes:true,attributeFilter:['hidden']});
L.addEventListener('pointerenter',e=>{if(e.pointerType==='touch'||!P.hidden||L.dataset.state==='headset')return;set('alert');
hov=setTimeout(()=>{set('headset');L.classList.add('say');t2=setTimeout(()=>{L.classList.remove('say');if(P.hidden)L.click()},1500)},2000)});
L.addEventListener('pointerleave',()=>{if(L.dataset.state==='alert'){clearTimeout(hov);set('idle')}});
L.addEventListener('click',()=>{clearTimeout(hov);clearTimeout(t2);L.classList.remove('say')});
})();
