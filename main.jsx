import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-600.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import Ground from './Ground'
import './style.css'

const PRESETS=[
  ['Early warning','Tell me early if a batter could run out of chase before reaching a hundred.'],
  ['One shot away','I like hundreds, but wait until he’s one shot away.'],
  ['Close finishes only','Only close finishes tonight.']
]
const clubs={'Kolkata Knight Riders':'KKR','Rajasthan Royals':'RR','Royal Challengers Bangalore':'RCB','Lucknow Super Giants':'LSG'}
const names={'KKR':'Kolkata','RR':'Rajasthan','RCB':'Bangalore','LSG':'Lucknow'}
const dateLabel=d=>new Date(d+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
async function api(path,body){
  const r=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!r.ok){const x=await r.json().catch(()=>({}));throw Error(typeof x.detail==='string'?x.detail:'Something went wrong. Please try again.')}
  return r.json()
}
function Icon({type}){
  const paths={flag:'M5 21V4m0 0c5-4 8 4 15 0v9c-7 4-10-4-15 0',
    wicket:'M5 20V7m6 13V7m6 13V7M4 4h6m2 0h6',user:'M15 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0zM4 20c0-7 15-7 15 0',
    bell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5l-2 3zm6 3h4',pin:'M18 9c0 5-6 11-6 11S6 14 6 9a6 6 0 0 1 12 0zM13 9a1 1 0 1 1-2 0 1 1 0 1 1 2 0z',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zM12 6v6l4 2',wave:'M2 13h4l2-6 4 12 3-15 2 9h5'}
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[type]}/></svg>
}
function FixtureCard({fixture:f,live,change,fixtures,busy}){
  const [a,b]=f.teams.map(t=>clubs[t])
  return <aside className="fixtureBox">
    <div className="poster">
      <div className="posterTop"><span className="smallcaps"><i className="square"/> Match card</span><span className="ticketDate">{dateLabel(f.date)}</span></div>
      <div className="matchType">Indian Premier League</div>
      <div className="versus"><div><strong>{a}</strong><span>{names[a]}</span></div><em>v</em><div><strong>{b}</strong><span>{names[b]}</span></div></div>
      <Ground/>
      <div className="venue"><Icon type="pin"/>{f.venue}</div>
    </div>
    <label className="fixtureSelect"><span>Fixture</span><select aria-label="Choose fixture" value={f.id} disabled={busy} onChange={e=>change(e.target.value)}>{fixtures.map(f=><option key={f.id} value={f.id}>{f.teams.map(t=>clubs[t]).join(' v ')} · {dateLabel(f.date)}</option>)}</select></label>
    {!live&&<div className="note"><Icon type="clock"/><p><b>Historical match simulation</b><span>Set your watchlist before the match. Then jump into a real chase, ball by ball.</span></p></div>}
  </aside>
}
function Survey({p,setP,next,busy}){
  return <section className="sheet"><div className="eyebrow"><i/> Fan preferences</div>
    <h1>What makes you<br className="wide"/> put a match on?</h1>
    <p className="lead">Pick the moments worth interrupting you for. We’ll keep an eye on the chase.</p>
    <div className="options">{[['milestone','flag','Player milestones','A batter closing in on a hundred.'],['close','wicket','Close finishes','A chase that could go either way.']].map(([k,i,t,d])=><label className={'option '+(p[k]?'selected':'')} key={k}>
      <span className="iconPad"><Icon type={i}/></span><span><b>{t}</b><small>{d}</small></span><input type="checkbox" checked={p[k]} onChange={e=>setP({...p,[k]:e.target.checked})}/></label>)}</div>
    <label className="field">Favourite player <small>Optional</small><input value={p.favorite} maxLength={50} placeholder="e.g. Yashasvi Jaiswal" onChange={e=>setP({...p,favorite:e.target.value})}/></label>
    <button className="primary full" disabled={busy} onClick={next}>Build my watchlist</button>
    <p className="hint center">Continue as a guest. No sign-up needed.</p>
  </section>
}
function Watch({fixture,items,setItems,words,setWords,hidden,setHidden,start,busy,source,usual,setUsual,back}){
  return <section className="sheet"><div className="eyebrow"><i/> Pre-match watchlist</div><h1>Tonight’s call.</h1>
    <p className="lead">{fixture.toss.winner} won the toss and chose to {fixture.toss.decision}. Pick what to watch for in this fixture.</p>
    <div className="listTop"><b>Suggested watches</b><span className="source">{source}</span></div>
    {items.map((item,i)=><div className="watchRow" key={item.id}><input aria-label={'Accept watch '+(i+1)} type="checkbox" checked={item.on} onChange={e=>{setUsual(false);setItems(items.map((it,j)=>j===i?{...it,on:e.target.checked}:it))}}/>
      <textarea rows="2" aria-label={'Edit watch '+(i+1)} maxLength={150} value={item.text} onChange={e=>{setUsual(false);setItems(items.map((it,j)=>j===i?{...it,text:e.target.value}:it))}}/>
      <button className="remove" aria-label={'Remove watch '+(i+1)} onClick={()=>{setUsual(false);setItems(items.filter((_,j)=>j!==i))}}>×</button></div>)}
    <label className="field">Your instruction <small>Overrides the watchlist for this match</small><textarea rows="2" value={words} maxLength={420} onChange={e=>{setUsual(false);setWords(e.target.value)}} placeholder="I’m studying tonight. Tell me early if…"/></label>
    <div className="chips">{PRESETS.map(([label,text])=><button key={label} className={words===text?'active':''} onClick={()=>{setUsual(false);setWords(text)}}>{label}</button>)}</div>
    <button className="link" onClick={()=>{setWords('');setUsual(true);setItems(items.map(it=>({...it,on:false})))}}>{usual?'Using my usual preferences':'Use my usual preferences'}</button>
    <label className="checkline"><input type="checkbox" checked={hidden} onChange={e=>setHidden(e.target.checked)}/> Hide scores, including notifications</label>
    <button className="primary full" disabled={busy} onClick={start}>Start chase replay</button><p className="hint center">Jumps ahead to {hidden?'the selected passage':fixture.start_over+' overs'}.</p><button className="link" onClick={back}>Edit fan preferences</button>
  </section>
}
function ProfilePanel({me,p,setP,save,auth,logout,close,busy}){
  const [mode,setMode]=useState('login')
  const ref=useRef(null)
  useEffect(()=>{ref.current.showModal()},[])
  return <dialog ref={ref} onCancel={close}><div className="dialogHead"><span className="eyebrow">Fan profile</span><button onClick={close} aria-label="Close profile">×</button></div><h2>Your preferences</h2>
    {['milestone','close'].map((k,i)=><label className="checkline" key={k}><input type="checkbox" checked={p[k]} onChange={e=>setP({...p,[k]:e.target.checked})}/>{i?'Close finishes':'Player milestones'}</label>)}
    <label className="field">Favourite player<input maxLength={50} value={p.favorite} onChange={e=>setP({...p,favorite:e.target.value})}/></label><button onClick={save} disabled={busy}>Save usual preferences</button>
    <h3>What I’ve learned</h3>{me.learning.length? <ul className="learn">{me.learning.map((l,i)=><li key={i}><b>{l.type==='close'?'Close finish':'Player milestone'} · {me.fixtures.find(f=>f.id===l.match_id)?.teams.map(t=>clubs[t]).join(' v ')}</b>{l.explanation}</li>)}</ul>:<p>No signals yet. Your actions on an alert will appear here.</p>}
    <hr/>{me.email?<><p>Signed in as {me.email}</p><button onClick={logout}>Sign out</button></>:<><h3>Keep your profile</h3><p>Optional account for your preferences and feedback.</p><form onSubmit={e=>{e.preventDefault();const data=new FormData(e.target);auth(mode,Object.fromEntries(data))}}>
    <label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={200}/></label>
    <label className="field">Password <small>10+ characters</small><input type="password" name="password" minLength={10} required maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'}/></label>
    <button disabled={busy}>{mode==='login'?'Sign in':'Create account'}</button> <button type="button" className="link" onClick={()=>setMode(mode==='login'?'register':'login')}>{mode==='login'?'Create an account':'Use existing account'}</button></form></>}</dialog>
}
function Moment({alert:a,run,perform,onLearning}){
  const [q,setQ]=useState(''),[reply,setReply]=useState(null),[feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false)
  async function ask(question){if(!question.trim()||busy)return;setBusy(true);try{await perform(async()=>{const r=await api('question',{run,alert:a.id,question});setReply(r);setQ('');await onLearning()})}finally{setBusy(false)}}
  return <section className="moment"><div className="eyebrow"><i/> Frozen at {a.at}</div><h2>Explore this moment</h2><div className="chips">{a.questions.map(q=><button disabled={busy} key={q} onClick={()=>ask(q)}>{q}</button>)}</div>
    <form className="ask" onSubmit={e=>{e.preventDefault();ask(q)}}><input aria-label="Ask about this moment" maxLength={300} placeholder="Ask about this moment…" value={q} onChange={e=>setQ(e.target.value)}/><button disabled={busy||!q.trim()}>Ask</button></form>
    {busy&&<p role="status">Checking the frozen facts…</p>}{reply&&<div className="answer"><p>{reply.text}</p><small>{reply.citation} · {reply.source}</small>{reply.choices?.map(c=><button key={c} onClick={()=>ask(c)}>{c}</button>)}</div>}
    <div className="feedback">{[['tune','I’m tuning in'],['busy','Can’t watch now'],['fewer','Fewer like this']].map(([action,label])=><button key={action} onClick={()=>perform(async()=>{const r=await api('action',{run,alert:a.id,action});setFeedback(r.explanation);await onLearning()})}>{label}</button>)}</div>{feedback&&<p role="status" className="hint">{feedback}</p>}
  </section>
}
function App(){
  const [me,setMe]=useState(null),[p,setP]=useState(null),[match,setMatch]=useState('1359530'),[stage,setStage]=useState('survey')
  const [items,setItems]=useState([]),[source,setSource]=useState(''),[words,setWords]=useState(''),[usual,setUsual]=useState(false),[hidden,setHidden]=useState(false)
  const [r,setR]=useState(null),[play,setPlay]=useState(false),[opened,setOpened]=useState(null),[profile,setProfile]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[notice,setNotice]=useState('')
  const epoch=useRef(0),stepping=useRef(false),target=useRef(null),shown=useRef(new Set()),current=useRef(null)
  current.current=r
  async function refresh(reset=false){const data=await api('session');setMe(data);if(reset)setP(data.profile);return data}
  async function perform(fn){try{setErr('');await fn()}catch(e){setErr(e.message);setPlay(false)}}
  async function task(fn){setBusy(true);try{await perform(fn)}finally{setBusy(false)}}
  useEffect(()=>{perform(()=>refresh(true))},[])
  function clear(){epoch.current++;setR(null);setOpened(null);setPlay(false);setNotice('');shown.current.clear()}
  async function watch(id=match,save=false,keep=false){
    clear();await task(async()=>{if(save)await api('profile',p)
      const data=await api('watchlist',{match:id})
      setItems(data.items.map(it=>({...it,on:it.id==='close'?p.close:p.milestone})));setSource(data.source);setMatch(id)
      if(!keep){setWords('');setHidden(false);setUsual(false)}setStage('watch')})
  }
  async function start(){
    clear();await task(async()=>{
      const instruction=words.trim()||(usual?'':items.filter(i=>i.on).map(i=>i.text).join(' ').trim()||'Skip milestones and skip close finishes.')
      const next=await api('start',{match,words:instruction,hidden})
      setR(next);setStage('live');setPlay(true)
    })
  }
  function openAlert(a){setOpened(a);setTimeout(()=>target.current?.scrollIntoView({behavior:'smooth',block:'nearest'}),80)}
  async function step(){
    if(!r||r.done||stepping.current)return
    stepping.current=true;const gen=epoch.current
    try{await perform(async()=>{
      const n=await api('step',{run:r.run,cursor:r.cursor});if(epoch.current!==gen)return
      setR(n);if(n.done)setPlay(false)
      for(const a of n.alerts){if(shown.current.has(a.id))continue;shown.current.add(a.id)
        if(window.Notification?.permission==='granted'){try{const toast=new Notification('Before the Ball',{body:a.text,tag:a.id});toast.onclick=()=>{window.focus();if(current.current?.run===n.run)openAlert(a.id);toast.close()}}catch{/* In-app alert remains available. */}}
      }
    })}finally{stepping.current=false}
  }
  useEffect(()=>{if(play&&r&&!r.done){const t=setTimeout(step,1450);return()=>clearTimeout(t)}},[play,r])
  async function notifications(){if(!window.Notification){setNotice('Browser notifications are unavailable here. In-app alerts are on.');return}
    try{const perm=await Notification.requestPermission();setNotice(perm==='granted'?'Browser notifications enabled while this tab is open.':'In-app alerts are on. Browser notifications are off.')}catch{setNotice('In-app alerts are on. Browser notifications are unavailable.')}}
  const f=me?.fixtures.find(f=>f.id===match),a=r?.alerts.find(a=>a.id===opened)
  return <><header><div className="headInner"><div className="brand"><span className="ball"/><span>Before the Ball<span className="brandDot">.</span></span></div><button className="profileBtn" disabled={!me} onClick={()=>{setPlay(false);setProfile(true)}}><Icon type="user"/> My profile</button></div></header>
    <main>{err&&<div className="error" role="alert">{err} <button onClick={()=>me?setErr(''):perform(()=>refresh(true))}>{me?'Dismiss':'Retry'}</button></div>}
    {!me||!p?<p>Opening match room…</p>:<>
      <div className="roomBar"><span className="room"><i/> Match room</span><span className="sim">Historical match simulation</span></div>
      <div className="layout">
      <FixtureCard fixture={f} live={stage==='live'} fixtures={me.fixtures} busy={busy} change={id=>stage==='survey'?setMatch(id):watch(id, false)}/>
      {stage==='survey'?<Survey p={p} setP={setP} next={()=>watch(match,true)} busy={busy}/>:stage==='watch'?<Watch fixture={f} {...{items,setItems,words,setWords,hidden,setHidden,start,busy,source,usual,setUsual}} back={()=>setStage('survey')}/>:r&&<section className="sheet live">
        <div className="eyebrow"><i/> {r.done?'Replay complete':'Chase replay'}</div><h1>{clubs[r.batting_team]} at the crease.</h1>
        {r.hidden?<p className="lead">Score hidden for this replay.</p>:<><div className="score">{r.state.score}<em>/</em>{r.state.wickets}<small>{r.state.over} ov</small></div><p className="chase">Need <b>{r.state.runs_needed}</b> from <b>{r.state.balls_left}</b> balls</p><div className="bats">{r.state.active.map(b=><span key={b}>{b} <b>{r.state.batters[b]}</b></span>)}</div></>}
        <div className="controls"><button className="primary" disabled={r.done} onClick={()=>setPlay(!play)}>{play?'Pause replay':'Play replay'}</button><button disabled={r.done} onClick={()=>{setPlay(false);step()}}>Next ball</button><button disabled={busy} onClick={start}>Restart</button></div>
        <div className="alertStack" aria-live="polite">{r.alerts.length?r.alerts.map(alert=><article className="alertCard" key={alert.id}><div className="alertTop"><span><Icon type="bell"/> Tune-in alert</span><small>{alert.at}</small></div><h3>{alert.text}</h3><button onClick={()=>openAlert(alert.id)}>Explore this moment</button></article>):<div className="monitor"><Icon type="wave"/><div><b>{r.done?'Replay finished quietly':'Monitoring quietly'}</b><p>{r.done?'No alert matched this watchlist.':'We’ll interrupt when your moment opens.'}</p></div></div>}</div>
        {a&&<div ref={target}><Moment key={a.id} alert={a} run={r.run} perform={perform} onLearning={()=>refresh()}/></div>}
        <details><summary>{r.alerts.length?'Decision details':'Why quiet?'}</summary><p>{r.quiet} <b>{r.source}</b>.</p></details>
        <div className="secondary"><button className="link" onClick={()=>watch(match,false,true)}>Change fan instruction</button><button className="link" onClick={notifications}>Enable browser alerts</button></div>{notice&&<p className="hint" role="status">{notice}</p>}
      </section>}</div></>}
    </main><footer><span>Before the Ball</span><span>Match data by <a href="https://cricsheet.org/">Cricsheet</a> · <a href="/api/data-license">ODC-By 1.0</a></span></footer>
    {profile&&<ProfilePanel me={me} p={p} setP={setP} busy={busy} close={()=>setProfile(false)} save={()=>task(async()=>{await api('profile',p);await refresh(true);setProfile(false)})} auth={(mode,b)=>task(async()=>{await api('account/'+mode,b);await refresh(true);clear();setStage('survey');setProfile(false)})} logout={()=>task(async()=>{await api('logout',{});await refresh(true);clear();setStage('survey');setProfile(false)})}/>}
    {profile&&err&&<span role="alert" className="modalError" popover="manual" ref={el=>el?.showPopover?.()}>{err}</span>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>)

