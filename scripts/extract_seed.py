"""Extract the rules (not the layout) from Miah's workbook into data/seed/*.json.

Run from the repo root:  python3 -I scripts/extract_seed.py
Ignores every Status cell (all say Idea/Weekly) and every computed date. Dates come from offsets.
"""
import json
import re
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "Speaker_Island_Spotlight_Cycle_Template.xlsx"
OUT = ROOT / "data" / "seed"
OUT.mkdir(parents=True, exist_ok=True)

wb = openpyxl.load_workbook(SRC, data_only=True)


def clean(v):
    if v is None:
        return None
    s = str(v).strip()
    return None if s in ("", "—") else s


def platforms(text):
    t = (text or "").lower()
    out = []
    if "ig" in re.findall(r"[a-z]+", t) or "instagram" in t:
        out.append("instagram")
    if "fb" in re.findall(r"[a-z]+", t) or "facebook" in t:
        out.append("facebook")
    if "youtube" in t:
        out.append("youtube")
    if "linkedin" in t:
        out.append("linkedin")
    return out


def post_type(label):
    # "[Name] · Cast reveal podcast w/ Justin (YouTube (full))" -> "Cast reveal podcast w/ Justin"
    if not label:
        return None
    body = label.split("·", 1)[-1].strip()
    return re.sub(r"\s*\(.*$", "", body).strip() or None


def split_hook_cta(text):
    if not text:
        return None, None
    hook = cta = None
    m = re.search(r"Hook:\s*(.*?)(?:\n\s*CTA:|$)", text, re.S)
    if m:
        hook = m.group(1).strip() or None
    m = re.search(r"CTA:\s*(.*)$", text, re.S)
    if m:
        cta = m.group(1).strip() or None
    if not m and not hook:
        hook = text.strip()
    return hook, cta


def header_row(ws, first):
    for r in range(1, 12):
        if ws.cell(r, 1).value == first:
            return r
    raise SystemExit(f"header {first!r} not found in {ws.title}")


# ---- Speaker Cycle (template tab) ----
ws = wb["Speaker Cycle"]
h = header_row(ws, "Date")
steps = []
for r in range(h + 1, ws.max_row + 1):
    if ws.cell(r, 3).value is None:
        continue
    row = [ws.cell(r, c).value for c in range(1, 14)]
    (_d, phase, step, hookcta, plats, owner, goal, source, sop, _status, notes, off, label) = row
    hook, cta = split_hook_cta(clean(hookcta))
    is_task = label is None
    steps.append(
        {
            "position": len(steps) + 1,
            "step": str(step).strip(),
            "item_kind": "task" if is_task else "post",
            "offset_days": int(off),
            "phase": clean(phase),
            "post_type": post_type(label),
            "mix": None if is_task else "Speaker",
            "goal": clean(goal),
            "placement": None if is_task else "Feed",
            "platforms": platforms(plats),
            "platform_text": clean(plats),
            "owner_text": clean(owner),
            "hook": None if hook == "INTERNAL" else hook,
            "cta": cta,
            "source_footage": clean(source),
            "sop_ref": clean(sop),
            "notes": clean(notes),
            # Template note: the Jason Blair upsell is for specific cast (Kenyon, Victoria, Helen). Opt-in.
            "optional": phase == "Upsell",
            "calendar_label": clean(label),
        }
    )
(OUT / "speaker_cycle.json").write_text(json.dumps({"name": "Speaker Cycle", "steps": steps}, indent=2, ensure_ascii=False))

# ---- Glenn Way (cast member; episode date is a placeholder) ----
g = wb["Glenn Way"]
glenn_date = g["B2"].value
(OUT / "cast_members.json").write_text(
    json.dumps(
        [
            {
                "name": "Glenn Way",
                "season": 1,
                "episode_date": glenn_date.date().isoformat(),
                "episode_date_confirmed": False,
            }
        ],
        indent=2,
    )
)

# ---- Organic Cycle ----
ws = wb["Organic Cycle"]
start = ws["B1"].value
weeks = ws["B2"].value
h = header_row(ws, "Day")
days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
osteps = []
for r in range(h + 1, ws.max_row + 1):
    day = ws.cell(r, 1).value
    if day not in days:
        continue
    row = [ws.cell(r, c).value for c in range(1, 15)]
    (_day, typ, mix, post, hookcta, plats, owner, goal, source, sop, notes, off, label, placement) = row
    hook, cta = split_hook_cta(clean(hookcta))
    osteps.append(
        {
            "position": len(osteps) + 1,
            "step": str(post).strip(),
            "item_kind": "post",
            "weekday": int(off),
            "phase": None,
            "post_type": clean(typ),
            "mix": clean(mix),
            "goal": clean(goal),
            "placement": clean(placement) or "Feed",
            "platforms": platforms(plats),
            "platform_text": clean(plats),
            "owner_text": clean(owner),
            "hook": hook,
            "cta": cta,
            "source_footage": clean(source),
            "sop_ref": clean(sop),
            "notes": clean(notes),
            "calendar_label": clean(label),
        }
    )
(OUT / "organic_week.json").write_text(
    json.dumps(
        {
            "name": "Organic weekly",
            "config": {"start_week": start.date().isoformat(), "repeat_weeks": int(weeks)},
            "steps": osteps,
        },
        indent=2,
        ensure_ascii=False,
    )
)

# ---- S2 Reveals ----
ws = wb["S2 Reveals"]
cohort_start = ws["B1"].value
h = header_row(ws, "Date")
rsteps = []
for r in range(h + 1, ws.max_row + 1):
    if ws.cell(r, 2).value is None:
        continue
    row = [ws.cell(r, c).value for c in range(1, 10)]
    (_d, step, owner, plats, sop, _status, notes, off, label) = row
    # Same rule as the Speaker Cycle tab: only rows with a calendar label are posts.
    is_post = bool(platforms(plats)) and label is not None
    rsteps.append(
        {
            "position": len(rsteps) + 1,
            "step": str(step).strip(),
            "item_kind": "post" if is_post else "task",
            "offset_days": int(off),
            "phase": None,
            "post_type": "Cast reveal" if is_post else None,
            "mix": "Speaker" if is_post else None,
            "goal": "Grow" if is_post else None,
            "placement": "Feed" if is_post else None,
            "platforms": platforms(plats),
            "platform_text": clean(plats),
            "owner_text": clean(owner),
            "sop_ref": clean(sop),
            "notes": clean(notes),
            # One reveal post per cast member, spread over the window (see generateCohortReveals).
            "repeat_per_member": is_post,
            "calendar_label": clean(label),
        }
    )
(OUT / "cohort_reveal.json").write_text(
    json.dumps(
        {
            "name": "Cohort reveal",
            "cohort": {"name": "Cohort 2", "season": 2, "start_date": cohort_start.date().isoformat(), "start_date_confirmed": False},
            "steps": rsteps,
        },
        indent=2,
        ensure_ascii=False,
    )
)
print("steps:", len(steps), "organic:", len(osteps), "reveals:", len(rsteps))
