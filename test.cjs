const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const ctx={};vm.runInNewContext(fs.readFileSync(__dirname+'/index.html','utf8').split('<script id="model">')[1].split('</script>')[0],ctx);
const {bill,first,next,parseRows,subscribers}=ctx;
const ai=['AI',0,0,.01,0,1500,0],plan=['Traffic',5,100,.1,1,1,10];let count=0;function eq(a,b){assert.ok(a===b||Math.abs(a-b)<1e-7,`${a} != ${b}`);count++}
let c={rows:[ai],price:4.99,fee:0,free:1,paid:1};eq(bill(c,1,1).cost,15);eq(bill(c,1,1).profit,-10.01);eq(first(c,1),0);eq(first({...c,rows:[ai,['Host',1,0,0,0,0,0]]},100),null);
eq(subscribers(24999,'0.29'),72);
eq(subscribers(25000,'0.29'),73);
const tier={...c,rows:[['Subscribers',0,72,0,0,1,20]]};
eq(next(tier,0,0.29).users,25000);
eq(bill(tier,25000,subscribers(25000,0.29)).cost,20);
c.rows=[plan];eq(bill(c,0,0).cost,5);eq(first(c,0),null);eq(bill(c,100,0).cost,5);eq(bill(c,101,0).cost,15.1);eq(next(c,0,5).users,101);eq(first(c,100),2);eq(bill({...c,fee:15},100,10).net,42.41);eq(first({...c,rows:[['A',3,1,0,0,1,20]]},3),1);eq(bill({...c,free:2},100,0).cost,25);eq(bill({...c,rows:[['A',null,0,0,0,0,0]]},30,1).profit,null);assert.throws(()=>parseRows('[["bad",-1,0,0,0,0,0]]'));assert.throws(()=>parseRows('[]'));assert.throws(()=>parseRows('[["bad",false,0,0,0,0,0]]'));console.log(count,'financial checks + 3 import rejection tests passed');for(let n of [0,100,1000,10000,100000]){let d=ctx.demo(),b=bill(d,n,Math.round(n*.05));console.log(n,b.cost,b.net,b.profit,first(d,n))}