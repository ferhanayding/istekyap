// Local only. Run from project root: node scripts/game-load.mjs [race quiz ...] (Node 24, no argument: all games).
// Real API handlers and game rules, memory tables with artificial 20 ms per query.
// No credentials, external hosts, CDN, Realtime, production DB or browser rendering.
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { NextResponse } from 'next/server.js';

const tables = {game_sessions:[], game_players:[], game_rounds:[], game_entries:[], game_words:[], app_state:[{id:1,prize_on:true}]};
let queries = 0;
function from(name) {
    const table = tables[name], filters = [], order = [];
    assert(table);
    let single=false, start=0, end=1000, patch, insert, lastRound;
    return {
        // game_rounds(*): last round of the session comes with it
        select(cols){lastRound=/game_rounds\(\*\)/.test(cols??'');return this},
        limit(n,opt){if(!opt?.referencedTable)end=n;return this},
        range(a,b){start=a;end=b+1;return this},
        eq(k,v){filters.push(r=>r[k]===v);return this},
        neq(k,v){filters.push(r=>r[k]!==v);return this},
        lt(k,v){filters.push(r=>r[k]<v);return this},
        gt(k,v){filters.push(r=>r[k]>v);return this},
        is(k,v){return this.eq(k,v)},
        in(k,v){filters.push(r=>v.includes(r[k]));return this},
        order(k,opt){if(!opt?.referencedTable)order.push([k,opt?.ascending===false?-1:1]);return this},
        single(){single=true;return this},
        maybeSingle(){return this.single()},
        update(o){patch=o;return this},
        insert(o){insert=[o].flat();return this},
        then(resolve,reject){
            queries++;
            return wait(20).then(()=>{
                let rows=table.filter(r=>filters.every(f=>f(r)));
                if(insert){
                    rows=insert.map(o=>({id:crypto.randomUUID(),created_at:new Date().toISOString(),
                        joined_at:new Date().toISOString(),status:'running',score:0,step:0,finished_at:null,...o}));
                    if(name==='game_entries' && rows.some(o=>table.some(r=>r.round_id===o.round_id&&r.device_id===o.device_id&&r.step===o.step)))
                        return {error:{code:'23505'}};
                    if(name==='game_players' && table.filter(p=>p.session_id===rows[0].session_id).length>=MAX)
                        return {error:{code:'P0040'}};
                    table.push(...rows);
                }
                if(patch) rows.forEach(r=>Object.assign(r,patch));
                for(const [k,d] of order.reverse())rows.sort((a,b)=>a[k]===b[k]?0:a[k]>b[k]?d:-d);
                if(lastRound)rows=rows.map(r=>({...r,game_rounds:tables.game_rounds.filter(o=>o.session_id===r.id)
                    .sort((a,b)=>a.created_at<b.created_at?1:-1).slice(0,1)}));
                return {count:rows.length,data:structuredClone(single?rows[0]??null:rows.slice(start,end))};
            }).then(resolve,reject);
        }
    };
}
// supabase/yaris-toplu.sql. NO_TAP_SQL=1: file not run yet, one update per phone.
async function rpc(name,args){
    if(name!=='game_tap_many')return {data:new Date().toISOString()};
    queries++;
    await wait(20);
    if(process.env.NO_TAP_SQL)return {error:{code:'PGRST202'}};
    for(const {device_id,score} of args.p_rows){
        const row=tables.game_entries.find(r=>r.round_id===args.p_round&&r.device_id===device_id);
        if(row&&row.score<score)row.score=score;
    }
    return {data:null};
}
const ctx=new AsyncLocalStorage();
const modules=new Map(Object.entries({
    'server-only':{},'next/server':{NextResponse,after:f=>void f()},
    // No dictionary requests from the test
    '@/lib/tdk':{lookupTdk:async()=>null},
    '@/lib/device':{readDeviceId:()=>ctx.getStore(),getOrCreateDeviceId:()=>ctx.getStore()},
    '@/lib/supabase-admin':{supabaseAdmin:{from,rpc}},
    '@/lib/live-server':{notifyLive(){}}
}));
function load(id){
    if(id.startsWith('./'))id='@/lib/'+id.slice(2);
    if(modules.has(id))return modules.get(id);
    assert(/^@\/(lib\/(game[\w-]*|answer-slots|snake|cake|song-guess|song-title|prizes|brand|shared-read|fold|rate-limit|visitor-types|blocklist)|app\/api\/game(\/\w+)?\/route)$/.test(id),id);
    const src=readFileSync(id.slice(2)+'.ts','utf8');
    const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    const out={};
    new Function('require','exports',code)(load,out);
    modules.set(id,out);
    return out;
}
const {GAME_MAX_PLAYERS:MAX}=load('@/lib/game-types'),EXTRA=10;
const game=load('@/lib/game');
const routes=new Map(['','join','tap','answer','guess','stop','words','snake','cake','song'].map(k=>[k,load('@/app/api/game/'+(k?k+'/':'')+'route')]));
const server=createServer((req,res)=>ctx.run(req.headers.cookie,async()=>{
    try {
        let text='';
        for await(const chunk of req)text+=chunk;
        const response=await routes.get(req.url.slice(1))[req.method]({
            headers:new Headers(req.headers),nextUrl:new URL(req.url,'http://localhost'),json:async()=>JSON.parse(text)
        });
        res.writeHead(response.status,{'Cache-Control':response.headers.get('Cache-Control')??''}).end(await response.text());
    }catch(e){res.writeHead(500).end(String(e))}
}));
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+'/';
let ids=Array.from({length:MAX+EXTRA},()=>crypto.randomUUID());
const times={},errors=[];
async function burst(path='',body){
    return Promise.all(ids.map(async(cookie,i)=>{
        const t=performance.now();
        try{
            const r=await fetch(base+path,{headers:{cookie},method:body?'POST':'GET',
                body:body?JSON.stringify(body(i)):undefined,signal:AbortSignal.timeout(5000)});
            const v=await r.json();
            if(path==='join' && r.status===409 && v.error==='Oyun doldu.') return {full:true};
            if(!r.ok||v.ok===false)throw Error(r.status+' '+JSON.stringify(v));
            return v;
        }catch(e){errors.push([path,i,String(e.cause??e)]);return null}
        finally{(times[path||'state']??=[]).push(performance.now()-t)}
    }));
}
const songs=['Öpücük','Deli','Aldattın Mı','Yorma'].map((name,i)=>({id:'s'+i,name,artists:'Athena',cover:null,rivals:['Delilik','Aldattım']}));
const until=t=>wait(Math.max(0,t-Date.now()));
try{
    await game.openSession();
    const admissions=await burst('join',i=>({name:'Test '+(i+1)}));
    const excluded=ids.filter((_,i)=>admissions[i]?.full);
    ids=ids.filter((_,i)=>admissions[i]?.player);
    assert.equal(ids.length,MAX);
    assert.equal(excluded.length,EXTRA);
    assert.equal(tables.game_players.length,MAX);
    const back=await burst('join',i=>({name:'Again '+i}));
    assert(back.every((v,i)=>v?.player?.id===tables.game_players.find(p=>p.device_id===ids[i]).player_id));
    console.log(MAX,'admitted,',EXTRA,'full,',MAX,'rejoined OK');
    const picked=process.argv.slice(2);
    for(const variant of picked.length?picked:['race','quiz','majority','insta','closest','ten','wheel','words','math','snake','cake','song']){
        const kind=['majority','insta','math'].includes(variant)?'quiz':variant;
        await game.startRound(kind,{count:1,insta:variant==='insta'?'karisik':undefined,majority:variant==='majority',math:variant==='math',song:variant==='song'?songs[0]:undefined});
        const row=tables.game_rounds.at(-1),round=row.id,start=Date.parse(row.starts_at);
        for(const cookie of excluded){
            const reply=await fetch(base,{headers:{cookie}});
            assert.match(reply.headers.get('Cache-Control'),/private.*no-store/);
            const lobby=await reply.json();
            assert.equal(lobby.round,null);
            assert.equal(lobby.session.count,MAX);
            assert.equal(lobby.session.players.length,0);
            assert.equal(lobby.session.selfId,undefined);
        }
        const originalEnd = row.ends_at;
        const entries=()=>tables.game_entries.filter(e=>e.round_id===round);
        const fast=kind==='race';
        const poll=(async()=>{
            for(let t=Date.now();t<Date.parse(row.ends_at)&&row.status==='running';t+=fast?1000:3000){
                await until(t);
                const states=await burst();
                for(const state of states)if(state&&state.round?.[kind]?.steps?.[0]?.answer!==undefined&&Date.now()<Date.parse(row.ends_at))
                    errors.push(['premature reveal',kind]);
            }
        })();
        let expected;
        if(fast){
            for(let n=1;n<=Math.floor((Date.parse(row.ends_at)-start)/800);n++){
                await until(start+n*800);
                expected=ids.map((_,i)=>Math.min(50,n*(i===0?4:2+i%2)));
                await burst('tap',i=>({round,taps:expected[i]}));
            }
        }else if(kind==='song'){
            // Wrong guesses cost no query. Phone 0 knows all three songs, the rest only the first.
            for(const s of [0,1,2]){
                if(s)await game.nextSong(songs[s]);
                await assert.rejects(game.nextSong(songs[3]),/bitir/);
                await until(Date.parse(row.data.songs[s].startsAt)+300);
                const open=await game.getGameState({since:Date.now(),deviceId:ids[0]});
                assert.equal(open.round.song.steps[s].name,undefined);
                assert(!JSON.stringify(open).includes(songs[s].name));
                await assert.rejects(game.answerSong(excluded[0],round,s,songs[s].name),/katıl/);
                await burst();
                const before=queries;
                const wrong=await burst('song',()=>({round,step:s,text:'aldattım'}));
                assert(wrong.every(v=>v?.correct===false));
                console.log('song',s+1,'queries for',MAX,'wrong guesses',queries-before);
                const right=await burst('song',i=>({round,step:s,text:i&&s?'yanlis':['opucuk','DELİ','aldattin mi'][s]}));
                assert.equal(right.filter(v=>v?.correct).length,s?1:MAX);
                await game.endSong(s);
                await game.endSong(s).catch(e=>assert.match(e.message,/bitti/));
                assert.equal(row.data.songs[s].name,songs[s].name);
            }
            assert.equal(row.status,'finished');
            await assert.rejects(game.pickSong(ids[1],round,0),/kazanan/);
            await game.pickSong(ids[0],round,2);
            assert.equal((await game.getGameState({since:Date.now(),deviceId:ids[1]})).round.song.pick,2);
        }else if(kind!=='wheel'){
            await until(start+(kind==='ten'?10000:1500));
            const step=row.data.steps?.[0];
            if(kind==='snake'||kind==='cake'){
                await until(start+30000);
                await burst(kind,i=>kind==='snake'?{round,moves:i?[0]:[]}:{round,drops:i?[450+i]:[]});
            }
            if(kind==='quiz'){
                assert.equal(!!row.data.majority,variant==='majority');
                assert.equal(!!row.data.math,variant==='math');
                if(variant==='insta')await assert.rejects(game.answerQuiz(ids[0],round,0,2),/Geçersiz/);
                await assert.rejects(game.answerQuiz(excluded[0],round,0,0),/katıl/);
                await burst('answer',i=>({round,choice:variant==='majority'?(i<40?0:1):(step.answer+(i<10?0:1))%step.options.length}));
                const check=await game.getGameState({since:Date.now(),deviceId:ids[0]});
                assert.equal(check.round.quiz.steps[0].answer,undefined);
                assert.equal(check.round.quiz.steps[0].winners,undefined);
                assert.equal(check.round.status,'running');
            }
            if(kind==='closest')await burst('guess',i=>({round,guess:step.value+i}));
            if(kind==='words'){
                await burst('words',i=>({round,words:{isim:row.data.letter+'a'+i,sehir:row.data.letter+'b'}}));
                await until(Date.parse(row.ends_at)+4200);
                await game.announceWords();
            }
            if(kind==='ten')await burst('stop',i=>({round,ms:10000-i}));
        }
        if (!fast) assert.equal(row.ends_at, originalEnd, "Answers must not shorten the round");
        await poll;
        if(kind!=='song')await until(Date.parse(row.ends_at)+2900);
        const finals=await burst();
        const winner=finals[0]?.round?.winner?.id;
        assert((winner||kind==='words'||kind==='snake')&&finals.every(s=>s?.round?.status==='finished'&&s.round.winner?.id===winner));
        assert.equal(entries().length,kind==='wheel'?0:kind==='song'?MAX+2:ids.length);
        if(kind==='snake'||kind==='cake'){
            const board=finals[0].round[kind].board;
            assert.equal(board.length,MAX-1);
            assert.equal(winner,(board[0].points??board[0].floors)>0?board[0].id:undefined);
        }
        if(fast)for(const e of entries())assert.equal(e.score,expected[ids.indexOf(e.device_id)]);
        if(['ten','closest','race','song'].includes(kind))assert.equal(winner,tables.game_players.find(p=>p.device_id===ids[0]).player_id);
        if(kind==='quiz')assert(ids.slice(0,variant==='majority'?40:10).includes(entries().find(e=>e.player_id===winner).device_id));
        console.log(variant,'OK',entries().length,'entries, unanimous winner',new Date().toISOString());
    }
    await game.closeSession();
    assert.equal((await game.getGameState({deviceId:ids[0]})).session,null);
    await game.openSession();
    const fresh=await game.getGameState({deviceId:ids[0]});
    assert.equal(fresh.session.count,0);
    assert.equal(fresh.session.selfId,undefined);
    assert((await game.joinGame(excluded[0],'New Player')).id);
    assert.equal(errors.length,0);
}finally{
    server.close();
    server.closeAllConnections();
    for(const [k,a] of Object.entries(times)){
        a.sort((x,y)=>x-y);
        console.log(k,a.length,'p95 ms',Math.round(a[Math.ceil(a.length*.95)-1]),'max',Math.round(a.at(-1)));
    }
    console.log('queries',queries,'errors',errors.length,errors.slice(0,3));
}

