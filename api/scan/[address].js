const BASE = 'https://pro-api.coingecko.com/api/v3';
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const cache = new Map();
const num = value => { if (value === null || value === undefined || value === '') return null; const n = Number(value); return Number.isFinite(n) ? n : null; };
const attrs = payload => payload?.data?.attributes || payload?.data?.[0]?.attributes || {};
const usd = value => value == null ? 'Unavailable' : new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:value < 1 ? 8 : 2}).format(value);
const ageDays = value => { const n = Date.parse(value); return Number.isFinite(n) ? Math.max(0,(Date.now()-n)/86400000) : null; };
async function cg(path, params={}) {
  const url = new URL(BASE + path);
  for (const [key,value] of Object.entries(params)) if (value != null && value !== '') url.searchParams.set(key,String(value));
  const response = await fetch(url,{headers:{'x-cg-pro-api-key':process.env.COINGECKO_API_KEY,accept:'application/json'},signal:AbortSignal.timeout(12000)});
  if (!response.ok) { const error = new Error('CoinGecko request failed'); error.status=response.status; throw error; }
  return response.json();
}
function signals(r) {
  const m=r.market, h=r.holders, out=[];
  const l=m.liquidityUsd;
  out.push({id:'liquidity',label:'Pool liquidity',severity:l==null?'unknown':l<10000?'high':l<50000?'medium':'observed',value:l==null?'Unavailable':usd(l),why:l==null?'No liquidity value was returned.':l<10000?'Low reported liquidity can mean higher price impact and difficulty exiting.':l<50000?'Liquidity is relatively limited; modest trades may move price.':'Reported liquidity is context, not a guarantee it will remain available.',source:'CoinGecko on-chain pool data'});
  const age=m.poolCreatedAt?ageDays(m.poolCreatedAt):null;
  out.push({id:'age',label:'Pool age',severity:age==null?'unknown':age<1?'high':age<7?'medium':'observed',value:age==null?'Unavailable':age<1?Math.max(1,Math.floor(age*24))+' hours':Math.floor(age)+' days',why:age==null?'The API did not return a pool creation timestamp.':age<1?'A newly created pool has little history.':age<7?'This pool has less than a week of history.':'Pool age is context, not proof of legitimacy.',source:'CoinGecko pool metadata'});
  const known=h.items.filter(x=>x.percentage!=null), share=known.reduce((s,x)=>s+x.percentage,0);
  out.push({id:'holders',label:'Top-holder concentration',severity:!h.available||!known.length?'unknown':share>=50?'high':share>=25?'medium':'observed',value:!h.available||!known.length?'Unavailable':share.toFixed(1)+'% across returned top holders',why:!h.available||!known.length?'Concentration could not be calculated from returned fields. Unknown is not a clean bill of health.':'Only returned top-holder percentages are summed; exclusions and coverage affect interpretation.',source:'CoinGecko top holders endpoint'});
  out.push({id:'activity',label:'Recent trading activity',severity:!r.trades.available?'unknown':r.trades.count===0?'medium':'observed',value:!r.trades.available?'Unavailable':r.trades.count+' recent trade records returned',why:!r.trades.available?'Recent trade records were unavailable.':r.trades.count===0?'No trade records were returned; this may reflect activity or endpoint coverage.':'Trade records show activity, not guaranteed exit liquidity.',source:'CoinGecko trades endpoint'});
  out.push({id:'price',label:'Price data',severity:m.priceUsd==null?'unknown':'observed',value:m.priceUsd==null?'Unavailable':usd(m.priceUsd),why:m.priceUsd==null?'No price was returned.':'Price can be volatile, delayed, or pool-specific.',source:'CoinGecko on-chain token data'});
  return out;
}
export default async function handler(req,res) {
 try {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  const address=String(req.query.address||'').trim();
  if(!ADDRESS.test(address)) return res.status(400).json({error:'Enter a valid Solana token mint address.'});
  if(!process.env.COINGECKO_API_KEY) return res.status(503).json({error:'Live API is not configured yet. Demo mode is available; configure COINGECKO_API_KEY as an encrypted deployment secret.'});
  const old=cache.get(address);
  if(old&&Date.now()-old.at<45000) return res.status(200).json({...old.data,cached:true});
  const network='solana';
  const results=await Promise.allSettled([
    cg('/onchain/networks/'+network+'/tokens/'+encodeURIComponent(address),{include:'top_pools'}),
    cg('/onchain/networks/'+network+'/tokens/'+encodeURIComponent(address)+'/info'),
    cg('/onchain/networks/'+network+'/tokens/'+encodeURIComponent(address)+'/pools',{page:1}),
    cg('/onchain/networks/'+network+'/tokens/'+encodeURIComponent(address)+'/top_holders',{page:1}),
    cg('/onchain/networks/'+network+'/tokens/'+encodeURIComponent(address)+'/trades',{page:1})
  ]);
  const [tr,ir,pr,hr,xr]=results;
  if(tr.status==='rejected'&&ir.status==='rejected'&&pr.status==='rejected'){
    const status=tr.reason?.status===404?404:tr.reason?.status===401||tr.reason?.status===403?tr.reason.status:502;
    return res.status(status).json({error:status===404?'Token not found on the Solana network in CoinGecko data.':status===401||status===403?'CoinGecko rejected the key or this endpoint is not enabled for the API plan.':'Could not retrieve token data. Check endpoint access and rate limits.'});
  }
  const tp=tr.status==='fulfilled'?tr.value:{}, ip=ir.status==='fulfilled'?ir.value:{}, pp=pr.status==='fulfilled'?pr.value:{}, hp=hr.status==='fulfilled'?hr.value:{}, xp=xr.status==='fulfilled'?xr.value:{};
  const t=attrs(tp), i=attrs(ip);
  const poolRows=Array.isArray(pp.data)?pp.data:(Array.isArray(tp.included)?tp.included:[]);
  const holderRows=Array.isArray(hp.data)?hp.data:[];
  const tradeRows=Array.isArray(xp.data)?xp.data:[];
  const pools=poolRows.map(x=>({...x.attributes,id:x.id}));
  const holders=holderRows.map(x=>({...x.attributes,id:x.id}));
  const trades=tradeRows;
  const pool=pools[0]||{};
  const r={
    address,network,source:'CoinGecko / GeckoTerminal',fetchedAt:new Date().toISOString(),mode:'live',
    token:{name:t.name||i.name||t.base_token_name||'Unknown token',symbol:t.symbol||i.symbol||t.base_token_symbol||'—',image:i.image?.large||i.image?.small||i.image_url||null,description:i.description||null},
    market:{priceUsd:num(t.price_usd??t.price),marketCapUsd:num(t.market_cap_usd),fdvUsd:num(t.fdv_usd),volume24hUsd:num(t.volume_24h_usd),priceChange24h:num(t.price_change_percentage_24h),liquidityUsd:num(pool.reserve_in_usd??pool.liquidity_usd),poolName:pool.name||pool.pool_name||null,poolAddress:pool.address||null,poolCreatedAt:pool.pool_created_at||null,poolCount:pools.length},
    holders:{available:hr.status==='fulfilled'&&Array.isArray(hp.data)&&holders.length>0,count:num(hp.meta?.total)??(holders.length||null),items:holders.slice(0,10).map(x=>({address:x.address||x.owner||x.id,percentage:num(x.percentage??x.share_percentage??x.total_supply_percentage)}))},
    trades:{available:xr.status==='fulfilled'&&Array.isArray(xp.data),count:trades.length,items:trades.slice(0,20).map(x=>({type:x.attributes?.kind||x.attributes?.tx_type||'trade',timestamp:x.attributes?.block_timestamp||null,amountUsd:num(x.attributes?.volume_in_usd)}))},
    availability:{token:tr.status==='fulfilled',info:ir.status==='fulfilled',pools:pr.status==='fulfilled',holders:hr.status==='fulfilled'&&Array.isArray(hp.data),trades:xr.status==='fulfilled'&&Array.isArray(xp.data)}
  };
  r.signals=signals(r); cache.set(address,{at:Date.now(),data:r}); return res.status(200).json(r);
 } catch (error) {
  console.error('solana_shield_scan_handler_error', error);
  if (!res.headersSent) return res.status(500).json({error:'Unexpected server error while scanning. Please retry. If the problem continues, check the deployment logs.'});
 }
}
