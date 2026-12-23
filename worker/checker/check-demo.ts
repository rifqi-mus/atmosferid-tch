import { chromium } from 'playwright';

export type CheckResult = { passed:boolean; errors:string[]; viewports:number[]; checkedAt:string; noindex:boolean; sectionCount:number; diagnostics:{width:number;status:number|null;contentType:string;bodyTextLength:number;htmlTagCount:number;robotsMetaCount:number;atmIdCount:number}[] };

export async function checkDemoUrl(url:string):Promise<CheckResult>{
  const parsed=new URL(url);
  if(!['http:','https:'].includes(parsed.protocol))throw new Error('Checker only accepts HTTP(S) URLs');
  const errors:string[]=[];let noindex=false;let sectionCount=0;const diagnostics:CheckResult['diagnostics']=[];
  const browser=await chromium.launch({headless:true});
  try{
    for(const width of [375,1366]){
      const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1});
      page.on('console',(message)=>{if(message.type()==='error')errors.push(`${width}px console: ${message.text()}`);});
      page.on('pageerror',(error)=>errors.push(`${width}px uncaught: ${error.message}`));
      page.on('requestfailed',(request)=>errors.push(`${width}px request failed: ${request.url()} (${request.failure()?.errorText??'unknown'})`));
      const response=await page.goto(url,{waitUntil:'networkidle',timeout:30000});
      if(!response||!response.ok())errors.push(`${width}px HTTP: ${response?.status()??'no response'}`);
      const state=await page.evaluate(()=>({
        bodyText:document.body?.innerText?.trim()??'',
        noindex:Boolean(document.querySelector('meta[name="robots"]')?.getAttribute('content')?.toLowerCase().includes('noindex')),
        sectionCount:document.querySelectorAll('[data-atm-id]').length,
        htmlTagCount:document.querySelectorAll('html').length,
        robotsMetaCount:document.querySelectorAll('meta[name="robots"]').length,
        scrollWidth:document.documentElement.scrollWidth,
        clientWidth:document.documentElement.clientWidth,
      }));
      if(!state.bodyText)errors.push(`${width}px: body kosong`);
      if(state.scrollWidth>state.clientWidth+1)errors.push(`${width}px: horizontal overflow ${state.scrollWidth}/${state.clientWidth}`);
      if(width===375){noindex=state.noindex;sectionCount=state.sectionCount;}
      diagnostics.push({width,status:response?.status()??null,contentType:response?.headers()['content-type']??'',bodyTextLength:state.bodyText.length,htmlTagCount:state.htmlTagCount,robotsMetaCount:state.robotsMetaCount,atmIdCount:state.sectionCount});
      await page.close();
    }
  }finally{await browser.close();}
  if(!noindex)errors.push('Demo tidak memiliki meta robots noindex');
  if(sectionCount===0)errors.push('Demo tidak memiliki elemen data-atm-id untuk revisi');
  return {passed:errors.length===0,errors,viewports:[375,1366],checkedAt:new Date().toISOString(),noindex,sectionCount,diagnostics};
}

if(process.argv[1]&&new URL(import.meta.url).pathname.toLowerCase().endsWith(process.argv[1].replaceAll('\\','/').split('/').at(-1)?.toLowerCase()??'check-demo.ts')){
  const url=process.env.DEMO_CHECK_URL;
  if(!url){console.error('DEMO_CHECK_URL is required');process.exitCode=2;}
  else{const result=await checkDemoUrl(url);console.log(JSON.stringify(result,null,2));if(!result.passed)process.exitCode=1;}
}
