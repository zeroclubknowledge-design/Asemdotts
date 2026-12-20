// DottScript for the browser: examples, the compiler (same rules as engine/src/compiler.ts, DottScript 0.5),
// model binding, plain-English error help and syntax highlighting. Used by learn.html and playground.html.
/* ---------- Examples ---------- */
const EX={
research:`dott BusinessResearch {
  version: "0.1.0"
  description: "Prepare a research brief from a local sample dataset."
  capability market_research {
    requires: [local_catalog]
    output: MarketReport
  }
  capability competitor_analysis {
    requires: [local_catalog]
    output: CompetitorReport
  }
  capability business_strategy {
    requires: [market_research, competitor_analysis]
    output: StrategyDocument
  }
  workflow business_planning {
    input: BusinessBrief
    execute {
      parallel { market_research competitor_analysis }
      then { business_strategy }
    }
  }
  resources { max_parallel_tasks: 2 }
}`,
adaptive:`dott AdaptiveResearch {
  version: "0.3.0"
  description: "Prepare a research brief from a local sample dataset."
  capability market_research {
    requires: [local_catalog]
    output: MarketReport
  }
  capability competitor_analysis {
    requires: [local_catalog]
    output: CompetitorReport
  }
  capability business_strategy {
    requires: [market_research, competitor_analysis]
    output: StrategyDocument
  }
  workflow business_planning {
    input: BusinessBrief
    execute {
      parallel { market_research competitor_analysis }
      if detailed then { business_strategy }
    }
  }
  memory { scope: user_workspace retain: run_count }
  resources { max_parallel_tasks: 2 }
}`,
models:`dott MarketScan {
  version: "1.0.0"
  description: "Scan a market with live search, then plan."
  capability market_research {
    requires: [local_catalog]
    output: MarketReport
    model {
      needs: [reasoning, web_search]
      prefer: "claude-sonnet-5-5"
      fallback: "claude-opus-5-5"
    }
  }
  capability competitor_analysis {
    requires: [local_catalog]
    output: CompetitorReport
    model { needs: [fast] }
  }
  capability business_strategy {
    requires: [market_research, competitor_analysis]
    output: StrategyDocument
    model { needs: [reasoning, long_context] }
  }
  workflow plan {
    input: BusinessBrief
    execute {
      parallel { market_research competitor_analysis }
      if detailed then { business_strategy }
    }
  }
  resources { max_parallel_tasks: 2 }
}`,
custom:`dott PricingPlan {
  version: "1.0.0"
  description: "Research the market, then propose prices of your own design."
  capability market_research {
    requires: [local_catalog]
    output: MarketReport
  }
  capability competitor_analysis {
    requires: [local_catalog]
    output: CompetitorReport
  }
  capability pricing_plan {
    requires: [market_research, competitor_analysis]
    output: PricingPlan
    job: "Propose three price tiers for the idea, using the market and competitor results."
    returns {
      tiers: list "Three tiers, cheapest first, each with a price and what it includes"
      middle_price: number "Monthly price of the middle tier, in US dollars"
      reasoning: text "Why these prices fit the customers and the alternatives"
    }
    model { needs: [reasoning] }
  }
  workflow launch {
    input: BusinessBrief
    execute {
      parallel { market_research competitor_analysis }
      then { pricing_plan }
    }
  }
  resources { max_parallel_tasks: 2 }
}`,
broken:`dott Broken {
  version: "1.0"
  description: "Three mistakes to fix. The checker finds them one by one."
  capability market_research {
    requires: [local_catalog]
    output: MarketReport
  }
  capability business_strategy {
    requires: [market_research, competitor_analysis]
    output: StrategyDocument
  }
  workflow plan {
    input: BusinessBrief
    execute {
      then { business_strategy }
      then { market_research }
    }
  }
  resources { max_parallel_tasks: 2 }
}`}

/* ---------- Compiler: the same rules as engine/src/compiler.ts (DottScript 0.5) ---------- */
const TRAITS=['reasoning','fast','web_search','long_context','vision','structured_output']
const CONTRACTS={market_research:{requires:['local_catalog'],output:'MarketReport'},competitor_analysis:{requires:['local_catalog'],output:'CompetitorReport'},business_strategy:{requires:['market_research','competitor_analysis'],output:'StrategyDocument'}}
const MODELS=[
  {id:'claude-opus-5-5',name:'Claude Opus 5.5',p:'anthropic',traits:['reasoning','web_search','long_context','vision','structured_output'],price:[4,20]},
  {id:'claude-sonnet-5-5',name:'Claude Sonnet 5.5',p:'anthropic',traits:['reasoning','fast','web_search','long_context','vision','structured_output'],price:[2,10]},
  {id:'claude-haiku-5-5',name:'Claude Haiku 5.5',p:'anthropic',traits:['fast','long_context','vision','structured_output'],price:[0.1,0.5]},
  {id:'claude-fable-5-2',name:'Claude Fable 5.2',p:'anthropic',traits:['reasoning','web_search','long_context','vision','structured_output'],price:[8,40]},
  {id:'asemdotts-sample',name:'Offline sample',p:'asemdotts',traits:['structured_output'],price:[0,0]}]
// Custom capabilities: a step with its own job and the fields it returns. Same rules as engine/src/compiler.ts.
const FIELD_TYPES=['text','list','number','yes_no']
const LIMITS={capabilities:16,fields:12,job:800,description:300}
// A Skill reference: a lowercase name and an exact version, same rule as engine/src/compiler.ts.
const SKILL_REF=/^([a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)@((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/
class DottError extends Error{constructor(m,line){super(m);this.line=line}}
function parse(src){
  if(new TextEncoder().encode(src).length>65536)throw new DottError('Source exceeds 64 KiB')
  const toks=[...src.matchAll(/\/\/[^\n]*|\s+|"(?:\\.|[^"\\\n])*"|[A-Za-z_]\w*|\d+|./gs)].filter(m=>!/^(\s|\/\/)/.test(m[0]))
  let i=0;const peek=()=>toks[i]?.[0]
  const lineOf=k=>src.slice(0,toks[k]?.index??src.length).split('\n').length
  function take(exp){const w=peek()
    if(!w||!(typeof exp==='string'?w===exp:exp.test(w))){const ls=src.slice(0,toks[i]?.index??src.length).split('\n')
      throw new DottError(ls.length+':'+(ls.at(-1).length+1)+' expected '+exp+', got '+(w??'EOF'),ls.length)}
    i++;return w}
  const id=()=>take(/^[A-Za-z_]\w*$/),field=k=>{take(k);take(':')},quoted=()=>JSON.parse(take(/^"/))
  take('dott');const name=id();take('{');field('version');const version=quoted();field('description');const description=quoted()
  const caps=[]
  while(peek()==='capability'){const at=lineOf(i);take('capability');const n=id();take('{');field('requires');take('[');const req=[id()]
    while(peek()===','){take(',');req.push(id())}take(']');field('output');const out=id();let skill,custom
    if(peek()==='job'||peek()==='returns'){custom={job:'',returns:[]}
      if(peek()==='job'){field('job');custom.job=quoted()}
      if(peek()==='returns'){take('returns');take('{')
        while(peek()!=='}'){const fl=lineOf(i),fname=id();take(':');const type=take(/^(text|list|number|yes_no)$/);custom.returns.push({name:fname,type,description:quoted(),line:fl})}
        take('}')}}
    if(peek()==='skill'){field('skill');skill=quoted()}
    let model
    if(peek()==='model'){take('model');take('{');field('needs');take('[');const needs=[id()];while(peek()===','){take(',');needs.push(id())}take(']');model={needs}
      if(peek()==='prefer'){field('prefer');model.prefer=quoted()}if(peek()==='fallback'){field('fallback');model.fallback=quoted()}take('}')}
    take('}');caps.push({name:n,requires:req,output:out,custom,skill,model,line:at})}
  const wline=lineOf(i);take('workflow');const workflow=id();take('{');field('input');const input=id();take('execute');take('{')
  const stages=[],detailed=[]
  while(peek()!=='}'){if(peek()==='if'){take('if');take('detailed');detailed.push(stages.length)}
    const mode=take(/^(parallel|then)$/);take('{');const st=[id()];if(mode==='parallel')while(peek()!=='}')st.push(id());take('}');stages.push(st)}
  take('}');take('}')
  const memory=peek()==='memory';if(memory){take('memory');take('{');field('scope');take('user_workspace');field('retain');take('run_count');take('}')}
  take('resources');take('{');field('max_parallel_tasks');const limit=Number(take(/^[1-4]$/));take('}');take('}')
  if(peek())throw new DottError('Trailing input',lineOf(i))
  return{name,version,description,caps,workflow,input,stages,detailed,memory,limit,wline}
}
function checkCustom(c,names){
  const E=(m,line=c.line)=>{throw new DottError(m,line)}
  if(!c.custom)E('Unknown capability '+c.name+'. Use a built-in one ('+Object.keys(CONTRACTS).join(', ')+'), or make your own by adding job and returns')
  if(!/^[a-z][a-z0-9_]{1,39}$/.test(c.name))E('Capability name '+c.name+' must be lowercase letters, digits and underscores, 2 to 40 long, starting with a letter')
  const{job,returns}=c.custom
  if(!job.trim())E('Add a job to '+c.name+': one or two sentences on what the step does')
  if(job.length>LIMITS.job)E('The job of '+c.name+' is over '+LIMITS.job+' characters')
  if(!returns.length)E('Add a returns block to '+c.name+' with at least one field, like summary: text "What it found"')
  if(returns.length>LIMITS.fields)E(c.name+' returns more than '+LIMITS.fields+' fields')
  const seen=new Set()
  for(const f of returns){
    if(!/^[a-z][a-z0-9_]{0,39}$/.test(f.name))E('Field '+f.name+' in '+c.name+' must be lowercase letters, digits and underscores, starting with a letter',f.line)
    if(seen.has(f.name))E('Field '+f.name+' appears twice in '+c.name,f.line)
    seen.add(f.name)
    if(!f.description.trim()||f.description.length>LIMITS.description)E('Describe field '+f.name+' in '+c.name+' in 1 to '+LIMITS.description+' characters',f.line)}
  if(!/^[A-Z][A-Za-z0-9]{1,39}$/.test(c.output))E('Output '+c.output+' of '+c.name+' must be a name like PricingPlan')
  if(Object.values(CONTRACTS).some(x=>x.output===c.output))E('Output '+c.output+' belongs to a built-in capability. Give '+c.name+' its own output name')
  if(new Set(c.requires).size!==c.requires.length)E('Repeated requirement in '+c.name)
  for(const r of c.requires){
    if(r===c.name)E(c.name+' can’t require itself')
    if(r!=='local_catalog'&&!names.includes(r))E(c.name+' requires '+r+', which isn’t a capability in this Dott. Use local_catalog or an earlier step')}
}
function compile(src){
  const a=parse(src)
  if(!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(a.version))throw new DottError('Invalid version',2)
  if(!a.description.trim()||a.input!=='BusinessBrief')throw new DottError('Expected description and BusinessBrief')
  if(a.caps.length>LIMITS.capabilities)throw new DottError('A Dott can have at most '+LIMITS.capabilities+' capabilities')
  const dec=new Map()
  for(const c of a.caps){
    if(dec.has(c.name))throw new DottError('Duplicate capability '+c.name,c.line)
    const s=CONTRACTS[c.name];const req=[...c.requires].sort()
    if(s){
      if(c.custom)throw new DottError(c.name+' is a built-in capability, so it can’t have job or returns. Remove them, or give your step another name',c.line)
      if(s.output!==c.output||req.join()!==[...s.requires].sort().join())throw new DottError('Invalid capability contract '+c.name,c.line)
    }else checkCustom(c,a.caps.map(x=>x.name))
    if(c.model){const{needs,prefer,fallback}=c.model
      if(new Set(needs).size!==needs.length||needs.some(t=>!TRAITS.includes(t)))throw new DottError('Unknown or repeated model need in '+c.name+'. Use '+TRAITS.join(', '),c.line)
      for(const m of[prefer,fallback])if(m!==undefined&&!/^[a-z0-9][a-z0-9.-]{1,62}$/.test(m))throw new DottError('Invalid model id "'+m+'" in '+c.name,c.line)
      if(prefer!==undefined&&prefer===fallback)throw new DottError('Fallback must differ from prefer in '+c.name,c.line)}
    if(c.skill!==undefined&&!SKILL_REF.test(c.skill))throw new DottError('Invalid skill "'+c.skill+'" in '+c.name+'. Use a name and an exact version, like "market-sizing@1.0.0"',c.line)
    dec.set(c.name,req)}
  const opt=new Set(),done=new Set()
  for(const[k,st]of a.stages.entries()){const cond=a.detailed.includes(k);if(cond)st.forEach(t=>opt.add(t))
    if(st.length>a.limit)throw new DottError('Parallel limit exceeded',a.wline)
    for(const t of st){if(!dec.has(t)||done.has(t)||new Set(st).size!==st.length)throw new DottError('Unknown or repeated task '+t,a.wline)
      for(const d of dec.get(t))if(d!=='local_catalog'&&(!done.has(d)||(!cond&&opt.has(d))))throw new DottError('Missing earlier dependency '+d,a.wline)}
    st.forEach(t=>done.add(t))}
  if(a.detailed.length&&a.detailed.length===a.stages.length)throw new DottError('Expected an unconditional stage',a.wline)
  if(!done.size||done.size!==dec.size)throw new DottError('Workflow must execute each capability once',a.wline)
  return a
}
// Model plan with Anthropic connected and no workspace default: prefer, fallback, then cheapest that fits.
function bind(c){
  const needs=c.model?.needs||[],cost=m=>m.price[0]+m.price[1],fits=m=>m&&needs.every(t=>m.traits.includes(t))
  const find=id=>MODELS.find(m=>m.id===id)
  for(const[id,via]of[[c.model?.prefer,'prefer'],[c.model?.fallback,'fallback']])if(id&&fits(find(id)))return{m:find(id),via}
  const e=MODELS.filter(fits).sort((x,y)=>cost(x)-cost(y));return e[0]?{m:e[0],via:'cheapest that fits'}:{m:null,via:'none'}
}

/* ---------- Plain-English help for each error ---------- */
const HELP=[
  [/expected (.+), got (.+)/,m=>'The checker expected <code>'+esc(m[1].replace(/^\/\^?|\$?\/$/g,''))+'</code> here but found <code>'+esc(m[2])+'</code>. Check the spelling, a missing brace or colon, and that the fields are in the right order.'],
  [/Invalid version/,()=>'Use three whole numbers with no leading zeros, like <code>"1.0.0"</code>.'],
  [/Invalid skill "(.*)" in (\w+)/,m=>'A <code>skill</code> line needs a lowercase name, an <code>@</code> and an exact version, like <code>"market-sizing@1.0.0"</code>. '+(m[1]?'<code>'+esc(m[1])+'</code> isn’t in that form.':'')],
  [/Invalid capability contract (\w+)/,m=>CONTRACTS[m[1]]?'Declare <code>'+m[1]+'</code> exactly as: requires <code>['+CONTRACTS[m[1]].requires.join(', ')+']</code>, output <code>'+CONTRACTS[m[1]].output+'</code>.':'<code>'+esc(m[1])+'</code> isn’t an available capability. Use market_research, competitor_analysis or business_strategy.'],
  [/Unknown capability (\w+)/,m=>'<code>'+esc(m[1])+'</code> isn’t built in. Fix the spelling, or make it your own capability: add a <code>job</code> and a <code>returns</code> block after <code>output</code>.'],
  [/is a built-in capability, so it can’t have job/,()=>'Built-in steps already have a fixed job and result. Remove <code>job</code> and <code>returns</code>, or rename the step to make it your own.'],
  [/^(Add a job|The job of)/,()=>'A custom step needs a <code>job</code>: one or two sentences, up to 800 characters, telling the model what to do.'],
  [/Add a returns block| returns more than/,()=>'List the fields the step hands back, 1 to 12, each as <code>name: type "description"</code>. Types are '+FIELD_TYPES.map(t=>'<code>'+t+'</code>').join(', ')+'.'],
  [/^(Field|Describe field) /,()=>'Field names are lowercase with underscores, each used once, with a short description in quotes.'],
  [/^Output (\w+) (of|belongs)/,()=>'A custom step needs its own output name, starting with a capital letter, like <code>PricingPlan</code>. Built-in names like <code>MarketReport</code> are taken.'],
  [/Capability name/,()=>'Name your step with lowercase letters, digits and underscores, like <code>pricing_plan</code>.'],
  [/can’t require itself|which isn’t a capability in this Dott|Repeated requirement/,()=>'<code>requires</code> lists <code>local_catalog</code> or other steps in this Dott, each once.'],
  [/Missing earlier dependency (\w+)/,m=>'A step needs <code>'+m[1]+'</code> first. Declare it, and run it in an earlier stage. A step that always runs can’t depend on an <code>if detailed</code> one.'],
  [/Parallel limit exceeded/,()=>'A parallel stage has more steps than <code>max_parallel_tasks</code>. Raise the limit (up to 4) or split the stage.'],
  [/Unknown or repeated task (\w+)/,m=>'<code>'+m[1]+'</code> is either not declared as a capability, or runs twice. Each declared step runs once.'],
  [/Workflow must execute each capability once/,()=>'Every capability you declare must appear in the execute block. Remove unused ones or add them to a stage.'],
  [/Expected an unconditional stage/,()=>'All stages are <code>if detailed</code>. Make at least one stage always run.'],
  [/Unknown or repeated model need/,()=>'Each need must be one of: '+TRAITS.map(t=>'<code>'+t+'</code>').join(', ')+', listed once.'],
  [/Fallback must differ/,()=>'<code>prefer</code> and <code>fallback</code> name the same model. Pick a different fallback or remove it.'],
  [/Invalid model id/,()=>'Model ids are lowercase letters, digits, dots and dashes, like <code>"claude-sonnet-5-5"</code>.'],
  [/Duplicate capability/,()=>'The same capability is declared twice. Remove one.'],
  [/Expected description and BusinessBrief/,()=>'The description can’t be empty, and the workflow input must be <code>BusinessBrief</code>.'],
  [/Trailing input/,()=>'There is text after the final <code>}</code>. Remove it.'],
  [/64 KiB/,()=>'The file is too big. Dotts are limited to 64 KB.']]
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
function helpFor(msg){for(const[re,f]of HELP){const m=msg.match(re);if(m)return f(m)}return''}

/* ---------- Syntax highlighting ---------- */
const KW=new Set('dott version description capability requires output job returns skill model needs prefer fallback workflow input execute parallel then if detailed memory scope retain resources max_parallel_tasks'.split(' '))
function hl(src){
  return src.replace(/(\/\/[^\n]*)|("(?:\\.|[^"\\\n])*")|([A-Za-z_]\w*)|(\d+)|([&<>])/g,(m,c,s,w,n,x)=>
    c?'<span class="c">'+esc(c)+'</span>':s?'<span class="s">'+esc(s)+'</span>':w?(KW.has(w)?'<span class="k">'+w+'</span>':/^[A-Z]/.test(w)||FIELD_TYPES.includes(w)?'<span class="t">'+w+'</span>':w):n?'<span class="n">'+n+'</span>':esc(x))
}
