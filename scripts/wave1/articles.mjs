// Bilingual editorial articles. Curated articles require live evidence from the current run.
// Later runs generate new articles from current items when that evidence is no longer available.
import { createHash } from 'node:crypto';

const FENCE = String.fromCharCode(96).repeat(3);
const tick = s => String.fromCharCode(96)+s+String.fromCharCode(96);
const money = n => n == null ? 'unknown' : '$' + (n === 0 ? '0' : n < 0.01 ? n.toFixed(6).replace(/0+$/,'') : n.toFixed(4).replace(/0+$/,'').replace(/\.$/,''));
const fmt = n => Number(n).toLocaleString('en-US');
const round = n => Math.round(n*1e8)/1e8;
const idFor = s => 'article_'+createHash('sha256').update(s).digest('hex').slice(0,16);
const norm = u => String(u||'').replace(/^https?:\/\/(www\.)?/,'').replace(/\/+$/,'').toLowerCase();

const PRICE_URLS = {
 claude:'https://platform.claude.com/docs/en/about-claude/pricing.md',
 deepseek:'https://api-docs.deepseek.com/quick_start/pricing.md',
 grok:'https://docs.grok.com/developers/models.md',
 gemini:'https://aistudio.google.com/docs/pricing.md'
};
const PUBLIC_PRICE = {
 claude:'https://platform.claude.com/docs/en/about-claude/pricing',
 deepseek:'https://api-docs.deepseek.com/quick_start/pricing/',
 grok:'https://docs.grok.com/developers/models',
 gemini:'https://aistudio.google.com/docs/pricing'
};
const table = md => md.split('\n').filter(l=>l.trim().startsWith('|')).map(l=>l.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim()));
const dollar = s => {
 const m=String(s??'').match(/^\s*\$\s*(\d+(?:\.\d+)?)/);
 return m?Number(m[1]):null;
};

export async function fetchPricing(fetchText,now) {
 const result={checkedAt:new Date(now).toISOString(),currency:'USD',unit:'per 1M tokens',models:[],tools:[],errors:[]};
 const add=(key,model,input,output,extra={})=>{
   if(input!==null&&output!==null) result.models.push({key,model,inputPerMillion:input,outputPerMillion:output,
     status:'verified_official',sourceUrl:PUBLIC_PRICE[key.split('-')[0]],checkedAt:result.checkedAt,...extra});
 };
 await Promise.all(Object.entries(PRICE_URLS).map(async ([provider,url])=>{
  try {
   const text=await fetchText(url);
   const rows=table(text);
   const before=result.models.length;
   if(provider==='claude') {
    const seen=new Set();
    for(const r of rows) {
      if(/^Claude (Opus|Sonnet|Haiku|Fable) \d/.test(r[0])&&r.length===6&&!seen.has(r[0])) {
        seen.add(r[0]);
        const key=r[0]==='Claude Sonnet 5.6'?'claude-sonnet-5-6':r[0]==='Claude Opus 5.6'?'claude-opus-5-6':
          'claude-'+r[0].toLowerCase().replace(/[^a-z0-9]+/g,'-');
        add(key,r[0],dollar(r[1]),dollar(r[5]),{cachedInputPerMillion:dollar(r[4]),tier:'standard'});
      }
    }
    if(/Batch API allows asynchronous processing[^\n]*50 percent discount/i.test(text))
      result.tools.push({key:'claude-batch',name:'Claude Batch API',discount:0.5,status:'verified_official',sourceUrl:PUBLIC_PRICE.claude,checkedAt:result.checkedAt});
   } else if(provider==='deepseek') {
    const header=rows.find(r=>r[0]==='MODEL');
    const col=header?.findIndex(c=>c.startsWith('deepseek-flash'))??-1;
    if(col<0) throw new Error('DeepSeek Flash pricing column not found');
    const version=rows.find(r=>r[0]==='MODEL VERSION')?.[col]||null;
    for(const tier of ['OFF-PEAK','PEAK']) {
      const inp=rows.find(r=>r[1]?.includes('CACHE MISS')&&r[2]===tier);
      const out=rows.find(r=>r[1]?.includes('OUTPUT TOKENS')&&r[2]===tier);
      const cache=rows.find(r=>r[1]?.includes('CACHE HIT')&&r[2]===tier);
      add('deepseek-flash-'+(tier==='PEAK'?'peak':'offpeak'),'DeepSeek Flash'+(version?' ('+version+')':''),
        dollar(inp?.[col]),dollar(out?.[col]),{tier:tier.toLowerCase(),cachedInputPerMillion:dollar(cache?.[col]),modelVersion:version});
    }
    const search=rows.find(r=>r[0]?.startsWith('Search API'));
    if(search&&dollar(search[2])!==null) result.tools.push({key:'deepseek-search',name:search[0],priceUsd:dollar(search[2]),unit:'per 1,000 successful requests',status:'verified_official',sourceUrl:PUBLIC_PRICE.deepseek,checkedAt:result.checkedAt});
   } else if(provider==='grok') {
    for(const r of rows) if(r[0]?.startsWith('grok-')&&r.length===5)
      add('grok-'+r[0].replace(/[^a-z0-9]+/gi,'-'),r[0],dollar(r[2]),dollar(r[4]),{cachedInputPerMillion:dollar(r[3]),tier:'standard'});
   } else if(provider==='gemini') {
    const section=text.split(/^## /m).find(s=>/^Gemini Helium\b/.test(s));
    if(section) {
      const standard=section.split(/<table>/)[1]?.split('</table>')[0]||'';
      const trs=[...standard.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m=>[...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c=>c[1].replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()));
      const inp=trs.find(r=>/^Input price/i.test(r[0]));
      const out=trs.find(r=>/^Output price/i.test(r[0]));
      add('gemini-helium','Gemini Helium',dollar(inp?.[2]),dollar(out?.[2]),{tier:'standard',freeTier:inp?.[1]||null});
    }
   }
   if(result.models.length===before && !result.models.some(m=>m.key.startsWith(provider+'-'))) throw new Error('No pricing rows parsed');
  } catch(e) {result.errors.push({provider,url,error:String(e.message||e).slice(0,200)});}
 }));
 result.models.sort((a,b)=>a.key.localeCompare(b.key));
 result.tools.sort((a,b)=>a.key.localeCompare(b.key));
 return result;
}

function scenario(p,inputTokens,outputTokens,runs=1,extraUsd=0) {
 if(!p) return null;
 const inputCost=inputTokens*p.inputPerMillion/1e6;
 const outputCost=outputTokens*p.outputPerMillion/1e6;
 return {
   model:p.model,tier:p.tier,inputTokens,outputTokens,runs,
   inputCostUsd:round(inputCost),outputCostUsd:round(outputCost),extraToolCostUsd:round(extraUsd),
   estimatedRunCostUsd:round(inputCost+outputCost+extraUsd),
   estimatedTotalUsd:round((inputCost+outputCost+extraUsd)*runs),
   formula:'('+inputTokens+' / 1,000,000 × '+p.inputPerMillion+') + ('+outputTokens+' / 1,000,000 × '+p.outputPerMillion+')'+(extraUsd?' + '+extraUsd:''),
   status:'estimate',sourceUrl:p.sourceUrl
 };
}
function sourceOf(x) {
 return {recipeId:x.id,title:x.title,url:x.originalUrl||x.url,publishedAt:x.publishedAt,publishedDate:x.publishedDate,datePrecision:x.datePrecision,dateBasis:x.dateBasis,kind:'feed_item'};
}
function dateLabel(x,_lang='en') {
 if(x.datePrecision==='day') return x.publishedDate;
 const d=new Date(x.publishedAt);
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(d)+' UTC+8';
}
function cite(x,lang='en') {
 return '['+x.title.replace(/[[\]]/g,'')+']('+(x.originalUrl||x.url)+')'+(lang==='en'?', published ':'，發布於 ')+dateLabel(x,lang);
}
function skill(name,description,lines) {
 return ['---','name: '+name,'description: '+JSON.stringify(description),'---','',...lines].join('\n');
}
function costObject(prices,scenarios,tools,notes) {
 return {
   status:'estimated_from_verified_official_prices',currency:'USD',
   officialPricing:prices.filter(Boolean),
   officialToolPricing:tools.filter(Boolean),
   estimatedRunCostUsd:scenarios[0]?.estimatedRunCostUsd??null,
   scenarios:scenarios.filter(Boolean),
   measuredRunCostUsd:null,
   notes
 };
}
function costTable(cost,lang) {
 const zh=lang==='zh-TW';
 const lines=[];
 lines.push(zh?'### 已核實的官方價格':'### Verified official prices','');
 lines.push(zh?'| 模型或工具 | 輸入／百萬 tokens | 輸出／百萬 tokens | 來源 |':'| Model or tool | Input per 1M tokens | Output per 1M tokens | Source |','|---|---:|---:|---|');
 for(const p of cost.officialPricing) lines.push('| '+p.model+(p.tier&&p.tier!=='standard'?' ('+p.tier+')':'')+' | '+money(p.inputPerMillion)+' | '+money(p.outputPerMillion)+' | ['+(zh?'官方價格':'Official pricing')+']('+p.sourceUrl+') |');
 lines.push('');
 for(const t of cost.officialToolPricing) {
   if(t.priceUsd!==undefined) lines.push('- ['+t.name+']('+t.sourceUrl+') '+(zh?'每次成功請求的計價為每 1,000 次 ':'costs ')+money(t.priceUsd)+(zh?'。':' per 1,000 successful requests.'));
   else if(t.discount!==undefined) lines.push('- ['+t.name+']('+t.sourceUrl+') '+(zh?'輸入與輸出 tokens 均享五折。':'gives a 50% discount on input and output tokens.'));
   else lines.push('- ['+t.name+']('+t.sourceUrl+') '+(zh?t.descriptionZh:t.description));
 }
 if(cost.officialToolPricing.length) lines.push('');
 lines.push(zh?'### 依假設用量計算的執行成本':'### Estimated cost for an assumed workload','');
 lines.push(zh?'| 模型 | 每次輸入 tokens | 每次輸出 tokens | 單次估算 | 次數 | 合計估算 |':'| Model | Input tokens per run | Output tokens per run | Estimated per run | Runs | Estimated total |','|---|---:|---:|---:|---:|---:|');
 for(const s of cost.scenarios) lines.push('| '+s.model+(s.tier&&s.tier!=='standard'?' ('+s.tier+')':'')+' | '+fmt(s.inputTokens)+' | '+fmt(s.outputTokens)+' | '+money(s.estimatedRunCostUsd)+' | '+s.runs+' | '+money(s.estimatedTotalUsd)+' |');
 lines.push('');
 for(const s of cost.scenarios) lines.push('- '+s.model+(s.tier&&s.tier!=='standard'?' ('+s.tier+')':'')+' '+tick(s.formula+' = '+money(s.estimatedRunCostUsd)));
 lines.push('',zh?cost.notes['zh-TW']:cost.notes.en);
 return lines.join('\n');
}

function assemble({slug,category,items,extraSources=[],title,summary,model,toolchain,outcome,cost,sections,takeaway,skills,now,generation='curated'}) {
 const sources=[...items.map(sourceOf),...extraSources];
 const content={};
 for(const lang of ['en','zh-TW']) {
   const zh=lang==='zh-TW';
   const parts=['# '+title[lang],'',summary[lang],''];
   parts.push(zh?'## 配方':'## Recipe','');
   parts.push('- **'+(zh?'AI 模型':'AI model')+'** '+model);
   parts.push('- **'+(zh?'工具':'Toolchain')+'** '+toolchain.join(', '));
   parts.push('- **'+(zh?'已公開的結果':'Reported outcome')+'** '+outcome[lang]);
   parts.push('- **'+(zh?'估算執行成本':'Estimated run cost')+'** '+(cost.estimatedRunCostUsd===null?(zh?'未知':'unknown'):money(cost.estimatedRunCostUsd)),'');
   for(const s of sections[lang]) parts.push('## '+s.heading,'',s.body,'');
   parts.push(zh?'## 成本拆解':'## Cost breakdown','',costTable(cost,lang),'');
   parts.push(zh?'## 現在可以做的事':'## What to do next','',takeaway[lang],'');
   parts.push('## SKILL.md','',FENCE+'markdown',skills[lang],FENCE,'');
   parts.push(zh?'## 來源':'## Sources','');
   for(const s of sources) {
     parts.push('- ['+s.title.replace(/[[\]]/g,'')+']('+s.url+')'+(s.publishedAt?(zh?'，來源日期 ':' , source date ').replace(' ,',',')+dateLabel(s,lang):(zh?'，查核日期 ':' , checked ').replace(' ,',',')+new Date(now).toISOString().slice(0,10)));
   }
   content[lang]=parts.join('\n')+'\n';
 }
 return {
   id:idFor(slug),slug,category,status:'draft',generation,
   publishedAt:new Date(now).toISOString(),
   title,summary,recipeIds:items.map(x=>x.id),sources,
   recipe:{
     aiModel:model,toolchain,outcome,
     formula:{en:model+' + '+toolchain.join(' + ')+' = '+outcome.en, 'zh-TW':model+' + '+toolchain.join(' + ')+' = '+outcome['zh-TW']}
   },
   cost,sections,takeaway,skillMd:skills,content
 };
}

async function evidence(fetchText,url,required) {
 try {
   const text=await fetchText(url);
   const decoded=text.replace(/&nbsp;|&#160;/g,' ').replace(/\u00a0/g,' ');
   const missing=required.filter(r=>!decoded.includes(r));
   return {ok:missing.length===0,url,text,missing};
 } catch(e) {return {ok:false,url,error:String(e.message||e),missing:required};}
}

export async function buildArticles({models,skills,pricing,now,fetchText}) {
 const all=[...models,...skills].filter(x=>x.freshness==='live');
 const find=u=>all.find(x=>norm(x.url)===norm(u)||x.alsoReportedBy?.some(a=>norm(a.url)===norm(u)));
 const p=k=>pricing.models.find(x=>x.key===k);
 const tool=k=>pricing.tools.find(x=>x.key===k);
 const articles=[];
 const claude=find('https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6');
 const claudeApi=models.find(x=>x.freshness==='live'&&x.source.id==='claude-api'&&x.publishedDate==='2026-12-21');
 const scroll=find('https://github.com/scrolltide/ai-studio-skill');
 const marketing=find('https://github.com/boringmarketer/boring-marketing-skills');
 const deep=find('https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214');
 const deepApi=models.find(x=>x.freshness==='live'&&x.source.id==='deepseek-api'&&x.publishedDate==='2026-12-14');

 const urls={
   claude:'https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6',
   scroll:'https://raw.githubusercontent.com/scrolltide/ai-studio-skill/main/README.md',
   marketing:'https://raw.githubusercontent.com/boringmarketer/boring-marketing-skills/main/README.md',
   deep:'https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214/raw/main/README.md'
 };
 const checks=await Promise.all([
   claude?evidence(fetchText,urls.claude,['73.0%','67.9%','around 10% more','Dec 21, 2026']):null,
   scroll?evidence(fetchText,urls.scroll,['Twelve free builds','0, 25, 50, 75 and 100%','redistribute them as templates']):null,
   marketing?evidence(fetchText,urls.marketing,['32 skills','/start-here','MIT licensed']):null,
   deep?evidence(fetchText,urls.deep,['MIT License','DeepSeek-V4.1-Flash-1214']):null
 ]);
 const [ec,es,em,ed]=checks;
 const notes={
   en:'Run costs are estimates based on the stated token assumptions, not measured usage. They exclude taxes, retries beyond the assumed workload, hosting, and subscription fees. Replace the assumptions with token counts from your own API logs.',
   'zh-TW':'執行成本是依上述假設用量估算，並非實測帳單。未計入稅金、假設用量以外的重試、主機及訂閱費。實際使用時，請以自己的 API 紀錄替換這些用量。'
 };
 const priceSource=k=>({title:({claude:'Anthropic API pricing',deepseek:'DeepSeek API pricing',grok:'xAI Grok API pricing',gemini:'Google Gemini API pricing'})[k],url:PUBLIC_PRICE[k],publishedAt:null,kind:'official_pricing',checkedAt:pricing.checkedAt});
 const support=(title,url)=>({title,url,publishedAt:null,kind:'supporting_documentation',checkedAt:new Date(now).toISOString()});

 if(claude&&claudeApi&&ec?.ok&&p('claude-sonnet-5-6')&&p('claude-opus-5-6')) {
   const so=p('claude-sonnet-5-6'),op=p('claude-opus-5-6'),ds=p('deepseek-flash-offpeak');
   const batch=tool('claude-batch');
   const prices=[so,op,...(ds?[ds]:[])];
   const scenarios=[scenario(so,50000,8000,30),scenario(op,50000,8000,30),...(ds?[scenario(ds,50000,8000,30)]:[])];
   if(batch) {
     const b=scenario({...so,model:so.model+' Batch API',inputPerMillion:so.inputPerMillion*(1-batch.discount),outputPerMillion:so.outputPerMillion*(1-batch.discount)},50000,8000,30);
     scenarios.push(b);
   }
   const cost=costObject(prices,scenarios,[batch],notes);
   const items=[claude,claudeApi,...(deep&&ed?.ok?[deep]:[])];
   const sk=skill('runplay-compare-claude-models','Compare Claude models on a daily AI news summary before switching production traffic.',[
     '# Compare models for a daily AI digest','',
     '1. Collect five public AI announcements with their original URLs and publication dates.',
     '2. Send the same input to claude-sonnet-5-6 and claude-opus-5-6. Set reasoning effort explicitly.',
     '3. Ask each model to return the change, affected users, migration requirements, and source URL.',
     '4. Check every statement against the original announcement. Handle schema_enforcement_failed as an error.',
     '5. Record input tokens, output tokens, latency, and factual errors for each run.',
     '6. Use the cheaper model if it passes all factual checks. Do not change production settings without approval.'
   ]);
   const skZh=skill('runplay-compare-claude-models','在正式切換前，用每日 AI 新聞摘要比較 Claude 模型。',[
     '# 比較每日 AI 摘要使用的模型','',
     '1. 收集五則公開 AI 公告，保留原始網址與發布日期。',
     '2. 將相同內容分別送給 claude-sonnet-5-6 與 claude-opus-5-6，並明確設定推理強度。',
     '3. 要求各模型列出變更內容、受影響的使用者、遷移要求與來源網址。',
     '4. 逐項對照原始公告。遇到 schema_enforcement_failed 時，將該次回應視為錯誤。',
     '5. 記錄每次執行的輸入 tokens、輸出 tokens、延遲與事實錯誤。',
     '6. 若較便宜的模型通過所有事實檢查，就採用該模型。變更正式環境前先取得同意。'
   ]);
   articles.push(assemble({
     slug:'claude-5-6-daily-ai-digest',category:'model-updates',items,now,
     extraSources:[priceSource('claude'),...(ds?[priceSource('deepseek')]:[])],
     title:{en:'Which Claude 5.6 model should write your daily AI digest?', 'zh-TW':'每日 AI 情報摘要，該用哪一個 Claude 5.6 模型？'},
     summary:{en:'Anthropic released Claude Opus 5.6 and Claude Sonnet 5.6 on December 21, 2026. For a daily digest, start by testing Sonnet 5.6, whose standard token prices are half those of Opus 5.6.', 'zh-TW':'Anthropic 於 2026 年 12 月 21 日發布 Claude Opus 5.6 與 Claude Sonnet 5.6。製作每日摘要時，可以先測試 Sonnet 5.6，它的標準 token 單價是 Opus 5.6 的一半。'},
     model:'Claude Sonnet 5.6',toolchain:['Claude API','RunPlay source feed','JSON validation'],
     outcome:{en:'Anthropic reports 67.9% for Sonnet 5.6 and 73.0% for Opus 5.6 on Terminal-Bench 4.1. RunPlay has not run a separate model benchmark.','zh-TW':'Anthropic 公布 Sonnet 5.6 在 Terminal-Bench 4.1 的成績為 67.9%，Opus 5.6 為 73.0%。RunPlay 未另外執行模型基準測試。'},
     cost,
     sections:{
       en:[
         {heading:'What Anthropic released',body:cite(claude)+'. Anthropic describes Opus 5.6 as an improvement for coding, visual analysis, simulations, and frontend work. It describes Sonnet 5.6 as more dependable for high-volume tasks. Both models retain the per-token prices of their respective 5.5 predecessors.'},
         {heading:'Read the benchmark numbers in context',body:'The Terminal-Bench 4.1 difference between the two Claude models is 5.1 percentage points. These are vendor-reported coding results, and Anthropic says scores generally use the highest reported effort setting. They do not establish which model will summarize news more accurately. Test both on the same set of announcements and count unsupported claims.'},
         {heading:'Check existing integrations before switching',body:cite(claudeApi)+'. Sonnet 5.6 always uses thinking, with medium effort by default. If an existing integration relied on Sonnet 5.5 defaulting to high effort, set the effort explicitly. Requests that disable thinking or edit earlier conversation content can fail after migration. Thinking summaries now arrive after reasoning ends, so an interface that displays live progress needs another indicator. Anthropic also documents a new '+tick('schema_enforcement_failed')+' stop reason for structured output that does not match its schema. Opus 5.6 requires 30-day data retention unless the organization qualifies for zero data retention.'},
         {heading:'A practical daily workflow',body:'Collect the day\'s official announcements, remove duplicate URLs, and send the remaining text to Sonnet 5.6. Require a structured response containing the change, who it affects, migration steps, and the source URL. Send only failed or disputed summaries to Opus 5.6 for a second pass. If the digest can wait, use the Batch API. Anthropic notes that Sonnet 5.6 costs around 10% more at default effort in Claude Code because it brings more tools into context; the same per-token price therefore does not guarantee the same bill.'+(ds&&deep&&ed?.ok?'\n\nFor another price comparison, '+cite(deep)+'. DeepSeek publishes this model under the MIT license. The cost table includes its off-peak API rate as an alternative to test, without assuming equal output quality.':'')}
       ],
       'zh-TW':[
         {heading:'Anthropic 發布了什麼',body:cite(claude,'zh-TW')+'。Anthropic 表示，Opus 5.6 改善了程式撰寫、視覺分析、模擬與前端工作；Sonnet 5.6 則更適合大量、重複的任務。兩個模型的每 token 價格都與各自的 5.5 前代相同。'},
         {heading:'如何解讀基準測試',body:'兩個 Claude 模型在 Terminal-Bench 4.1 相差 5.1 個百分點。這些是廠商公布的程式能力成績，Anthropic 說明，除非另有註明，分數採用各項回報中最高的推理強度。這不能直接證明哪個模型寫新聞摘要更準確。請用同一批公告測試兩個模型，計算沒有來源支持的敘述。'},
         {heading:'切換前檢查現有串接',body:cite(claudeApi,'zh-TW')+'。Sonnet 5.6 一律啟用思考模式，預設推理強度為 medium。如果原本依賴 Sonnet 5.5 預設的 high，請明確指定強度。關閉思考模式，或修改先前對話內容的請求，在遷移後可能失敗。思考摘要現在會在推理結束後才回傳，因此需要即時顯示進度的介面必須另加提示。Anthropic 也新增了 '+tick('schema_enforcement_failed')+'，用於表示結構化輸出不符合指定格式。Opus 5.6 要求保留資料 30 天，符合零資料保留資格的組織除外。'},
         {heading:'每日摘要的操作流程',body:'收集當天的官方公告，移除重複網址，再把其餘內容交給 Sonnet 5.6。要求模型以固定格式回傳變更內容、受影響對象、遷移步驟與來源網址。只有未通過檢查或內容有爭議的摘要，才交給 Opus 5.6 複查。如果不需要立即產出摘要，可以使用 Batch API。Anthropic 提到，Sonnet 5.6 在 Claude Code 使用預設強度時，會讀入更多工具資訊，成本約增加 10%。因此，單價相同不代表帳單相同。'+(ds&&deep&&ed?.ok?'\n\n另一個價格比較對象是 '+cite(deep,'zh-TW')+'。DeepSeek 以 MIT 授權發布此模型。成本表列出其離峰 API 費率，供你安排對照測試；這不代表兩者輸出品質相同。':'')}
       ]
     },
     takeaway:{en:'Run five saved announcements through both Claude models, compare factual errors and token usage, and choose a default only after that test.','zh-TW':'用五則已保存的公告分別測試兩個 Claude 模型，比較事實錯誤與 token 用量後，再決定預設使用哪一個。'},
     skills:{en:sk,'zh-TW':skZh}
   }));
 }

 if(scroll&&es?.ok&&p('claude-sonnet-5-6')&&p('claude-opus-5-6')) {
   const so=p('claude-sonnet-5-6'),op=p('claude-opus-5-6');
   const cost=costObject([so,op],[scenario(so,200000,30000,1),scenario(op,200000,30000,1)],[
     {name:'Scrolltide AI Studio',sourceUrl:scroll.url,status:'verified_publisher',description:'The skill and twelve starter builds are free. Paid plans unlock the larger library; their prices were not verified.',descriptionZh:'此 Skill 與十二個起始作品免費提供。付費方案可解鎖完整作品庫，本文未核實其價格。'},
     {name:'Playwright',sourceUrl:'https://playwright.dev/',status:'open_source',description:'Used locally for screenshots. Local hardware and electricity costs are not included.',descriptionZh:'用於本機截圖。未計入本機硬體與電費。'}
   ],notes);
   const sk=skill('runplay-scroll-page','Build and check a scrolling landing page with Claude Code and Scrolltide.',[
     '# Build a scrolling landing page','',
     '1. Read the Scrolltide license and install the skill in the current project.',
     '2. Describe the page and its main scrolling interaction in one sentence.',
     '3. Choose the closest free build and run its original source before editing it.',
     '4. Replace the text, colors, typography, and media with assets approved for this project.',
     '5. Add a reduced-motion alternative for visitors who disable animation.',
     '6. Capture desktop and 390 px mobile screenshots at 0%, 25%, 50%, 75%, and 100% scroll.',
     '7. Fix browser errors, horizontal overflow, missing fonts, and hotlinked assets.',
     '8. Return the project files, screenshots, license notes, and recorded token usage.'
   ]);
   const skZh=skill('runplay-scroll-page','使用 Claude Code 與 Scrolltide 製作並檢查滾動式登陸頁。',[
     '# 製作滾動式登陸頁','',
     '1. 閱讀 Scrolltide 授權條款，並將 Skill 安裝到目前專案。',
     '2. 用一句話描述頁面內容與主要的滾動互動。',
     '3. 選擇最接近需求的免費作品，先執行原始程式再修改。',
     '4. 換成此專案可使用的文字、配色、字型與素材。',
     '5. 為關閉動畫的訪客提供減少動態效果的版本。',
     '6. 在滾動進度 0%、25%、50%、75% 與 100% 擷取桌機及 390 px 手機截圖。',
     '7. 修正瀏覽器錯誤、橫向溢位、缺少字型及直接引用外部網站素材的問題。',
     '8. 交付專案檔案、截圖、授權說明與記錄到的 token 用量。'
   ]);
   articles.push(assemble({
     slug:'scrolltide-claude-scrolling-pages',category:'frontend',items:[scroll],now,
     extraSources:[support('Scrolltide AI Studio README',urls.scroll),priceSource('claude')],
     title:{en:'Build a scrolling landing page from an existing Scrolltide project','zh-TW':'用 Scrolltide 現成作品製作滾動式登陸頁'},
     summary:{en:'Scrolltide gives Claude twelve complete scrolling websites to start from, then checks the adapted page on desktop and mobile.','zh-TW':'Scrolltide 提供十二個完整的滾動式網站讓 Claude 作為起點，並在桌機與手機上檢查修改後的頁面。'},
     model:'Claude Sonnet 5.6',toolchain:['Claude Code','Scrolltide AI Studio','Node.js','Playwright'],
     outcome:{en:'The publisher provides twelve free builds and a screenshot workflow at five scroll positions on two device types. RunPlay has not executed this skill.','zh-TW':'發布者提供十二個免費作品，以及在兩種裝置、五個滾動位置截圖檢查的流程。RunPlay 尚未實際執行此 Skill。'},
     cost,
     sections:{
       en:[
         {heading:'What the project contains',body:cite(scroll)+'. When RunPlay fetched this repository, GitHub reported '+fmt(scroll.metrics.stars)+' stars and '+fmt(scroll.metrics.forks)+' forks. The repository includes a 481-frame scroll film, a three.js perfume scene, layered parallax, and several WebGL pages. These are complete starting projects rather than text descriptions of a desired design.'},
         {heading:'How the workflow proceeds',body:'The skill first asks Claude to define the page\'s main scrolling moment in one sentence. Claude selects the closest free build, downloads its assets, and runs the original project. It then replaces the copy, palette, typography, and media. The same skill can also produce a prompt containing the adapted source for Lovable, Bolt, v0, Cursor, or Windsurf.\n\nInstall it in Claude Code with '+tick('/plugin marketplace add scrolltide/ai-studio-skill')+' followed by '+tick('/plugin install ai-studio@scrolltide')+'. For screenshots, install Playwright and Chromium in the project.'},
         {heading:'What to check before delivery',body:'The included screenshot script captures 0%, 25%, 50%, 75%, and 100% of the page on desktop and mobile, giving ten checkpoint images. It also reports browser errors, sideways scrolling, font problems, and hotlinked assets. A pinned scene that stops changing between checkpoints is flagged. For a RunPlay page, add a reduced-motion check and measure the downloaded size of image sequences, because a long frame sequence can make the first visit slow.'},
         {heading:'License limits for client work',body:'The skill instructions, house style, patterns, and scripts use the MIT license. The library builds and downloaded assets remain copyrighted by Scrolltide. Its README permits their use in your own websites and client websites, but prohibits redistributing them as templates. This matters if you plan to sell a reusable website template rather than deliver an individual client site.'}
       ],
       'zh-TW':[
         {heading:'專案包含哪些內容',body:cite(scroll,'zh-TW')+'。RunPlay 抓取此儲存庫時，GitHub 顯示 '+fmt(scroll.metrics.stars)+' 顆星與 '+fmt(scroll.metrics.forks)+' 次 fork。內容包括一段 481 幀的滾動影片、three.js 香水場景、多層視差效果，以及數個 WebGL 頁面。使用者可以直接從完整專案開始修改。'},
         {heading:'操作流程',body:'這個 Skill 會先要求 Claude 用一句話定義頁面最主要的滾動畫面。Claude 接著選擇最接近的免費作品、下載素材並執行原始專案，再替換文案、配色、字型與媒體。它也能輸出包含修改後原始碼的提示詞，交給 Lovable、Bolt、v0、Cursor 或 Windsurf。\n\n在 Claude Code 中，先執行 '+tick('/plugin marketplace add scrolltide/ai-studio-skill')+'，再執行 '+tick('/plugin install ai-studio@scrolltide')+'。若要截圖，需在專案中安裝 Playwright 與 Chromium。'},
         {heading:'交付前的檢查',body:'內附截圖腳本會在桌機與手機上，分別擷取頁面 0%、25%、50%、75% 與 100% 的畫面，共十張。它也會回報瀏覽器錯誤、橫向滾動、字型問題，以及直接引用外部網站素材的情況。若固定畫面在不同檢查點之間沒有變化，腳本會標示異常。套用到 RunPlay 時，建議再加入減少動態效果的檢查，並測量圖片序列的下載大小，因為過長的序列可能拖慢首次載入。'},
         {heading:'客戶案件的授權限制',body:'Skill 的指令、設計規範、程式模式與腳本採用 MIT 授權。作品庫與下載的素材仍由 Scrolltide 保有著作權。README 允許用於自己的網站與客戶網站，但禁止將素材當成模板再散布。如果你打算販售可重複使用的網站模板，而不只是交付單一客戶網站，就需要注意這項限制。'}
       ]
     },
     takeaway:{en:'Pick one free build, replace its content with your own, and review all ten screenshots before publishing a preview.','zh-TW':'選一個免費作品，換成自己的內容，檢查全部十張截圖後再發布預覽。'},
     skills:{en:sk,'zh-TW':skZh}
   }));
 }

 if(marketing&&em?.ok&&p('claude-sonnet-5-6')) {
   const so=p('claude-sonnet-5-6'),ds=p('deepseek-flash-offpeak'),dp=p('deepseek-flash-peak');
   const search=tool('deepseek-search');
   const prices=[...(ds?[ds]:[]),...(dp?[dp]:[]),so];
   const scenarios=[];
   if(ds) scenarios.push(scenario(ds,100000,15000,10,search?10*search.priceUsd/1000:0));
   if(dp) scenarios.push(scenario(dp,100000,15000,10,search?10*search.priceUsd/1000:0));
   scenarios.push(scenario(so,100000,15000,10));
   const cost=costObject(prices,scenarios,[
     {name:'Boring Marketing Skills',sourceUrl:marketing.url,status:'verified_publisher',description:'MIT-licensed collection. The author says all 32 skills work without a paid tool.',descriptionZh:'採 MIT 授權的技能集合。作者表示，全部 32 個 Skill 都不需要付費工具即可使用。'},
     search
   ],{
     en:notes.en+(search?' DeepSeek estimates include ten successful Search API requests per run. The Claude estimate assumes the user supplies the research material and excludes separate search charges.':''),
     'zh-TW':notes['zh-TW']+(search?' DeepSeek 估算包含每次執行十次成功的 Search API 請求。Claude 估算假設使用者已提供研究資料，未包含另外的搜尋費用。':'')
   });
   const sk=skill('runplay-local-marketing-audit','Prepare a sourced marketing audit and landing-page draft for one small business.',[
     '# Prepare a small-business marketing audit','',
     '1. Read the business website and public reviews supplied by the user.',
     '2. Run start-here to create the business and brand notes.',
     '3. Use audience-research and competitive-intel to identify repeated customer complaints, with source links.',
     '4. Use positioning-angles to draft one offer for one customer group.',
     '5. Use landing-page to draft a mobile-first page for that offer.',
     '6. Mark every unverified claim and remove invented testimonials or revenue figures.',
     '7. Save the audit and page as drafts. Do not publish, send messages, or launch ads without approval.'
   ]);
   const skZh=skill('runplay-local-marketing-audit','為一家小型商家準備附有來源的行銷檢查報告與登陸頁草稿。',[
     '# 準備小型商家的行銷檢查報告','',
     '1. 閱讀使用者提供的商家網站與公開評論。',
     '2. 執行 start-here，建立商家與品牌資料。',
     '3. 使用 audience-research 與 competitive-intel，找出重複出現的客戶抱怨並附上來源。',
     '4. 使用 positioning-angles，針對一類客戶草擬一項服務方案。',
     '5. 使用 landing-page，為該方案草擬手機優先的頁面。',
     '6. 標示所有未核實的說法，刪除捏造的客戶見證或營收數字。',
     '7. 將報告與頁面存為草稿。未經同意，不得發布、寄送訊息或投放廣告。'
   ]);
   const model=ds?'DeepSeek Flash':'Claude Sonnet 5.6';
   articles.push(assemble({
     slug:'boring-marketing-skills-client-audit',category:'monetization',items:[marketing,...(deep&&ed?.ok&&ds?[deep]:[]),...(deepApi&&ds?[deepApi]:[])],now,
     extraSources:[support('Boring Marketing Skills README',urls.marketing),priceSource('claude'),...(ds?[priceSource('deepseek')]:[])],
     title:{en:'Turn free marketing skills into a draft audit for a small business','zh-TW':'用免費行銷 Skill，為小型商家製作行銷檢查草稿'},
     summary:{en:'Boring Marketing Skills contains 32 MIT-licensed workflows. A freelancer can combine four of them into a sample audit before offering a paid service.','zh-TW':'Boring Marketing Skills 收錄 32 套 MIT 授權的工作流程。自由工作者可以組合其中四套，先做出範例報告，再決定是否提供付費服務。'},
     model,toolchain:['Claude Code or another compatible agent','Boring Marketing Skills',...(ds&&search?['DeepSeek Search API']:[])],
     outcome:{en:'The author publishes 32 skills covering research, positioning, copywriting, SEO, ads, and email. No customer revenue or conversion result was verified by RunPlay.','zh-TW':'作者公開了 32 個 Skill，涵蓋研究、定位、文案、SEO、廣告與電子郵件。RunPlay 未核實任何客戶營收或轉換成果。'},
     cost,
     sections:{
       en:[
         {heading:'What is available',body:cite(marketing)+'. GitHub reported '+fmt(marketing.metrics.stars)+' stars and '+fmt(marketing.metrics.forks)+' forks when RunPlay fetched the repository. James Dickerson, the author, says the collection was built from real campaigns. The README does not provide independently verifiable revenue figures for those campaigns.'},
         {heading:'Combine four skills into one deliverable',body:'Install the collection with '+tick('npx skills add boringmarketer/boring-marketing-skills')+'. Start with '+tick('/start-here')+', which reads the business website and reviews and writes brand files for the other skills.\n\nThen run '+tick('audience-research')+' to collect customer language from reviews and forums, '+tick('competitive-intel')+' to examine competitors, and '+tick('landing-page')+' to draft a page for one service. The resulting deliverable can contain a list of customer complaints with links, a proposed offer, and a mobile landing-page draft. This combination is a proposed workflow; the author has not reported a measured result for this exact combination.'},
         {heading:'How to test willingness to pay',body:'Prepare one sample using your own business or a business that has agreed to participate. Show the sample to a prospective client and ask whether they would pay for the same deliverable. Record the quoted price, the client\'s response, and the time spent revising it. Keep advertising and outreach under manual approval. GitHub stars indicate interest in the repository; they do not establish demand from paying clients.'},
         {heading:'Choosing the model',body:'The author lists Claude Code, Codex, and Cursor as supported agents.'+(ds?' DeepSeek also documents an Anthropic-compatible API, so DeepSeek Flash is a candidate for a lower-cost trial. Compatibility with this specific skill collection has not been tested here. Run the same business through both models and compare factual accuracy before choosing. DeepSeek\'s off-peak rates are half its peak rates.':' Use Claude Sonnet 5.6 for the initial trial and record actual usage.')}
       ],
       'zh-TW':[
         {heading:'目前可用的內容',body:cite(marketing,'zh-TW')+'。RunPlay 抓取時，GitHub 顯示 '+fmt(marketing.metrics.stars)+' 顆星與 '+fmt(marketing.metrics.forks)+' 次 fork。作者 James Dickerson 表示，這些 Skill 來自實際行銷案件，但 README 沒有提供可獨立核實的案件營收數字。'},
         {heading:'組合四個 Skill，完成一份交付內容',body:'使用 '+tick('npx skills add boringmarketer/boring-marketing-skills')+' 安裝。先執行 '+tick('/start-here')+'，讓它讀取商家網站與評論，建立其他 Skill 會共用的品牌資料。\n\n接著執行 '+tick('audience-research')+'，從評論與論壇整理客戶用語；執行 '+tick('competitive-intel')+' 分析競爭對手；最後執行 '+tick('landing-page')+'，為單一服務草擬頁面。交付內容可以包括附連結的客戶抱怨清單、建議方案，以及手機版登陸頁草稿。這是本文提出的組合方式，作者未公布此特定組合的實測成果。'},
         {heading:'測試客戶是否願意付費',body:'先用自己的生意，或取得同意的商家，製作一份範例。將範例拿給潛在客戶看，詢問對方是否願意付費購買相同內容。記錄報價、客戶回覆與修改所花的時間。廣告與對外聯絡都應保留人工核准。GitHub 星星代表有人關注這個儲存庫，不能證明已有付費客戶需求。'},
         {heading:'選擇模型',body:'作者列出的支援工具包括 Claude Code、Codex 與 Cursor。'+(ds?'DeepSeek 也提供相容 Anthropic 的 API，因此可以用 DeepSeek Flash 進行較低成本的試跑。本文尚未測試它與這套 Skill 的相容性。請讓兩個模型處理同一家商家，比較事實正確性後再做選擇。DeepSeek 離峰費率是尖峰費率的一半。':'初次試跑可使用 Claude Sonnet 5.6，並記錄實際用量。')}
       ]
     },
     takeaway:{en:'Create one draft audit for RunPlay itself, record the time and tokens used, and remove any recommendation that lacks evidence.','zh-TW':'先替 RunPlay 本身做一份行銷檢查草稿，記錄花費時間與 tokens，並刪除缺乏證據的建議。'},
     skills:{en:sk,'zh-TW':skZh}
   }));
 }

 // Future-run fallback: generate bilingual, source-grounded drafts from live items.
 const used=new Set(articles.flatMap(a=>a.recipeIds));
 const groups=[
   ['model-updates',models],
   ['frontend',skills.filter(x=>x.category==='frontend')],
   ['monetization',skills.filter(x=>x.category==='monetization')],
   ['agentic',skills]
 ];
 for(const [category,list] of groups) {
   if(articles.length>=3) break;
   if(articles.some(a=>a.category===category)) continue;
   const item=list.find(x=>x.freshness==='live'&&!used.has(x.id));
   if(!item) continue;
   used.add(item.id);
   const price=p('claude-sonnet-5-6')||pricing.models[0]||null;
   const cost=costObject(price?[price]:[],price?[scenario(price,30000,5000,1)]:[],[],notes);
   const model=price?price.model:'No verified model pricing available';
   const metricText=Object.entries(item.metrics).map(([k,v])=>k+': '+fmt(v)).join(', ');
   const sk=item.skillMd;
   articles.push(assemble({
     slug:'live-'+item.id,category,items:[item],now,generation:'automatic_extractive',
     extraSources:price?[priceSource(price.key.split('-')[0])]:[],
     title:{en:'Evaluating '+item.title,'zh-TW':'評估 '+item.title},
     summary:{en:item.summary||item.title,'zh-TW':'本文根據原始來源整理此項目。原始標題為「'+item.title+'」，詳細內容請參閱來源。'},
     model,toolchain:item.recipe.toolchain,
     outcome:{en:item.summary||item.title,'zh-TW':'原始來源描述請見下方摘錄；RunPlay 尚未獨立重現此結果。'},
     cost,
     sections:{
       en:[
         {heading:'Source report',body:cite(item)+'. '+(item.summary||item.title)},
         {heading:'Recorded engagement',body:metricText?'The source reported the following counts at '+item.metricsObservedAt+': '+metricText+'. These counts do not measure active users or revenue.':'This source does not publish engagement counts for the item.'},
         {heading:'Evaluation procedure',body:item.recipe.steps.map((s,i)=>(i+1)+'. '+s).join('\n')},
         {heading:'Limits',body:'This draft extracts information from the linked source. Check the original documentation and license before using the tool. The model named in the cost calculation is a proposed evaluation model, not a claim about which model the publisher used.'}
       ],
       'zh-TW':[
         {heading:'來源資訊',body:cite(item,'zh-TW')+'。\n\n> '+(item.summary||item.title)},
         {heading:'記錄到的互動數據',body:metricText?'來源於 '+item.metricsObservedAt+' 顯示以下數據：'+metricText+'。這些數字不等於活躍使用者或營收。':'此來源未公布該項目的互動數據。'},
         {heading:'評估步驟',body:'1. 閱讀原始文件並確認授權條款。\n2. 選一個不含敏感資料的小型任務進行測試。\n3. 記錄輸出結果、錯誤與實際 token 用量。\n4. 與目前使用的工具比較，再決定是否採用。'},
         {heading:'限制',body:'本文擷取自連結中的原始來源。使用前請查閱原始文件與授權。成本計算所列模型是建議用於測試的模型，不代表發布者使用了該模型。'}
       ]
     },
     takeaway:{en:'Test this item on one small task and save the result with its source URL.','zh-TW':'用一個小型任務測試此項目，並連同來源網址保存結果。'},
     skills:{en:sk,'zh-TW':sk}
   }));
 }
 if(articles.length!==3) throw new Error('Could not build three articles from live items');
 return articles;
}
