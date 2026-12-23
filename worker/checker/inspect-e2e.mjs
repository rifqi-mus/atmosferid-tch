import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const id=process.env.E2E_PROJECT_ID;
if(!id)throw new Error('E2E_PROJECT_ID is required');
const [{data:project,error:projectError},{data:messages,error:messageError},{data:briefs,error:briefError},{data:demos,error:demoError}]=await Promise.all([
  db.from('project').select('id,status,active_demo_version_id').eq('id',id).maybeSingle(),
  db.from('message').select('role,kind,created_at').eq('project_id',id).order('created_at'),
  db.from('brief').select('id,version,completeness,approved_at,created_at').eq('project_id',id).order('version',{ascending:false}),
  db.from('demo_version').select('version,status,checker_result,created_at').eq('project_id',id).order('version',{ascending:false}),
]);
if(projectError||messageError||briefError||demoError)throw new Error('Could not inspect E2E state; check schema and server configuration.');
console.log(JSON.stringify({project:project?{status:project.status,hasActiveDemo:Boolean(project.active_demo_version_id)}:null,messages:(messages??[]).map(({role,kind,created_at})=>({role,kind,created_at})),briefs:(briefs??[]).map(({id,version,completeness,approved_at})=>({id,version,answered:Object.entries(completeness??{}).filter(([,v])=>v===true).map(([k])=>k),approved:Boolean(approved_at)})),demos:(demos??[]).map(({version,status,checker_result})=>({version,status,checkerErrors:checker_result?.errors??checker_result?.reason??[],diagnostics:checker_result?.diagnostics??[]}))},null,2));
