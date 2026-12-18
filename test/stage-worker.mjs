// Private synthetic traffic only. Never use this test adapter as a public MCP endpoint.
import app from '../dist/server/index.js';

const measured = new Set(['begin_practice','board_status','set_practice_mode','publish_question',
  'insert_canvas','insert_canvases','open_writing_pad','ink_link_status','ink_link_action','create_worksheet','card_status','save_card_draft','submit_cards','submit_sheet',
  'submit_worksheet','get_submission','claim_review','save_review','open_solo_board','reopen_worksheet']);
export default {
  async fetch(request,env,ctx) {
    if (!env.STAGE_TOKEN || request.headers.get('authorization') !== 'Bearer '+env.STAGE_TOKEN ||
        request.method !== 'POST' || new URL(request.url).pathname !== '/mcp') {
      return new Response(null,{status:404});
    }
    const started = Date.now();
    const body = await request.text();
    const {method,params} = JSON.parse(body);
    const op = method === 'tools/call' ? params?.name : method;
    if (!(method === 'tools/call' ? measured.has(op) : ['tools/list','resources/read'].includes(method))) {
      return new Response(null,{status:400});
    }
    const headers = {'oai-authenticated-user-id':request.headers.get('x-test-owner') === 'other' ? 'other' : 'fixture'};
    const response = await app.fetch(new Request(request.url,{method:'POST',headers,body}),{DB:env.DB},ctx);
    const result = await response.text();
    const rpc = JSON.parse(result);
    const bytes = s=>new TextEncoder().encode(s).byteLength;
    // Never log host credentials, handwriting, exercise text, user IDs or RPC arguments.
    console.log(JSON.stringify({event:'wic-stage',op,ms:Date.now()-started,inBytes:bytes(body),
      outBytes:bytes(result),failed:!!(rpc.error || rpc.result?.isError)}));
    return new Response(result,response);
  }
};
