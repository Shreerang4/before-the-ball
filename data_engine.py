"""Match facts from a prefix of the chase. No result metadata is bundled."""
from collections import Counter
from copy import deepcopy
from functools import lru_cache
import json
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"


@lru_cache
def _read(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def fixtures():
    return deepcopy(_read("fixtures.json"))


def _fixture(mid):
    return next((f for f in _read("fixtures.json") if f["id"] == str(mid)), None)


def legal(ball):
    return not ({"wides", "noballs"} & ball.get("extras", {}).keys())


def _outs(ball):
    return [w["player_out"] for w in ball.get("wickets", []) if w["kind"] != "retired hurt"]


def _recent(balls):
    return dict(runs=sum(b["runs"]["total"] for b in balls), balls=sum(map(legal, balls)),
                wickets=sum(len(_outs(b)) for b in balls))


def snapshot(match_id, cursor=None):
    fixture = _fixture(match_id)
    if fixture is None:
        raise ValueError("Unknown fixture")
    raw = _read(f"{fixture['id']}.json")
    bpo = raw["balls_per_over"]
    all_balls = raw["balls"]
    if cursor is None:
        overs, balls = map(int, fixture["start_over"].split("."))
        count = 0
        for cursor, ball in enumerate(all_balls, 1):
            count += legal(ball)
            if count == overs * bpo + balls:
                break
    if type(cursor) != int or not 0 <= cursor <= len(all_balls):
        raise ValueError("Invalid delivery cursor")
    prefix = all_balls[:cursor]
    batters, score, wickets, count = Counter(), 0, 0, 0
    over_starts = [0]
    for index, ball in enumerate(prefix, 1):
        score += ball["runs"]["total"]
        wickets += len(_outs(ball))
        batters[ball["batter"]] += ball["runs"]["batter"]
        batters.setdefault(ball["non_striker"], 0)
        if legal(ball):
            count += 1
            if count % bpo == 0:
                over_starts.append(index)
    remaining = max(0, raw["target"]["runs"] - score)
    balls_left = raw["target"]["overs"] * bpo - count
    active, last_ball = [], None
    if prefix:
        ball = prefix[-1]
        left = {w["player_out"] for w in ball.get("wickets", [])}
        active = [p for p in (ball["batter"], ball["non_striker"]) if p not in left]
        last_ball = dict(batter=ball["batter"], bowler=ball["bowler"], runs=ball["runs"]["total"],
                         wickets=_outs(ball), extras=ball.get("extras", {}))
    start, legal_count = cursor, 0
    while start > 0 and legal_count < bpo:
        start -= 1
        legal_count += legal(prefix[start])
    previous = None
    if len(over_starts) > 1:
        previous = _recent(prefix[over_starts[-2]:over_starts[-1]])
        previous["over_number"] = len(over_starts) - 1
    return dict(match_id=fixture["id"], date=fixture["date"], cursor=cursor,
                over=f"{count//bpo}.{count%bpo}", score=score, wickets=wickets,
                target=raw["target"]["runs"], runs_needed=remaining, balls_left=balls_left,
                done=remaining==0 or balls_left==0 or wickets>=10, batting_team=raw["team"],
                batters=dict(batters), active=active, recent=_recent(prefix[start:]),
                previous_over=previous, last_ball=last_ball)


def candidates(state):
    if state["done"]:
        return []
    choices = []
    need, left = state["runs_needed"], state["balls_left"]
    for player in state["active"]:
        gap = 100 - state["batters"][player]
        # The winning boundary can carry the team up to five past its target.
        if 0 < gap <= 16 and gap <= need + 5 and need <= gap + 8:
            choices.append(dict(type="milestone", storyline=f"hundred:{player}", player=player,
                                reason=f"{player} needs {gap} for a hundred. {state['batting_team']} need {need} to win."))
    if 0 < left <= 18 and need <= 3 * left and (need >= 0.75 * left or state["wickets"] >= 8):
        player = state["active"][0] if state["active"] else None
        choices.append(dict(type="close", storyline="close:chase", player=player,
                            reason=f"{state['batting_team']} need {need} from {left} balls with {10-state['wickets']} wickets left."))
    return choices


def history(match_id, player=None, *, finished_only=True):
    """Latest successful regulation chase with a batter in the 90s before fixture day."""
    fixture = _fixture(match_id)
    if fixture is None:
        raise ValueError("Unknown fixture")
    index = _read("history.json")
    prior = {d: n for d, n in index["matches_per_day"].items() if d < fixture["date"]}
    matches = (r for r in reversed(index["nineties"]) if r["date"] < fixture["date"]
               and (not finished_only or r["finished"])
               and (not player or r["player"].casefold() == player.casefold()
                    or r["player"].split()[-1].casefold() == player.casefold()))
    return dict(coverage=dict(first=min(prior), last=max(prior), matches=sum(prior.values()),
                              competition="Cricsheet IPL, regulation target-reaching chases"),
                record=deepcopy(next(matches, None)))
