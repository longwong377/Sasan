import { World, HZ } from '../src/sim/world';
import { makeMind } from '../src/sim/bout';
const n = +process.argv[2];
const W = ['sasanian-sword','spathion','mace','axe','spear'];
async function main() { const w = await World.create(Array.from({length:n},(_,i)=>({name:''+i,weapon:W[i%5],armour:['trousers','boots','tunic','mail','helm_persian'],team:i%2,x:(Math.floor(i/2)-n/4)*1.5,z:i%2?-1.6:1.6,yaw:i%2?Math.PI:0})),4);
const m = w.fighters.map((_,i)=>makeMind('soldier',i+3)); let t=[0,0]; const T0=performance.now(); let k=0;
for(;k<HZ*4;k++){ const a=performance.now(); w.fighters.forEach((f,i)=>{ if(f.foe) f.intent=m[i].think(f,f.foe,w.weapons,w.fighters);}); const b=performance.now(); w.step(); w.drain(); t[0]+=b-a; t[1]+=performance.now()-b; }
console.log(n,'fighters: per 60Hz frame ms', ((performance.now()-T0)/k*4).toFixed(2),'mind',(t[0]/k*4).toFixed(2),'alive',w.fighters.filter(f=>f.able).length);
}
void main();
