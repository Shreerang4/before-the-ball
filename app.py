import json
import secrets
import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import intelligence as ai
import storage as store
from data_engine import fixtures, snapshot, candidates
from questions import answer

HASHER = PasswordHasher()
LIMITS = defaultdict(deque)
LIMIT_LOCK = threading.Lock()


@asynccontextmanager
async def lifespan(app):
    store.initialize()
    yield


app = FastAPI(title="Before the Ball", lifespan=lifespan, docs_url=None, redoc_url=None)


@app.middleware("http")
async def origin_guard(req: Request, call_next):
    origin = req.headers.get("origin")
    if req.method == "POST" and origin and urlsplit(origin).netloc != req.headers.get("host"):
        return Response(status_code=403)
    response = await call_next(req)
    if req.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


class Profile(BaseModel):
    milestone: bool = True
    close: bool = True
    favorite: str = Field("", max_length=50)


class Login(BaseModel):
    email: str = Field(min_length=3,max_length=200,pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password: str = Field(min_length=10,max_length=128)


class Fixture(BaseModel):
    match: Literal["1359530","1359489"]


class Start(Fixture):
    words: str = Field("",max_length=420)
    hidden: bool = False


class Step(BaseModel):
    run: str = Field(max_length=64)
    cursor: int = Field(ge=0,le=200)


class Moment(BaseModel):
    run: str = Field(max_length=64)
    alert: str = Field(max_length=64)


class Action(Moment):
    action: Literal["tune","busy","fewer"]


class Question(Moment):
    question: str = Field(min_length=1,max_length=300)


def person(con, row):
    _, log = store.learning(con,row["id"])
    return {"profile":json.loads(row["profile"]), "email":row["email"], "learning":log}


def limit(key, count):
    with LIMIT_LOCK:
        now = time.monotonic()
        bucket = LIMITS[key]
        while bucket and bucket[0] < now-60:
            bucket.popleft()
        if len(bucket) >= count:
            raise HTTPException(429,"Please try again in a minute.")
        bucket.append(now)
        if len(LIMITS) > 1000:
            for k in list(LIMITS):
                if LIMITS[k][-1] < now-60:
                    del LIMITS[k]


@app.get("/api/session")
def session(request: Request, response: Response):
    with store.db() as con:
        try:
            row = store.fan(request,con)
        except HTTPException:
            uid = store.guest(con)
            store.issue(response,con,uid)
            row = con.execute("SELECT * FROM fans WHERE id=?",(uid,)).fetchone()
        return {**person(con,row),"fixtures":fixtures()}


@app.post("/api/profile")
def profile(body: Profile, request: Request):
    with store.db() as con:
        uid = store.fan(request,con)["id"]
        con.execute("UPDATE fans SET profile=? WHERE id=?",(body.model_dump_json(),uid))
        return {"saved":True}


@app.post("/api/account/{mode}")
def account(mode: Literal["login","register"], body: Login, request: Request,response:Response):
    limit(("account",request.client.host if request.client else ""),8)
    with store.db() as con:
        current = store.fan(request,con)
        email = body.email.lower().strip()
        row = con.execute("SELECT * FROM fans WHERE email=?",(email,)).fetchone()
        if mode == "login":
            try:
                if not row or not HASHER.verify(row["password"],body.password):
                    raise VerificationError()
            except VerificationError:
                raise HTTPException(401,"Email or password did not match.")
            uid = row["id"]
        else:
            if row or current["email"]:
                raise HTTPException(409,"An account cannot be created with these details.")
            uid = current["id"]
            con.execute("UPDATE fans SET email=?,password=? WHERE id=?",(email,HASHER.hash(body.password),uid))
        store.issue(response,con,uid,request.cookies.get("btb_session",""))
        return {"saved":True}


@app.post("/api/logout")
def logout(request:Request,response:Response):
    with store.db() as con:
        store.fan(request,con)
        store.issue(response,con,store.guest(con),request.cookies.get("btb_session",""))
    return {"saved":True}


@app.post("/api/watchlist")
def watchlist(body:Fixture,request:Request):
    fixture = next(f for f in fixtures() if f["id"]==body.match)
    with store.db() as con:
        fan = store.fan(request,con)
        limit(("watchlist",fan["id"]),20)
        learning, _ = store.learning(con,fan["id"])
    items,source = ai.suggestions(fixture,json.loads(fan["profile"]), learning)
    return {"items":items,"source":source}


def public(run,s):
    h = run["hidden"]
    state = {} if h else {k:s[k] for k in ("score","wickets","over","target","batters","active","last_ball","runs_needed","balls_left")}
    alerts = [{k:a[k] for k in ("id","text","care","source","type","player","questions","at")} for a in run["alerts"]]
    return {"run":run["id"],"cursor":s["cursor"],"done":s["done"],"batting_team":s["batting_team"],
            "hidden":h,"state":state,"alerts":alerts,"quiet":run["quiet"],"source":run["source"]}


@app.post("/api/start")
def start(body:Start,request:Request):
    s = snapshot(body.match)
    with store.db() as con:
        fan = store.fan(request,con)
        profile = json.loads(fan["profile"])
        learn,_ = store.learning(con,fan["id"])
        words = body.words.strip()
        run = {"id":secrets.token_urlsafe(16),"match":body.match, "cursor":s["cursor"],
               "ctx":{"words":words,"profile":profile,"signals":learn},
               "hidden":body.hidden or ai.intent(words,profile)["hidden"],"alerts":[],"stories":{},
               "quiet":"Watching the chase for the moments you chose.","source":"Local match facts"}
        con.execute("INSERT OR REPLACE INTO runs VALUES(?,?,?)",(fan["id"],run["id"],json.dumps(run)))
    return public(run,s)


def due(prior,s,c):
    if not prior:
        return True
    if prior["decision"] != "WAIT":
        return False
    if prior["recheck"] == "within_six":
        return c["type"]=="milestone" and 100-s["batters"][c["player"]] <= 6
    if prior["recheck"] == "next_over":
        return s["over"].split(".")[0] != prior["over"].split(".")[0]
    return abs(s["runs_needed"]-prior["needed"])>=4 or s["wickets"]!=prior["wickets"] or prior["left"]-s["balls_left"]>=3


def evaluate(run,s):
    for c in candidates(s):
        story = c["storyline"]
        prior = run["stories"].get(story)
        if not due(prior,s,c):
            continue
        result,source,evidence = ai.decision(s,c,run["ctx"],prior)
        run["stories"][story] = {**result,"over":s["over"],"needed":s["runs_needed"],"left":s["balls_left"],"wickets":s["wickets"]}
        run["source"] = source
        if result["decision"] != "PING":
            run["quiet"] = ("Waiting for the batter to get within one scoring shot." if result["recheck"]=="within_six"
                            else "Waiting for the chase to change." if result["decision"]=="WAIT"
                            else "This moment is outside tonight’s watchlist.")
            continue
        player = c["player"] or "The batting side"
        milestone = c["type"]=="milestone"
        if run["hidden"]:
            message = (f"{player} is chasing a milestone, and the winning runs could come first." if milestone
                       else f"{player} is at the crease in a tight finish. There’s still time to tune in.")
        else:
            message = c["reason"] if milestone else f"{player} is at the crease. {c['reason']}"
        care = ("Runs scored by a partner could end the chase first." if milestone else "There are still deliveries left to watch.")
        run["alerts"].append({"id":secrets.token_urlsafe(12),"type":c["type"],"text":message,"care":care,
            "player":player,"state":s,"source":source,"evidence":{i:evidence[i] for i in result["facts"]},
            "at":"Frozen alert" if run["hidden"] else s["over"]+" overs",
            "questions":["Why did you ping me now?", "Could his partner finish the chase first?" if milestone else "What changed in the last over?"]})
        run["quiet"]="You’ve already been alerted to this storyline."


@app.post("/api/step")
def step(body:Step,request:Request):
    with store.db() as con:
        uid = store.fan(request,con)["id"]
        run = store.get_run(con,uid,body.run)
    old = json.dumps(run)
    current = snapshot(run["match"],run["cursor"])
    if body.cursor!=run["cursor"] or current["done"]:
        return public(run,current)
    s = snapshot(run["match"],run["cursor"]+1)
    evaluate(run,s)
    run["cursor"] = s["cursor"]
    with store.db() as con:
        updated = con.execute("UPDATE runs SET value=? WHERE fan=? AND id=? AND value=?",
                              (json.dumps(run),uid,body.run,old))
        if not updated.rowcount:
            run = store.get_run(con,uid,body.run)
            s = snapshot(run["match"],run["cursor"])
    return public(run,s)


def moment(body,request,con):
    uid = store.fan(request,con)["id"]
    run = store.get_run(con,uid,body.run)
    alert = next((a for a in run["alerts"] if a["id"]==body.alert),None)
    if alert is None:
        raise HTTPException(404,"Moment unavailable for this replay.")
    return uid,run,alert


@app.post("/api/question")
def question(body:Question,request:Request):
    with store.db() as con:
        uid,run,alert = moment(body,request,con)
        limit(("question",uid),12)
        store.record(con,uid,alert,"ask")
    return answer(alert,body.question,run["hidden"])


@app.post("/api/action")
def action(body:Action,request:Request):
    with store.db() as con:
        uid,_,alert = moment(body,request,con)
        store.record(con,uid,alert,body.action)
        return {"explanation":store.EXPLANATIONS[body.action]}


@app.get("/api/health")
def health():
    return {"ok":True,"model_verified_this_process":ai.VERIFIED}


@app.get("/api/data-license")
def license_text():
    from fastapi.responses import FileResponse
    return FileResponse("data/CRICSHEET-LICENSE.txt",media_type="text/plain")


if Path("dist").exists():
    app.mount("/", StaticFiles(directory="dist",html=True),name="ui")

