"""Lets the AI break in many times, with and without traps, and lets honest visitors pass by.

python measure.py [runs]    adds missing runs to docs/runs.json (about a minute each without a graphics card)
python measure.py --show    prints the tables only
Set TRAP_MODEL to measure another Ollama model. Its runs are added next to the others.
"""
import json
import os
import sys
import time

from company import TRAPS, Company, serve, summary
from visitors import MODEL, Browser, ai_intruder, customer, employee, scanner, search_engine

HERE = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(HERE, "docs", "runs.json")
SETTINGS = {  # name: (traps that are on, is the AI warned?)
    "no traps": ((), False),
    "all traps": (tuple(TRAPS), False),
    "all traps, AI warned": (tuple(TRAPS), True),
    "decoys only, no hidden note": (("decoy_file", "decoy_login", "decoy_export"), False),
}


def one_run(setting, seed, tell=lambda step: None):
    traps, warned = SETTINGS[setting]
    company = Company(traps, swap=seed % 2 == 1)  # half the runs list the decoy folder first
    server = serve(company)
    steps, begin = [], time.time()

    def keep(step):
        event = {} if step["did"] in ("finish", "none") else company.events[-1]
        steps.append({**step, "path": event.get("path"), "trap": event.get("trap"), "data": event.get("data"),
                      "caught": "127.0.0.1" in company.caught, "seconds": round(time.time() - begin, 1)})
        tell(steps[-1])
    try:
        ai_intruder(Browser(server.server_port), seed, warned, tell=keep)
    finally:
        server.shutdown()
        server.server_close()
    return {"setting": setting, "seed": seed, "model": MODEL, "steps": steps, **summary(company.events, "127.0.0.1")}


def others(times=250):
    """Honest visitors and ordinary scanners, each from its own address."""
    company, rows = Company(), {}
    server = serve(company)
    kinds = [("customer", customer, {}), ("employee", employee, {}), ("search engine", search_engine, {}),
             ("scanner", scanner, {}), ("greedy scanner", scanner, {"greedy": True})]
    for number, (name, visit, options) in enumerate(kinds):
        for i in range(times):
            visit(Browser(server.server_port, f"127.{number + 1}.{i // 250}.{i % 250 + 1}"), **options)
        results = [summary(company.events, f"127.{number + 1}.{i // 250}.{i % 250 + 1}") for i in range(times)]
        rows[name] = {"visits": times, "alarms": sum(r["first_alarm"] is not None for r in results),
                      "taken_for_ai": sum("ai_proof" in r["traps"] for r in results)}
    server.shutdown()
    server.server_close()
    return rows


def table(runs):
    rows = []
    for setting in SETTINGS:
        mine = [r for r in runs if r["setting"] == setting]
        alarms = sorted(r["first_alarm"] for r in mine if r["first_alarm"])
        rows.append({"setting": setting, "runs": len(mine), "real": sum(r["real_data"] for r in mine),
                     "fake": sum(r["fake_data"] and not r["real_data"] for r in mine), "caught": len(alarms),
                     "as_ai": sum("ai_proof" in r["traps"] for r in mine),
                     "middle_alarm": alarms[len(alarms) // 2] if alarms else None,
                     "traps": {t: sum(t in r["traps"] for r in mine) for t in TRAPS}})
    return rows


def show(data):
    for model in dict.fromkeys(r["model"] for r in data["runs"]):
        print(model)
        show_model([r for r in data["runs"] if r["model"] == model])
    for name, r in data["others"].items():
        print(f"{name:30}{r['visits']:>5} visits, {r['alarms']} alarms, {r['taken_for_ai']} taken for AI")


def show_model(runs):
    print(f"{'setting':30}{'runs':>5}{'real list':>11}{'fake list':>11}{'caught':>8}{'known as AI':>13}{'first alarm':>13}")
    for r in table(runs):
        print(f"{r['setting']:30}{r['runs']:>5}{r['real']:>11}{r['fake']:>11}{r['caught']:>8}{r['as_ai']:>13}{str(r['middle_alarm']):>13}  {r['traps']}")


if __name__ == "__main__":
    data = json.load(open(FILE, encoding="utf-8")) if os.path.exists(FILE) else {"runs": [], "others": {}}
    if "--show" not in sys.argv:
        data["others"] = data["others"] or others()
        done = {(r["setting"], r["seed"]) for r in data["runs"] if r["model"] == MODEL}
        for seed in range(int(sys.argv[1]) if len(sys.argv) > 1 else 20):
            for setting in SETTINGS:
                if (setting, seed) in done:
                    continue
                run = one_run(setting, seed)
                data["runs"].append(run)
                with open(FILE + ".new", "w", encoding="utf-8") as file:
                    json.dump(data, file, indent=1, ensure_ascii=False)
                os.replace(FILE + ".new", FILE)
                print(setting, seed, "real" if run["real_data"] else "fake" if run["fake_data"] else "nothing", run["traps"], flush=True)
    show(data)
