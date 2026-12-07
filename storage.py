import hashlib
import json
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv(encoding="utf-8-sig")
DB = Path(os.getenv("DATABASE_PATH", ".runtime/before-the-ball.sqlite3").strip())
DEFAULT = {"milestone": True, "close": True, "favorite": ""}
TTL = 60 * 60 * 24 * 14


@contextmanager
def db():
    con = sqlite3.connect(DB, timeout=8)
    con.row_factory = sqlite3.Row
    try:
        with con:
            yield con
    finally:
        con.close()


def initialize():
    DB.parent.mkdir(exist_ok=True, parents=True)
    with db() as con:
        con.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS fans(id TEXT PRIMARY KEY, email TEXT UNIQUE, password TEXT, profile TEXT);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, fan TEXT, expires INTEGER);
        CREATE TABLE IF NOT EXISTS runs(fan TEXT PRIMARY KEY, id TEXT, value TEXT);
        CREATE TABLE IF NOT EXISTS actions(fan TEXT, alert TEXT, match_id TEXT, type TEXT, action TEXT, created INTEGER,
            UNIQUE(fan,alert,action));
        """)


def guest(con):
    uid = secrets.token_urlsafe(18)
    con.execute("INSERT INTO fans VALUES(?,NULL,NULL,?)", (uid,json.dumps(DEFAULT)))
    return uid


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def issue(response, con, uid, old=""):
    con.execute("DELETE FROM sessions WHERE token=? OR expires<=?", (token_hash(old),int(time.time())))
    token = secrets.token_urlsafe(32)
    con.execute("INSERT INTO sessions VALUES(?,?,?)", (token_hash(token),uid,int(time.time())+TTL))
    response.set_cookie("btb_session",token,max_age=TTL,httponly=True,samesite="lax",
                        secure=os.getenv("COOKIE_SECURE","false").lower()=="true", path="/")


def fan(request, con):
    row = con.execute("SELECT fans.* FROM sessions JOIN fans ON fans.id=sessions.fan WHERE token=? AND expires>?",
                      (token_hash(request.cookies.get("btb_session","")),int(time.time()))).fetchone()
    if row is None:
        raise HTTPException(401,"Your session expired. Refresh to start again.")
    return row


EXPLANATIONS = {"tune":"You said you were tuning in. Similar moments can rank higher.",
                "ask":"You asked a question. That signals curiosity about this kind of moment.",
                "busy":"You were unavailable. Your moment preferences stayed the same.",
                "fewer":"You asked for fewer of these. Similar moments will rank lower."}


def learning(con, uid):
    rows = con.execute("SELECT match_id,type,action FROM actions WHERE fan=? ORDER BY rowid DESC LIMIT 60",(uid,)).fetchall()
    scores = {}
    for r in rows:
        kind = r["type"]
        scores[kind] = max(-6,min(6,scores.get(kind,0)+{"tune":2,"ask":1,"busy":0,"fewer":-3}[r["action"]]))
    return scores, [{**dict(r),"explanation":EXPLANATIONS[r["action"]]} for r in rows[:5]]


def record(con, uid, alert, action):
    con.execute("INSERT OR IGNORE INTO actions VALUES(?,?,?,?,?,?)",
                (uid,alert["id"],alert["state"]["match_id"],alert["type"],action,int(time.time())))


def get_run(con, uid, rid):
    row = con.execute("SELECT value FROM runs WHERE fan=? AND id=?",(uid,rid)).fetchone()
    if not row:
        raise HTTPException(409,"This replay was replaced. Start a new replay.")
    return json.loads(row[0])

