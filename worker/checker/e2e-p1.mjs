import 'dotenv/config';

async function main(){

const api=process.env.E2E_API_BASE_URL;
const token=process.env.E2E_ACCESS_TOKEN;
let projectId=process.env.E2E_PROJECT_ID;
const answers=process.env.E2E_INTERVIEW_ANSWERS;
if(!api||!token||(!projectId&&process.env.E2E_CREATE_PROJECT!=='true')||!answers){
  console.error('Set E2E_API_BASE_URL, E2E_ACCESS_TOKEN, E2E_PROJECT_ID (unless creating a fresh test project), and E2E_INTERVIEW_ANSWERS.');
  process.exit(2);
}
if(process.env.E2E_ALLOW_GENERATE!=='true'){
  console.error('Set E2E_ALLOW_GENERATE=true only for a dedicated test project; this flow queues a real generation job.');
  process.exit(2);
}
const base=api.replace(/\/$/,'');
async function call(path,{method='GET',body}={}){
  const response=await fetch(`${base}${path}`,{method,headers:{authorization:`Bearer ${token}`,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
    if(response.status===401)throw new Error(`E2E_ACCESS_TOKEN ditolak/expired pada ${method} ${path}. Perbarui token sesi Supabase di worker/.env, lalu ulangi E2E.`);
    throw new Error(`${method} ${path} -> ${response.status}: ${data.error??'unknown API error'}`);
  }
  return data;
}
const submitted=JSON.parse(answers);
if(!Array.isArray(submitted)||submitted.length!==8||submitted.some((answer)=>typeof answer!=='string'||!answer.trim()))throw new Error('E2E_INTERVIEW_ANSWERS must be an array of exactly eight non-empty strings.');
console.log('1/5 Auth session and ownership');
if(process.env.E2E_CREATE_PROJECT==='true'){
  if(process.env.E2E_SKIP_PROFILE_UPDATE!=='true')await call('/v1/auth/profile',{method:'POST',body:{displayName:'Client Uji E2E',businessName:'Usaha Contoh Uji',businessField:'Layanan digital',city:'Tuban',representativeConfirmed:true}});
  const created=await call('/v1/projects',{method:'POST',body:{title:`E2E trial ${new Date().toISOString()}`,consents:{terms:true,privacy:true,voiceRecording:true}}});
  projectId=created.project.id;
  console.log('Created dedicated test project.');
}
const projects=await call('/v1/projects');
if(!projects.projects.some((project)=>project.id===projectId))throw new Error('Test project is not owned by authenticated account.');
console.log('2/5 Interview turn persistence and brief completeness');
const interview=await call(`/v1/projects/${projectId}/interview`);
if(process.env.E2E_RESUME_APPROVED_BRIEF!=='true'){
  const completedTurns=interview.messages.filter((message)=>message.role==='client').length;
  for(const answer of submitted.slice(completedTurns))await call(`/v1/projects/${projectId}/interview/turn`,{method:'POST',body:{answer}});
}
const currentInterview=await call(`/v1/projects/${projectId}/interview`);
if(!currentInterview.brief||!Object.values(currentInterview.brief.completeness).every(Boolean))throw new Error('Interview did not produce a complete brief.');
console.log('3/5 Brief approval and server-side generation gate');
if(!currentInterview.brief.approved_at)await call(`/v1/projects/${projectId}/brief/approve`,{method:'POST',body:{briefId:currentInterview.brief.id}});
let queued;
const beforeGenerate=await call(`/v1/projects/${projectId}/generation-status`);
if(beforeGenerate.status==='ready'&&beforeGenerate.demo?.private_url){
  queued={jobId:'existing ready demo'};
}else{
  try{queued=await call(`/v1/projects/${projectId}/generate`,{method:'POST',body:{}});}
  catch(error){if(!/-> 409: Project (?:sedang diproses|sudah berada di antrean)\./.test(String(error.message)))throw error;queued={jobId:'existing queued job'};}
}
console.log(`4/5 Generation job ${queued.jobId}`);
const deadline=Date.now()+Number(process.env.E2E_TIMEOUT_MS??600000);
let status;
while(Date.now()<deadline){
  status=await call(`/v1/projects/${projectId}/generation-status`);
  console.log(`status=${status.status}`);
  if(status.status==='ready'&&status.demo?.private_url)break;
  if(status.status==='failed'||status.status==='needs_admin')throw new Error(`Generation ended in ${status.status}.`);
  await new Promise((resolve)=>setTimeout(resolve,4000));
}
if(!status?.demo?.private_url)throw new Error('Generation timed out before a private demo became active.');
console.log('5/5 Private demo is active after the worker checker passed at 375px and 1366px.');
}

main().catch((error)=>{
  console.error(`E2E failed: ${error instanceof Error?error.message:String(error)}`);
  process.exitCode=1;
});
