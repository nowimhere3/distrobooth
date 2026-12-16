// Buyer choices are ephemeral. No URL token, analytics event or cart mutation.
const BuyerFit=(()=>{
  function matches(catalog,{query='',filter='All',plan='any',saved=[]}={}){
    const terms=query.toLowerCase().trim().split(/\s+/);
    return catalog.filter(p=>{
      if(filter==='Saved'?!saved.includes(p.id):filter!=='All'&&filter!==p.category) return false;
      if(plan==='monthly'&&!p.plan || plan==='budget'&&p.price>25) return false;
      const fields=[p.name,p.category,p.line,p.maker,p.about,p.needs,p.upgrade,p.perks].join(' ').toLowerCase();
      return terms.every(word=>fields.includes(word));
    });
  }
  function choose(catalog,selected,id){
    const items=Array.from(new Set(selected.filter(v=>catalog.some(p=>p.id===v)))).slice(0,2);
    if(items.includes(id)) return items.filter(v=>v!==id);
    if(items.length===2||!catalog.some(p=>p.id===id)) return items;
    return [...items,id];
  }
  return {matches,choose};
})();
if(typeof module!=='undefined') module.exports=BuyerFit;
