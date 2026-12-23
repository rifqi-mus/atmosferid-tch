import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { Redis } from 'ioredis';

const report:Record<string,string>={};
try{
  const db=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error}=await db.from('client').select('id',{head:true,count:'exact'});
  if(error){
    const message=error.message.toLowerCase();
    const status=(error as typeof error&{status?:number}).status;
    const detail=error.code??status??(message.includes('does not exist')||message.includes('could not find the table')?'table/schema':message.includes('jwt')||message.includes('api key')?'credentials':message.includes('fetch failed')?'network':'query denied');
    report.supabase=`FAIL (${detail})`;
  }else report.supabase='OK (client table reachable)';
}catch{report.supabase='FAIL (configuration or network)';}
try{
  const db=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const bucket=process.env.DEMO_STORAGE_BUCKET;
  const {data,error}=await db.storage.listBuckets();
  if(error||!data?.some((item)=>item.name===bucket&&!item.public))report.demoStorage='FAIL (private bucket missing or inaccessible)';
  else{
    const path=`__healthcheck/${crypto.randomUUID()}.html`;
    const html='<!doctype html><html><head><meta name="robots" content="noindex,nofollow"></head><body><main data-atm-id="check">ok</main></body></html>';
      const upload=await db.storage.from(bucket!).upload(path,new Blob([html],{type:'text/html'}),{contentType:'text/html',upsert:false});
    if(upload.error)report.demoStorage='FAIL (private bucket upload)';
    else{
      const signed=await db.storage.from(bucket!).createSignedUrl(path,60);
      if(signed.error||!signed.data)report.demoStorage='FAIL (private signed URL)';
      else{const response=await fetch(signed.data.signedUrl,{signal:AbortSignal.timeout(5000)});const body=await response.text();const contentType=response.headers.get('content-type')??'missing';const folder=path.slice(0,path.lastIndexOf('/'));const file=path.slice(path.lastIndexOf('/')+1);const listing=await db.storage.from(bucket!).list(folder,{search:file});const storedType=listing.data?.[0]?.metadata?.mimetype??'unknown';const validPrivateObject=response.ok&&storedType==='text/html'&&body.includes('<!doctype html')&&body.includes('data-atm-id');report.demoStorage=validPrivateObject?'OK (private HTML object; API demo proxy serves browser HTML)':`FAIL (HTTP ${response.status}; signed ${contentType}; stored ${storedType}; html-marker ${body.includes('data-atm-id')})`;}
      await db.storage.from(bucket!).remove([path]);
    }
  }
}catch{report.demoStorage='FAIL (configuration or network)';}
try{
  const redis=new Redis(process.env.REDIS_URL!,{lazyConnect:true,connectTimeout:2500,maxRetriesPerRequest:1,retryStrategy:()=>null});
  redis.on('error',()=>undefined);
  await redis.connect();await redis.ping();report.redis='OK (PING)';await redis.quit();
}catch(error){report.redis=`FAIL (${error instanceof Error&&'code'in error?String((error as NodeJS.ErrnoException).code??'connection'):'connection'})`;}
try{
  const model=process.env.GEMINI_MODEL??'gemini-3.5-flash-lite';
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`,{headers:{'x-goog-api-key':process.env.GOOGLE_AI_STUDIO_API_KEY!},signal:AbortSignal.timeout(10000)});
  report.googleAI=response.ok?'OK (model accessible)':`FAIL (HTTP ${response.status})`;
}catch{report.googleAI='FAIL (network or configuration)';}
try{
  const response=await fetch(`http://127.0.0.1:${process.env.PORT??3001}/health`,{signal:AbortSignal.timeout(2000)});
  report.api=response.ok?'OK (/health)':'FAIL (/health)';
}catch{report.api='NOT RUNNING';}
console.log(JSON.stringify(report,null,2));
if(Object.values(report).some((value)=>value.startsWith('FAIL')||value==='NOT RUNNING'))process.exitCode=1;
