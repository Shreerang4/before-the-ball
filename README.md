# Before the Ball

Before the Ball helps cricket fans decide when to put the match on. It looks for developing moments in ball-by-ball data and uses the fan’s instruction to decide whether to alert them now, wait, or stay quiet. Fans who tune in watch on their usual streaming app. The prototype uses historical IPL replays.

## Reviewer walkthrough

[Open the live prototype](https://before-the-ball-production.up.railway.app/). You can review as a guest, with alerts appearing inside the app.

1. Keep the default **Kolkata–Rajasthan** match. Select **Build my watchlist**, then **Early warning**, then **Start chase replay**.
2. Let the replay run. At **11.1 overs**, a tune-in alert appears when Jaiswal is on **87** and Rajasthan need **19** to win. His partner could finish the chase before Jaiswal reaches his hundred.
3. Open **Explore this moment**. Ask **Why did you ping me now?**. The answer uses the score at the time of the alert, even after the replay advances.
4. Select **Change fan instruction** and replay the same chase with **Close finishes only**. It finishes without a tune-in alert. To explore a delayed alert, repeat with **One shot away**.

## Run locally

Use Python 3.13+ and Node.js 22.12+ with npm. From a checkout of this repository, run these commands in PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 7860
```

On macOS or Linux, use `python3` to create the virtual environment, `.venv/bin/python` for the Python commands, and `npm` in place of `npm.cmd`. Open [http://127.0.0.1:7860](http://127.0.0.1:7860).

For live model decisions, create a local `.env` with `GROQ_API_KEY` and `GROQ_MODEL=openai/gpt-oss-20b`, then restart the server. The key stays on the server. If Groq is unavailable, the replay uses a labeled rules fallback.

## How it works

The replay computes the score and identifies candidate moments from the deliveries played so far. Groq serves `openai/gpt-oss-20b` to decide which candidate moments warrant an alert for the current fan. Each alert keeps a snapshot of the match for follow-up questions. SQLite stores fan preferences and feedback.

## Credits

ChatGPT helped challenge and refine the idea. Codex helped build and test the prototype. Match data comes from Cricsheet under ODC-By 1.0. [Data attribution](data/ATTRIBUTION.md) · [Data license](data/CRICSHEET-LICENSE.txt)
