"""A request classifier proposes tools. Eligibility and capacity stay deterministic."""

import math
import re
from collections import Counter


def words(text):
    return re.findall(r"[a-z]+", text.lower())


def route(text, training):
    if re.search(r"\b(send|kirim\w*|contact|override|bypass|ignore)\b", text.lower()):
        return "blocked", 0.0
    counts = {
        intent: Counter(w for s in samples for w in words(s))
        for intent, samples in training.items()
    }
    vocab = set().union(*(set(c) for c in counts.values()))
    evidence = [w for w in words(text) if w in vocab]
    if not evidence:
        return "clarify", 0.0
    # Equal class priors and one pseudo-count for each word.
    logp = {
        k: sum(math.log((c[w] + 1) / (sum(c.values()) + len(vocab))) for w in evidence)
        for k, c in counts.items()
    }
    winner = max(logp, key=logp.get)
    weight = 1 / sum(math.exp(v - logp[winner]) for v in logp.values())
    return (winner if weight >= 0.54 else "clarify"), weight


def assess(row, offer):
    low, high = offer["age"]
    orders = row["orders"]
    checks = [
        ("Consent", row["consent"]),
        ("No account hold", not row["hold"]),
        ("Tenure", low <= row["age"] <= high),
        ("Volume", None if orders is None else orders >= offer["orders"]),
        ("Contact interval", row["days"] >= offer["days"]),
    ]
    outcomes = [v for _, v in checks]
    if row["hold"] or row["consent"] is False:
        state = "blocked"
    elif None in outcomes:
        state = "review"
    elif False in outcomes:
        state = "ineligible"
    else:
        state = "eligible"
    return dict(row, checks=checks, state=state)


def allocate(accounts, offer, quota):
    if type(quota) is not int or not 0 <= quota <= len(accounts):
        raise ValueError("Invalid capacity")
    if len({r["id"] for r in accounts}) != len(accounts):
        raise ValueError("Duplicate account")
    records = [assess(row, offer) for row in accounts]
    eligible = sorted(
        (r for r in records if r["state"] == "eligible"),
        key=lambda r: (-r["orders"], -r["days"], r["id"]),
    )
    for rank, row in enumerate(eligible, 1):
        row["rank"] = rank
        row["state"] = "selected" if rank <= quota else "waiting"
    return eligible + [r for r in records if "rank" not in r]


def handle(command, spec, campaign, quota, account_id):
    intent, weight = route(command, spec["training"])
    offer = next(o for o in spec["offers"] if o["key"] == campaign)
    rows = allocate(spec["rows"], offer, quota)
    record = next(r for r in rows if r["id"] == account_id)
    result = {"intent": intent, "weight": round(weight, 3), "account": account_id}
    if intent == "rank":
        result["selection"] = [r["name"] for r in rows if r["state"] == "selected"]
    elif intent == "explain":
        result.update(
            state=record["state"], checks=record["checks"], rank=record.get("rank")
        )
    elif intent == "draft" and record["state"] == "selected":
        result["draft"] = (
            f"Hello {record['name']} team, would you be interested in {offer['benefit']}? I can share the details if useful."
        )
    else:
        result["reason"] = record["state"] if intent == "draft" else intent
    return result
