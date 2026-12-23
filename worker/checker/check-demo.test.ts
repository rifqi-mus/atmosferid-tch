import { createServer, type Server } from 'node:http';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDemoUrl } from './check-demo.js';

let server:Server;let baseUrl:string;
before(async()=>{
  server=createServer((request,response)=>{
    if(request.url==='/fail'){
      response.writeHead(200,{'content-type':'text/html'});
      response.end('<!doctype html><html><head><script>console.error("fixture error")</script><style>body{width:900px}</style></head><body>fixture fail</body></html>');return;
    }
    response.writeHead(200,{'content-type':'text/html'});
    response.end('<!doctype html><html><head><meta name="robots" content="noindex,nofollow"><style>*{box-sizing:border-box}body{margin:0}section{max-width:100%;padding:8px}</style></head><body><section data-atm-id="intro">Fixture demo</section></body></html>');
  });
  await new Promise<void>((resolve)=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address();if(!address||typeof address==='string')throw new Error('No test server port');baseUrl=`http://127.0.0.1:${address.port}`;
});
after(async()=>{await new Promise<void>((resolve,reject)=>server.close((error)=>error?reject(error):resolve()));});

test('passes a demo with noindex, a revision target, clean console and both viewports',async()=>{
  const result=await checkDemoUrl(baseUrl);
  assert.equal(result.passed,true,JSON.stringify(result.errors));
  assert.deepEqual(result.viewports,[375,1366]);
  assert.equal(result.noindex,true);
  assert.equal(result.sectionCount,1);
});

test('rejects console errors, missing noindex and missing revision targets',async()=>{
  const result=await checkDemoUrl(`${baseUrl}/fail`);
  assert.equal(result.passed,false);
  assert.ok(result.errors.some((item)=>item.includes('console')));
  assert.ok(result.errors.some((item)=>item.includes('noindex')));
  assert.ok(result.errors.some((item)=>item.includes('data-atm-id')));
});
