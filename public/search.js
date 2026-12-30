export function distance(a,b){let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(c[j-1]+1,p[j]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[b.length]}
export function searchMedicines(meds,query){const q=query.toLowerCase().trim();if(!q)return [];return meds.filter(m=>m.active).map(m=>{const words=[m.brand,m.generic,...(m.aliases||'').split(/[,;]+/)].filter(Boolean).map(s=>s.toLowerCase().trim());const rank=Math.min(...words.map(w=>w===q?0:w.startsWith(q)?1:w.includes(q)?2:q.length>=3?Math.min(distance(q,w),distance(q,w.slice(0,q.length)))<=Math.max(1,Math.floor(q.length/4))?3+distance(q,w.slice(0,q.length))/100:99:99));return {m,rank}}).filter(x=>x.rank<99).sort((a,b)=>a.rank-b.rank||a.m.brand.localeCompare(b.m.brand)).slice(0,12).map(x=>x.m)}

export function patientAge(p){
  if(p?.age!==undefined&&p?.age!==null&&p?.age!=='')return Number(p.age);
  if(!p?.dob)return null;
  const d=new Date(p.dob+'T00:00:00Z');
  if(Number.isNaN(d.getTime()))return null;
  const now=new Date();
  let age=now.getUTCFullYear()-d.getUTCFullYear();
  const m=now.getUTCMonth()-d.getUTCMonth();
  if(m<0||(m===0&&now.getUTCDate()<d.getUTCDate()))age--;
  return age>=0&&age<=150?age:null;
}

export function parsePatientQuery(query=''){
  const tokens=String(query||'').toLowerCase().trim().split(/\s+/).filter(Boolean);
  let ageQuery=null;
  const textTokens=[];
  for(const t of tokens){
    const ageTag=t.match(/^(\d{1,3})(y|yr|yrs|yo)?$/);
    if(ageTag&&Number(ageTag[1])>=0&&Number(ageTag[1])<=150&&!t.startsWith('p-')&&ageQuery===null&&t.length<=3){
      ageQuery=Number(ageTag[1]);
    }else{
      textTokens.push(t);
    }
  }
  return {tokens,textTokens,ageQuery};
}

function tokenScore(token,words,full){
  if(full.includes(token))return words.some(w=>w===token)?0:words.some(w=>w.startsWith(token))?0.4:1.2;
  if(token.length<3)return 99;
  const maxEdits=Math.max(1,Math.floor(token.length/3));
  let best=99;
  for(const w of words){
    if(!w)continue;
    const d1=distance(token,w);
    const d2=w.length>=token.length?distance(token,w.slice(0,token.length)):d1;
    const d=Math.min(d1,d2);
    if(d<=maxEdits)best=Math.min(best,2+d*0.5);
  }
  return best;
}

export function searchPatients(patients,query){
  const active=(patients||[]).filter(p=>p.active!==0);
  const {tokens,textTokens,ageQuery}=parsePatientQuery(query);
  if(!tokens.length)return active.slice(0,8).map(p=>({patient:p,age:patientAge(p),ageDiff:null,score:0}));
  return active.map(p=>{
    const age=patientAge(p);
    const idStr=`p-${p.number}`;
    const full=`${p.name||''} ${idStr} ${p.phone||''} ${p.address||''} ${p.dob||''}`.toLowerCase();
    const words=full.split(/[\s,.\-_/]+/).filter(Boolean);
    let score=0;
    let textMatched=0;
    for(const tok of textTokens){
      const s=tokenScore(tok,words,full);
      if(s<99){score+=s;textMatched++}
      else{score+=12}
    }
    if(textTokens.length&&textMatched===0&&ageQuery===null)return null;
    if(textTokens.length&&textMatched===0&&ageQuery!==null)return null;
    let ageDiff=null;
    if(ageQuery!==null){
      if(age!==null){
        ageDiff=Math.abs(age-ageQuery);
        // Strongly reward exact/nearby ages while still keeping fuzzy name matches visible.
        score+=Math.min(ageDiff,40)*0.18;
      }else{
        score+=4;
      }
    }
    return {patient:p,age,ageDiff,score};
  }).filter(Boolean).sort((a,b)=>a.score-b.score||(a.ageDiff??99)-(b.ageDiff??99)||String(a.patient.name).localeCompare(String(b.patient.name))).slice(0,10);
}
