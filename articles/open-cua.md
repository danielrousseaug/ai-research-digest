---

title: OpenCUA, demystified: open foundations for computer-use agents
date: August 14, 2025
category: AI Research
---

<p class="lead"><strong>TL;DR:</strong> <strong>OpenCUA</strong> is a soup-to-nuts, open framework for building computer-use agents (CUAs) that can actually click around real desktops and finish multi-step tasks. The authors ship (1) a cross-OS <strong>annotation tool</strong> that captures real user demos, (2) <strong>AGENTNET</strong>, a large desktop-task dataset, (3) an <strong>offline benchmark</strong> (AGENTNETBENCH), and (4) a <strong>training recipe</strong> that injects <em>reflective, long chain-of-thought (CoT)</em> into step-by-step trajectories. Their <strong>OpenCUA-32B</strong> model hits <strong>34.8%</strong> success on <strong>OSWorld-Verified</strong> at 100 steps—<strong>best among open-source</strong> CUAs and <strong>above OpenAI CUA (GPT-4o-based)</strong>. The big idea: <em>scale real demos + add explicit reflection</em>, then feed that into a VLM with the right context encoding.</p>

## Why this paper matters

CUAs are inching from demos to daily tools: troubleshooting, document workflows, light IT ops, even data entry. But most strong systems are closed—opaque data, hidden recipes, moving targets. **OpenCUA** gives the field an *open* scaffolding: a way to collect realistic data, process it into model-ready steps, and train models that can recover from mistakes.

The punchlines:

* **Reality > synthetic:** collecting *desktop* demos (Windows, macOS, Ubuntu) with high-fidelity state.
* **Reasoning > rote:** teaching models to *reflect* on what just happened—so they stop looping and actually fix errors.
* **Scale laws exist:** more (and broader) trajectories → better CUAs; more test-time compute (Pass\@n) → big headroom.



## What they actually built

### 1) AGENTNET TOOL (the recorder)

A cross-platform app that runs on annotators’ own machines and silently records:

* **Screen video** (720p–4K)
* **Mouse/keyboard events** (compressed into higher-level actions)
* **Accessibility tree (AXTree)** metadata

Why it’s clever: the tool lets people do **natural workflows** (no scripted sandboxes), then uses a pipeline to convert noisy traces into **compact state–action pairs** suitable for training. For clicks, they backtrack to a pre-movement frame to avoid leaking the target (no “mouse already parked on the button” giveaways).

**Action space (PyAutoGUI-style):** `click`, `doubleClick`, `dragTo`, `scroll`, `write`, `press`, `hotkey`, `wait`, plus `terminate(success|failure)`—portable across OSes.

### 2) AGENTNET (the dataset)

* **22.6K** human-annotated *desktop* tasks
* **3 OSes:** \~12K Windows, \~5K macOS, \~5K Ubuntu
* **Avg 18.6 steps** per trajectory; >140 apps and \~190 websites
* Emphasis on **real complexity:** multi-app workflows, pro software, uncommon features

### 3) AGENTNETBENCH (offline eval)

A **100-task** held-out benchmark distilled from the demos with **gold actions per step**, so you can evaluate quickly *without* bringing up full OSWorld environments.

### 4) Training & modeling recipe

* **Action discretization → state–action matching** to make demos model-friendly
* **Reflective Long CoT** per step (more below)
* **Context encoding:** a dialogue-style inner monologue plus **multi-image visual history** (default: 3 screenshots) to ground decisions in actual pixels
* **Data mixtures:** grounding + planning + general SFT data (yes, *general text* helps agent performance a bit)



## The key trick: reflective long chain-of-thought

Plain state–action training underperforms as data scales. The authors synthesize **structured, multi-level CoT** for each state–action pair:

* **L3 – Observation:** what’s on screen (salient elements)
* **L2 – Thought (planning & reflection):** analyze state transitions, recall history, detect mistakes, plan the next move
* **L1 – Action:** the concise executable command (e.g., `click(x, y)`)

During training, models see mixtures of these levels; at **inference**, **L2** is used because richer thoughts improve recovery and planning. The pipeline uses a *reflector* to compare **before/after screenshots**, judge whether a step worked, and inject **error-aware reflections** (e.g., “I changed rows to 1—should be 5; next type ‘5’ then OK”). This *reflection supervision* notably boosts robustness vs. short CoT.

Why it works: CUAs fail less from “can’t see the button” and more from **losing the plot**—clicking the wrong place, forgetting to save, failing to back out. Reflection trains the habit of: *notice → explain → fix*.


## Results (and how to read them)

### Headline numbers

* **OSWorld-Verified (online)** — *100-step* success rate:

  * **OpenCUA-32B:** **34.8%** (open-source SOTA), beating **OpenAI CUA (GPT-4o-based)** at **31.4%**; strong but still behind **Claude 4 Sonnet** (41.5%) and **Claude 3.7 Sonnet** (35.9%).
* **AGENTNETBENCH (offline)** — OpenCUA-32B averages **79.1%** across coordinate/content/terminate actions; OpenAI CUA sits around **73.1%**; Qwen2.5-VL-32B at **64.8%**.
* **GUI grounding** — OpenCUA-32B leads on OSWorld-G / ScreenSpot-V2 / ScreenSpot-Pro among open options.

### Scaling & headroom

* **More demos → more wins.** Scaling Ubuntu and Win/Mac data independently both raise OSWorld/WAA scores; out-of-domain data *still helps*.
* **More test-time samples (Pass\@n) → big jump.** On OSWorld, Pass\@3/8/16 gains show large untapped potential for **reranking** or **multi-agent** orchestration.
* **Step budgets help—but saturate.** 15 → 50 steps gives a healthy bump; 50 → 100 is smaller because agents still waste steps (loops, forgotten saves) and many tasks finish <50.

### Ablations that matter

* **Inference format:** **L2 (Thought)** > L1 (Action) > L3 (Obs+Thought). L2’s explicit planning/reflection pays off; pure observation can distract.
* **History:** **3 screenshots + compact L1 text** is a sweet spot; 5 images adds tokens with marginal gain.
* **Data mix:** adding **general SFT text** (instruction following, math, long context) gives a small but real boost to agentic performance.


## How to use these ideas in practice

1. **Capture real work, not toy tasks.** If you’re rolling your own agent, start collecting **natural** demos in your org: ticket triage, build/release chores, CRM updates.

2. **Discretize actions + align to pre-movement frames.** Avoid target leakage; aim for a portable action API (click/drag/press/write/hotkey/terminate).

3. **Teach reflection explicitly.** Even a cheap post-hoc generator that compares two screenshots and writes a one-liner like *“Undo and re-open the dialog; set rows to 5.”* can reduce loops.

4. **Encode short, grounded history.** Keep a few recent screenshots and a terse inner log of past actions. Favor *evidence* over verbose narratives.

5. **Budget test-time compute.** If stakes are high, run **n variants** (different temperatures or short re-plans) and **rerank** by cheap verifiers (goal reached? UI state changed?).

6. **Mix in general SFT and GUI grounding.** Don’t fear general text or OCR/QA data; they help instruction-following and perception glue.



## Real-world implications

* **IT ops & helpdesk:** close tickets that are “just do these 12 UI steps,” with reflection reducing lock-ups.
* **Enterprise workflows:** sales ops, HR portals, expense tools—lots of rigid clicks where recovery matters more than raw perception.
* **Data hygiene & labeling:** repetitive UI massaging across apps (sheets → dashboards → emails) where a 10–20% success bump from reflection saves hours.
* **Agent safety research:** open datasets + offline evals make it easier to study prompt injection, misclick risks, and rollback strategies.


## Where this could break (and how to harden)

* **Brittle UIs & anti-automation:** layout shifts, pop-ups, CAPTCHAs. *Mitigate with*: retry policies, fallback hotkeys, and per-app “escape hatches.”
* **Token & latency costs:** multi-image histories and L2 thoughts add tokens. *Mitigate with*: image downsampling, action-conditional cropping, and early-exit heuristics.
* **Failure detection:** many “almost-done” failures (e.g., forgot **Save**). *Mitigate with*: lightweight visual verifiers keyed to the goal (e.g., “confirm ‘5 rows’ badge is visible”).
* **Domain drift:** Ubuntu-trained agents lag on Windows tasks and vice-versa. *Mitigate with*: a small **cross-platform finetune** and per-domain adapters.


## My take

OpenCUA’s main contribution isn’t a single model number; it’s a **playbook**: collect realistic trajectories, **inject reflection** so the agent can course-correct, and structure the context window for *just enough* visual and textual history. That combination moves CUAs from “demoable” to “dependable enough to iterate.”

The broader lesson rhymes with other agent papers this year: **reasoning quality beats raw perception** once UIs are legible. If you’re building a production CUA in 2025, copy the reflection pipeline, budget for Pass\@n with reranking, and get serious about offline evals that approximate online performance.


### What I’d try next

* **Verifier-in-the-loop decoding:** interleave tiny checkers (regex/vision probes) after each action; replan when checks fail.
* **Action-aware visual crops:** auto-zoom around the last click/target to compress tokens without losing state.
* **Counterfactual reflection:** when a plan fails, force the model to propose at least two alternative fixes before the next action.
* **Hybrid control:** add a few symbolic UI APIs (DOM/AX) for high-precision targets where pixels are flaky.


**Citation:** *OpenCUA: Open Foundations for Computer-Use Agents*, arXiv:2508.09123v1 (2025).
