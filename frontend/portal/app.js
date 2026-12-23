const form = document.querySelector('#otp-form');
const notice = document.querySelector('#notice');
const apiBase = window.ATM_API_BASE_URL ?? 'http://localhost:3001';
const apiHeaders = apiBase.includes('.ngrok-free.dev') ? { 'ngrok-skip-browser-warning': '1' } : {};
const otpInput = document.querySelector('#otp');
const sendButton = form.querySelector('button[type="submit"]');
const verifyButton = document.querySelector('#verify');
let session = null;

function message(text) { notice.textContent = text; }

async function api(path, body, method = 'POST') {
  const response = await fetch(`${apiBase}${path}`, { method, headers: { ...apiHeaders, Authorization: `Bearer ${session.access_token}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Permintaan belum berhasil.');
  return data;
}

function showWorkspace() {
  const card = document.createElement('section');
  card.className = 'card';
  card.innerHTML = '<div class="step">LANGKAH 02 / BRIEF</div><h2>Profil usaha</h2><form id="project-form"><label>Nama penanggung jawab</label><input name="displayName" required maxlength="120"><label>Nama usaha</label><input name="businessName" required maxlength="160"><label>Bidang usaha</label><input name="businessField" required maxlength="160"><label>Kota</label><input name="city" required maxlength="120"><label class="check"><input name="representativeConfirmed" type="checkbox" required> Saya berhak mewakili usaha ini</label><label>Nama project</label><input name="title" required maxlength="160"><label class="check"><input name="terms" type="checkbox" required> Saya setuju syarat layanan</label><label class="check"><input name="privacy" type="checkbox" required> Saya setuju kebijakan privasi</label><label class="check"><input name="voiceRecording" type="checkbox" required> Saya setuju pemrosesan rekaman suara untuk transkripsi</label><button type="submit">Simpan profil dan mulai wawancara</button><output id="project-notice"></output></form><div id="interview-area"></div></section>';
  document.querySelector('.shell').append(card);
  const projectForm = card.querySelector('#project-form');
  projectForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fd = new FormData(projectForm);
    const out = card.querySelector('#project-notice');
    const button = projectForm.querySelector('button'); button.disabled = true;
    try {
      await api('/v1/auth/profile', { displayName: fd.get('displayName'), businessName: fd.get('businessName'), businessField: fd.get('businessField'), city: fd.get('city'), representativeConfirmed: fd.get('representativeConfirmed') === 'on' });
      const { project } = await api('/v1/projects', { title: fd.get('title'), consents: { terms: fd.get('terms') === 'on', privacy: fd.get('privacy') === 'on', voiceRecording: fd.get('voiceRecording') === 'on' } });
      out.textContent = 'Project dibuat. Wawancara dimulai.';
      projectForm.hidden = true;
      renderInterview(card.querySelector('#interview-area'), project.id);
    } catch (error) { out.textContent = error.message; }
    finally { button.disabled = false; }
  });
}

async function showAdminDashboard(){
  try{
    const result=await api('/v1/admin/dashboard',null,'GET');
    const card=document.createElement('section');card.className='card admin-card';
    const heading=document.createElement('div');heading.className='step';heading.textContent='ADMIN / PM';card.append(heading);
    const title=document.createElement('h2');title.textContent='Dashboard project';card.append(title);
    const inboxTitle=document.createElement('h3');inboxTitle.textContent='Notifikasi PM';card.append(inboxTitle);
    const notifications=result.notifications??[];
    if(!notifications.length){const emptyInbox=document.createElement('p');emptyInbox.textContent='Belum ada notifikasi.';card.append(emptyInbox);}
    for(const notification of notifications){
      const item=document.createElement('article');item.className='admin-notification';
      const notificationTitle=document.createElement('h4');notificationTitle.textContent=notification.title;item.append(notificationTitle);
      const body=document.createElement('p');body.textContent=notification.body;item.append(body);
      const date=document.createElement('time');date.dateTime=notification.created_at;date.textContent=new Date(notification.created_at).toLocaleString('id-ID');item.append(date);
      if(!notification.read_at){
        const read=document.createElement('button');read.type='button';read.textContent='Tandai sudah dibaca';
        read.addEventListener('click',async()=>{read.disabled=true;try{await api(`/v1/admin/notifications/${notification.id}/read`,{});read.remove();}catch(error){read.disabled=false;message(error.message);}});
        item.append(read);
      }else{item.classList.add('is-read');}
      card.append(item);
    }
    const summary=document.createElement('p');summary.textContent=`${result.projects.length} project terbaru (maksimal 100).`;card.append(summary);
    if(!result.projects.length){const empty=document.createElement('p');empty.textContent='Belum ada project.';card.append(empty);}
    for(const project of result.projects){
      const details=document.createElement('details');details.className='admin-project';
      const label=document.createElement('summary');label.textContent=`${project.title} · ${project.status} · ${project.client?.business_name??project.client?.email??'Client'}`;details.append(label);
      const identity=document.createElement('p');identity.textContent=`${project.client?.display_name??'Nama belum diisi'} · ${project.client?.business_field??''} · ${project.client?.city??''}`;details.append(identity);
      const settings=document.createElement('section');settings.className='admin-project-settings';
      const gateStatus=document.createElement('p');gateStatus.setAttribute('role','status');
      const toggleGate=document.createElement('button');toggleGate.type='button';
      const approveProject=document.createElement('button');approveProject.type='button';approveProject.textContent='Setujui project untuk generate';
      const quotaNote=document.createElement('p');quotaNote.textContent='Kuota generate dan revisi nonaktif selama masa percobaan.';
      const renderGate=()=>{const required=Boolean(project.admin_approval_required);const approved=Boolean(project.admin_approved_at);gateStatus.textContent=required?(approved?'Syarat Admin/PM aktif dan project sudah disetujui.':'Syarat Admin/PM aktif; project menunggu persetujuan.'):'Persetujuan Admin/PM tidak diwajibkan.';toggleGate.textContent=required?'Matikan syarat Admin/PM':'Wajibkan persetujuan Admin/PM';approveProject.hidden=!required||approved;};
      toggleGate.addEventListener('click',async()=>{toggleGate.disabled=true;try{const result=await api(`/v1/admin/projects/${project.id}/settings`,{adminApprovalRequired:!project.admin_approval_required},'PATCH');project.admin_approval_required=result.settings.adminApprovalRequired;project.admin_approved_at=result.settings.adminApprovedAt;renderGate();}catch(error){gateStatus.textContent=error.message;}finally{toggleGate.disabled=false;}});
      approveProject.addEventListener('click',async()=>{approveProject.disabled=true;try{const result=await api(`/v1/admin/projects/${project.id}/approve`,{});project.admin_approved_at=result.approvedAt;renderGate();}catch(error){gateStatus.textContent=error.message;approveProject.disabled=false;}});
      renderGate();settings.append(gateStatus,toggleGate,approveProject,quotaNote);details.append(settings);
      const briefTitle=document.createElement('h3');briefTitle.textContent=`Brief terbaru${project.latestBrief?` — versi ${project.latestBrief.version}${project.latestBrief.approved_at?' (disetujui)':' (belum disetujui)'}`:''}`;details.append(briefTitle);
      const brief=project.latestBrief?.content??{};
      const briefLabels={business_profile:'Profil usaha',problem_goal:'Masalah dan tujuan',website_type:'Jenis website',primary_flow:'Alur utama',pages_features:'Halaman dan fitur',available_content:'Konten tersedia',visual_style:'Gaya visual',devices:'Perangkat'};
      for(const [key,labelText] of Object.entries(briefLabels)){const line=document.createElement('p');line.textContent=`${labelText}: ${brief[key]??'Belum diisi'}`;details.append(line);}
      const transcriptTitle=document.createElement('h3');transcriptTitle.textContent='Transkrip dan pesan wawancara';details.append(transcriptTitle);
      for(const item of project.messages){const line=document.createElement('p');line.className='message';line.textContent=`${item.role==='client'?'Client':'AI'}${item.kind==='transcript'?' · transkrip':''}: ${item.content}`;details.append(line);}
      const tokenTitle=document.createElement('h3');tokenTitle.textContent='Versi demo dan penggunaan token';details.append(tokenTitle);
      if(!project.demoVersions.length){const none=document.createElement('p');none.textContent='Belum ada versi demo.';details.append(none);}
      for(const version of project.demoVersions){
        const usage=version.token_usage??{};const line=document.createElement('p');line.textContent=`Versi ${version.version} · ${version.status} · ${Object.entries(usage).map(([key,value])=>`${key}: ${value}`).join(', ')||'data token belum tersedia'}`;details.append(line);
        if(version.status==='superseded'){
          const rollback=document.createElement('button');rollback.type='button';rollback.textContent=`Aktifkan kembali versi ${version.version}`;
          const rollbackStatus=document.createElement('span');rollbackStatus.className='rollback-status';rollbackStatus.setAttribute('role','status');
          rollback.addEventListener('click',async()=>{
            if(!window.confirm(`Aktifkan kembali demo versi ${version.version}? Versi aktif saat ini akan tersimpan dalam riwayat.`))return;
            rollback.disabled=true;rollbackStatus.textContent=' Memproses rollback…';
            try{
              await api(`/v1/admin/projects/${project.id}/demo-versions/${version.id}/rollback`,{});
              rollbackStatus.textContent=' Versi berhasil diaktifkan. Muat ulang dashboard untuk melihat status terbaru.';
            }catch(error){rollbackStatus.textContent=` ${error.message}`;rollback.disabled=false;}
          });
          details.append(rollback,rollbackStatus);
        }
      }
      card.append(details);
    }
    document.querySelector('.shell').append(card);
  }catch(error){if(error.message!=='Akses khusus Admin/PM.')return;}
}

async function renderInterview(root, projectId) {
  root.innerHTML = '<h2>Wawancara kebutuhan</h2><div id="chat" aria-live="polite"></div><form id="answer-form"><label for="answer">Jawaban Anda</label><textarea id="answer" required maxlength="12000"></textarea><div class="voice-controls"><button id="record-start" type="button">Rekam jawaban</button><button id="record-stop" type="button" disabled>Berhenti merekam</button><button id="transcribe" type="button" disabled>Buat transkrip</button></div><p id="voice-status" aria-live="polite">Transkrip dapat diedit sebelum dikirim.</p><button>Kirim jawaban</button></form><div id="brief-area"></div>';
  const chat = root.querySelector('#chat');
  const briefArea = root.querySelector('#brief-area');
  const safeText = (parent, text, tag = 'p') => { const el = document.createElement(tag); el.textContent = text; parent.append(el); };
  const showDemo = (container,url,status) => {
    const frame=document.createElement('iframe');frame.title='Demo website privat';frame.sandbox='allow-scripts allow-same-origin allow-forms';frame.referrerPolicy='no-referrer';frame.src=url;frame.className='demo-frame';container.append(frame);
    const tools=document.createElement('section');tools.className='revision-tools';container.append(tools);
    const mode=document.createElement('button');mode.type='button';mode.textContent='Pilih bagian untuk revisi';tools.append(mode);
    const stop=document.createElement('button');stop.type='button';stop.textContent='Keluar dari mode revisi';stop.hidden=true;tools.append(stop);
    const selected=new Map();let active=false;const expectedOrigin=new URL(url).origin;
    const setMode=(value)=>{active=value;mode.hidden=value;stop.hidden=!value;frame.contentWindow?.postMessage({type:'ATM_REVISION_MODE',active:value},expectedOrigin);};
    const onMessage=(event)=>{
      if(event.origin!==expectedOrigin||event.source!==frame.contentWindow||event.data?.type!=='ATM_REVISION_SELECT'||!active)return;
      const {id,label}=event.data;if(typeof id!=='string'||typeof label!=='string'||!id||selected.has(id)||selected.size>=5)return;
      selected.set(id,{id,label});renderSelection();
    };
    window.addEventListener('message',onMessage);
    mode.addEventListener('click',()=>setMode(true));stop.addEventListener('click',()=>setMode(false));
    frame.addEventListener('load',()=>{if(active)setMode(true);});
    const renderSelection=()=>{
      tools.querySelectorAll('.revision-selection').forEach((node)=>node.remove());
      const block=document.createElement('div');block.className='revision-selection';
      const list=document.createElement('ol');const instructions=new Map();
      for(const item of selected.values()){
        const li=document.createElement('li');const label=document.createElement('label');label.textContent=`${item.label} — instruksi (minimal 15 karakter)`;const input=document.createElement('textarea');input.maxLength=2000;input.minLength=15;input.required=true;input.addEventListener('input',()=>instructions.set(item.id,input.value));li.append(label,input);list.append(li);instructions.set(item.id,'');
      }
      const add=document.createElement('button');add.type='button';add.textContent='Tambah bagian setelah pilihan';add.disabled=selected.size===0||selected.size>=5;add.addEventListener('click',()=>{const anchor=Array.from(selected.values()).at(-1);if(!anchor||selected.size>=5)return;const id=`__insert_${crypto.randomUUID()}`;selected.set(id,{id,label:'Tambah bagian di sini',insertAfter:anchor.id});renderSelection();});
      const confirmLabel=document.createElement('label');const confirm=document.createElement('input');confirm.type='checkbox';confirmLabel.append(confirm,document.createTextNode(' Saya konfirmasi ringkasan revisi ini.'));
      const submit=document.createElement('button');submit.type='button';submit.textContent='Kirim revisi';submit.disabled=true;
      const update=()=>{const all=selected.size>0&&Array.from(selected.keys()).every((id)=>(instructions.get(id)??'').trim().length>=15);submit.disabled=!all||!confirm.checked;};
      confirm.addEventListener('change',update);list.addEventListener('input',update);
      submit.addEventListener('click',async()=>{
        const items=Array.from(selected.values()).map((item)=>({atmId:item.id,label:item.label,instruction:instructions.get(item.id)?.trim(),insertAfter:item.insertAfter}));
        const summary=items.map((item)=>`${item.label}: ${item.instruction}`).join('\n\n');
        if(!confirm.checked||!window.confirm(`Konfirmasi ringkasan revisi:\n\n${summary}`))return;
        submit.disabled=true;
        try{await api(`/v1/projects/${projectId}/revisions`,{items,confirmed:true});status.textContent='Revisi masuk antrean. Demo aktif tetap tersedia sampai versi baru lolos pengecekan.';setMode(false);}
        catch(error){status.textContent=error.message;submit.disabled=false;}
      });
      block.append(list,add,confirmLabel,submit);tools.append(block);
    };
  };
  const draw = async () => {
    const state = await api(`/v1/projects/${projectId}/interview`, null, 'GET');
    chat.replaceChildren();
    for (const item of state.messages) { const line = document.createElement('p'); line.className = `message ${item.role}`; const who = item.role === 'client' ? 'Anda' : 'AI'; line.textContent = `${who}: ${item.content}`; chat.append(line); }
    briefArea.replaceChildren();
    if (state.brief) {
      const complete = Object.values(state.brief.completeness).every(Boolean);
      safeText(briefArea, `Kelengkapan brief: ${Object.values(state.brief.completeness).filter(Boolean).length}/8`);
      if (complete) {
        safeText(briefArea, 'Periksa dan ubah ringkasan sebelum menyetujui. Setiap perubahan membuat versi baru yang perlu disetujui ulang.', 'p');
        const form = document.createElement('form'); form.id = 'brief-form';
        const labels = { business_profile:'Profil usaha', problem_goal:'Masalah dan tujuan', website_type:'Jenis website', primary_flow:'Alur utama', pages_features:'Halaman dan maksimal 3 fitur', available_content:'Konten tersedia', visual_style:'Gaya visual', devices:'Perangkat utama' };
        for (const [key, label] of Object.entries(labels)) { const l=document.createElement('label'); l.textContent=label; const input=document.createElement('textarea'); input.name=key; input.required=true; input.maxLength=1600; input.value=state.brief.content[key] ?? ''; form.append(l,input); }
        const save=document.createElement('button'); save.type='submit'; save.textContent='Simpan perubahan brief'; form.append(save);
        const approve=document.createElement('button'); approve.type='button'; approve.textContent='Setujui brief versi ini'; approve.dataset.approve=state.brief.id; form.append(approve);
        form.addEventListener('submit', async (event) => { event.preventDefault(); const fields=Object.fromEntries(new FormData(form)); try { await api(`/v1/projects/${projectId}/brief`, fields, 'PUT'); await draw(); } catch(e) { safeText(briefArea,e.message); } });
        approve.addEventListener('click', async () => { try { await api(`/v1/projects/${projectId}/brief/approve`, { briefId: state.brief.id }); await draw(); } catch(e) { safeText(briefArea,e.message); } });
        briefArea.append(form);
        if (state.brief.approved_at) {
          form.querySelectorAll('textarea').forEach((field)=>field.disabled=true);
          save.disabled=true;
          const generate=document.createElement('button'); generate.type='button'; generate.textContent='Buat demo website';
          const status=document.createElement('p'); status.setAttribute('aria-live','polite');
          generate.addEventListener('click',async()=>{generate.disabled=true;try{const queued=await api(`/v1/projects/${projectId}/generate`,{});status.textContent=`Masuk antrean (${queued.jobId}). Memproses…`;const poll=async()=>{try{const result=await api(`/v1/projects/${projectId}/generation-status`,null,'GET');status.textContent=`Status: ${result.status}`;if(result.demo?.private_url){generate.hidden=true;showDemo(briefArea,result.demo.private_url,status);return;}if(['failed','needs_admin'].includes(result.status)){generate.disabled=false;return;}setTimeout(poll,4000);}catch(e){status.textContent=e.message;generate.disabled=false;}};setTimeout(poll,1800);}catch(e){status.textContent=e.message;generate.disabled=false;}});
          briefArea.append(generate,status);
        }
      }
    }
  };
  try { await draw(); } catch (error) { safeText(chat, error.message); }
  const startButton=root.querySelector('#record-start'); const stopButton=root.querySelector('#record-stop'); const transcribeButton=root.querySelector('#transcribe'); const voiceStatus=root.querySelector('#voice-status');
  let recorder; let recordingStream; let recordedChunks=[]; let recordingTimer;
  let answerKind='text';
  root.querySelector('#answer').addEventListener('input',()=>{answerKind='text';});
  startButton.addEventListener('click',async()=>{
    if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder){voiceStatus.textContent='Browser ini tidak mendukung rekaman suara. Silakan ketik jawaban.';return;}
    try{
      recordingStream=await navigator.mediaDevices.getUserMedia({audio:true});
      const preferred=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find((type)=>MediaRecorder.isTypeSupported(type));
      recorder=new MediaRecorder(recordingStream,preferred?{mimeType:preferred}:undefined); recordedChunks=[];
      recorder.ondataavailable=(event)=>{if(event.data.size)recordedChunks.push(event.data);};
      recorder.onstop=()=>{recordingStream?.getTracks().forEach((track)=>track.stop());recordingStream=undefined;transcribeButton.disabled=recordedChunks.length===0;voiceStatus.textContent=recordedChunks.length?'Audio siap ditranskripsikan. Rekaman tidak akan dikirim sebelum Anda menekan Buat transkrip.':'Rekaman kosong.';};
      recorder.start();startButton.disabled=true;stopButton.disabled=false;transcribeButton.disabled=true;voiceStatus.textContent='Merekam… batas durasi 120 detik.';
      recordingTimer=setTimeout(()=>{if(recorder?.state==='recording')recorder.stop();stopButton.disabled=true;startButton.disabled=false;},120000);
    }catch{voiceStatus.textContent='Akses mikrofon tidak tersedia. Periksa izin browser atau ketik jawaban.';}
  });
  stopButton.addEventListener('click',()=>{clearTimeout(recordingTimer);if(recorder?.state==='recording')recorder.stop();stopButton.disabled=true;startButton.disabled=false;});
  transcribeButton.addEventListener('click',async()=>{
    if(!recordedChunks.length)return;transcribeButton.disabled=true;voiceStatus.textContent='Mengubah suara menjadi teks…';
    try{
      const blob=new Blob(recordedChunks,{type:recorder?.mimeType||'audio/webm'});const formData=new FormData();formData.append('audio',blob,`jawaban.${blob.type.includes('mp4')?'m4a':'webm'}`);
      const response=await fetch(`${apiBase}/v1/projects/${projectId}/interview/transcribe`,{method:'POST',headers:{...apiHeaders,Authorization:`Bearer ${session.access_token}`},body:formData});const data=await response.json();if(!response.ok)throw new Error(data.error??'Transkripsi gagal.');
      root.querySelector('#answer').value=data.transcript;answerKind='transcript';root.querySelector('#answer').focus();voiceStatus.textContent='Periksa dan edit transkrip sebelum mengirim jawaban. Audio tidak disimpan.';
    }catch(error){voiceStatus.textContent=error.message;transcribeButton.disabled=false;}
  });
  root.querySelector('#answer-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const input=root.querySelector('#answer'); const button=event.currentTarget.querySelector('button'); button.disabled=true;
    try { await api(`/v1/projects/${projectId}/interview/turn`, { answer: input.value,kind:answerKind }); input.value='';answerKind='text'; recordedChunks=[];transcribeButton.disabled=true;await draw(); }
    catch (error) { safeText(chat,error.message); }
    finally { button.disabled=false; }
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = document.querySelector('#email').value.trim();
  if (!email) return;
  if (!window.portalDb) return message('Supabase belum dikonfigurasi. Isi URL dan publishable key pada supabase-config.js.');
  sendButton.disabled = true;
  try {
    const { error } = await window.portalDb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) throw error;
    message('Kode verifikasi sudah diminta. Periksa email Anda.');
  } catch { message('Kode belum dapat dikirim. Periksa konfigurasi Supabase dan email.'); }
  finally { sendButton.disabled = false; }
});

verifyButton.addEventListener('click', async () => {
  const email = document.querySelector('#email').value.trim();
  const token = otpInput.value.trim();
  if (!window.portalDb) return message('Supabase belum dikonfigurasi.');
  if (!email || !token) return message('Isi email dan kode OTP terlebih dahulu.');
  verifyButton.disabled = true;
  try {
    const { data, error } = await window.portalDb.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw error;
    session = data.session;
    message('Email terverifikasi. Sesi aman siap untuk portal.');
    window.dispatchEvent(new CustomEvent('atm:authenticated', { detail: { accessToken: session.access_token } }));
    showWorkspace();
    showAdminDashboard();
  } catch { message('Kode OTP tidak valid atau sudah kedaluwarsa.'); }
  finally { verifyButton.disabled = false; }
});
