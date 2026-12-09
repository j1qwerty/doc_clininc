export function search(rows,q){
 const query=String(q).toLowerCase().trim().slice(0,100);
 if(!query)return rows.slice(0,30);
 const distance=(a,b)=>{let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next}return prev[b.length]};
 return rows.map(r=>{const n=r.name.toLowerCase();let score=n===query?0:n.startsWith(query)?1:n.includes(query)?2:99;if(query.length>=3)for(const word of n.split(/\s+/)){const d=Math.min(distance(query,word),distance(query,word.slice(0,query.length)));if(d<=Math.max(1,Math.floor(query.length/4)))score=Math.min(score,3+d)}return {r,score}}).filter(x=>x.score<99).sort((a,b)=>a.score-b.score||a.r.name.localeCompare(b.r.name)).slice(0,30).map(x=>x.r);
}
