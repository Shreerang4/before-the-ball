import re

import intelligence as ai
from data_engine import history


def answer(alert, question, hidden):
    s, p = alert["state"], alert["player"]
    q = question.lower()
    choices = ["When did this batter last finish a successful IPL chase in the 90s?",
               "When did any batter last finish a successful IPL chase in the 90s?"]
    citation = f"Cricsheet · {s['date']} · " + ("frozen alert" if hidden else f"chase after {s['over']} overs")
    if (re.search(r"\blast\b|previously|before",q) and not re.search(r"over|partner|90|ninet|batter|pitch|deliver|ball",q)):
        return {"text":"Which earlier chase would you like to compare?", "choices":choices, "source":"Evidence lookup","citation":citation}
    history_rows = {}
    for key, who in (("personal",p),("any",None)):
        lookup = history(s["match_id"],who)
        rec, cover = lookup["record"], lookup["coverage"]
        subject = (p or "This batter") if who else "Any batter"
        statement = (f"{rec['player']} finished unbeaten on {rec['score']} in the successful chase for {rec['team']} "
                     f"on {rec['date']} ({' v '.join(rec['teams'])})." if rec else
                     f"The index contains no earlier successful IPL chase that {subject} finished unbeaten in the nineties.")
        history_rows[key] = (statement, f"Cricsheet IPL · {cover['matches']} matches · {cover['first']} to {cover['last']}")
    over = s["previous_over"]
    options = {"why": (alert["text"]+" "+alert["care"],citation),
               "recent":(f"The last completed over, over {over['over_number']}, added {over['runs']} runs and cost {over['wickets']} wickets.",citation),
               "pitch":(f"The last completed over produced {over['runs']} runs and {over['wickets']} wickets. These deliveries do not establish the condition of the pitch.",citation),
               **history_rows,
               "unknown":("The evidence available at this alert cannot establish that.",citation)}
    if alert["type"] == "milestone":
        partners = [b for b in s["active"] if b != p]
        name = partners[0] if partners else "A partner"
        options["partner"] = (f"Yes. {name} and extras could supply the remaining {s['runs_needed']} runs "
                              f"while {p} still needs {100-s['batters'][p]} for a hundred. Who faces the next deliveries matters.",citation)
    if hidden:
        options = {"why":(alert["text"]+" "+alert["care"],citation),
                   "partner":("A partner can score the winning runs before the batter reaches the milestone.",citation),
                   "unknown":("Scores are hidden for this replay. I can explain why the alert fired without revealing them.",citation)}
        if alert["type"] != "milestone":
            options.pop("partner")
    key = "unknown"
    for pattern, target in ((r"pitch|surface","pitch"),(r"partner|non.striker","partner"),
                            (r"any batter|anyone","any"),(r"90s|nineties","personal"),
                            (r"over|changed","recent"),(r"why|ping|alert|now|tune","why")):
        if re.search(pattern,q):
            key = target if target in options else "unknown"
            break
    ids, source = ai.ask("Answer the question by choosing the most relevant complete evidence answer. "
                         "Use unknown for an unsupported request. Return JSON {\"ids\":[one ID]}.",
                         {"question":question,"match":s["match_id"],"cutoff":s["cursor"],"options":options},
                         ai.selection(options,1),[key])
    msg, cite = options[ids[0]]
    return {"text":msg,"citation":cite,"source":source}

