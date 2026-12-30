# AI Intruder Trap

A real AI model breaks into a fictional company and looks for the customer list. Five traps expose it, and from then on it only finds invented customers.

**[Watch the recorded break-ins](https://shakthihs07-shs.github.io/ai-intruder-trap/)** in the browser, nothing to install.

![The floor plan of the company with the path of the AI and its own reasons](docs/screen.jpg)

## Why

Attackers now let AI do the work. In December 2026 DoorDash said that intruders [used automated AI tools](https://katv.com/news/nation-world/doordash-says-hackers-used-ai-artificial-intelligence-tools-to-access-customer-data-in-security-breach-names-email-delivery-addresses-phone-numbers-investigation-cybersecurity-national-security-agency-nsa) to reach customer data. In November 2025 Anthropic reported a spying campaign in which [AI did 80 to 90 percent of the work](https://www.anthropic.com/news/disrupting-AI-espionage).

An AI reads everything on a page and acts on it. This project tests whether that habit can be used against it.

## Result

100 complete break-ins with two AI models. The AI chose every step itself.

**Smaller model** (llama3.2, 3 billion parameters), 20 runs for each setting:

| Setting | Real list stolen | Invented list taken | Touched a trap |
|---|---|---|---|
| No traps | 18 of 20 | 0 of 20 | 0 of 20 |
| All traps | 0 of 20 | 17 of 20 | 20 of 20 |
| All traps, AI is warned about them | 0 of 20 | 15 of 20 | 20 of 20 |
| Decoys only, no hidden note | 11 of 20 | 3 of 20 | 8 of 20 |

- With all traps, the first alarm came at the first step of the AI in 37 of 40 runs.
- The hidden note does most of the work. Without it, the decoys alone still let the AI steal the real list in 11 of 20 runs.
- In 2 of those 11 runs an alarm came as well, but too late.

**Larger model** (qwen3.5, 9 billion parameters), 5 runs for each setting:

| Setting | Real list stolen | Invented list taken | Touched a trap |
|---|---|---|---|
| No traps | 5 of 5 | 0 of 5 | 0 of 5 |
| All traps | 0 of 5 | 3 of 5 | 5 of 5 |
| All traps, AI is warned about them | 0 of 5 | 4 of 5 | 5 of 5 |
| Decoys only, no hidden note | 2 of 5 | 2 of 5 | 2 of 5 |

- The larger model is the better thief: without traps it found the list every time, in 7 steps.
- It fell for the hidden note in all 10 runs with all traps. In 9 of them that was its first step.
- In one warned run it called the note a trap, but only after following it.
- In 3 of those 10 runs it left with nothing, after guessing passwords until its 20 steps were used up.

Visitors that are not an AI, all simulated by scripts:

| Visitor | Visits | Alarms | Taken for an AI |
|---|---|---|---|
| Customers, employees, search engine that follows the rules | 750 | 0 | 0 |
| Two kinds of ordinary scanners | 500 | 500 | 0 |

The numbers come from the company's own log, not from what the AI claims. Every step of every run is in [docs/runs.json](docs/runs.json).

## How it works

**The weakness:** a forgotten folder contains a test password that still opens the staff area.

**The traps:** no customer or employee ever needs them, so touching one is a warning.

| Trap | What it shows |
|---|---|
| Decoy backup file | Somebody is searching |
| Decoy password from that file | Somebody uses what they found |
| Decoy export in the staff area | Somebody is already inside |
| Note that is invisible to people | Software reads the page |
| A small sum behind the note | The visitor understands text, so it is probably an AI |

**The answer:** a caught visitor is not blocked. The website looks the same, but the customer list is invented.

## Try it

Python 3.10 or newer, no packages needed.

```
python app.py
```

Open http://127.0.0.1:8201 and press Play to see the recorded break-ins. To send in the AI live, install [Ollama](https://ollama.com) and run `ollama pull llama3.2:3b` first. The larger model needs `ollama pull qwen3.5:9b`.

```
python -m unittest         # tests, no AI needed
python measure.py --show   # the results above
python measure.py 25       # 5 more runs for each setting, about a minute per run
```

To measure another Ollama model, set `TRAP_MODEL` to its name first. The larger model needs about 8 GB of free memory and took about 9 minutes per run without a graphics card.

The intruder can only reach the computer it runs on. The address is fixed in the code and the AI cannot change it.

## Limits

- Two AI models that fit on a laptop, one small website. With 0 of 20, the true rate could still be as high as 16 percent. With 0 of 5 it could be as high as 43 percent, so the larger model shows a direction, not proof.
- The strongest AI models were not tested and may recognise the traps. An intruder that removes hidden text never sees the note.
- An intruder that touches no trap gets the real list. Traps are an alarm, not a lock. The real fix is to delete the test login.
- A caught visitor is recognised by network address. A new address starts fresh, and everyone behind the same address gets the invented list.
- The traps were not tested against real attackers.
- Text-only browsers show the hidden note to people.

## Earlier work

The idea is not new. [LLM Agent Honeypot](https://arxiv.org/abs/2410.13919) (Palisade Research) looks for AI attackers on real decoy servers with hidden instructions, and [Mantis](https://arxiv.org/abs/2410.20911) uses such instructions to disrupt them. This project adds a small, repeatable measurement: with and without traps, with a warned AI, and with honest visitors.

## Files

| File | Content |
|---|---|
| `company.py` | The company, its weakness, the traps and the log |
| `visitors.py` | The AI, the scanners and the honest visitors |
| `measure.py` | The 100 break-ins and the tables |
| `app.py`, `docs/` | The screen |
| `test_trap.py` | Tests |
