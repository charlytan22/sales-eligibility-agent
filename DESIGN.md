# What changes when one seat opens up?

A sales rep needs to know whether to fix a record, wait for capacity or leave an account alone. I kept these outcomes separate so that the reviewer can see which action makes sense.

| Account | Evidence in the Launch clinic | Reviewer action |
|---|---|---|
| A03 · Awan Studio | All checks pass, fourth by priority | Wait with three seats. Prepare a draft with four. |
| A05 · Nala Home | Declined contact | Keep the draft unavailable even when capacity increases. |
| A06 · Temu Tiles | Required data missing | Check the record before deciding. |
| A07 · Damar Works | Does not meet the offer rules | Check the failed requirement. |

## Why Awan ranks ahead of Aruna

Both accounts recorded 90 orders. Awan was last contacted 42 days ago, Aruna 28 days ago. I put the longer gap first and use the account ID to break any remaining ties. Reversing the input rows should leave the result unchanged.

Set **Open seats** to **4**, select Awan Studio and click **Prepare invitation**. The reviewer can change the text or download it. Selecting Nala Home clears the draft. No messages leave the demo.

![A fourth seat moves Awan Studio onto the list and unlocks an editable invitation](docs/walkthrough.png)

## Two different tests

The language model selects one of three tools. It picked the expected tool on 17 of 18 hand-written checks. The one it missed scored about 0.435, below my 0.54 threshold, so it asked for clarification.

For allocation I tested all three offers at every capacity from zero to 20. The [63 combinations](test_offer.py) check that the list fits the capacity and the selected accounts pass every rule. I also tried duplicate IDs, invalid quotas and requests to send an email.

## What I learned

I can expand the command vocabulary without changing how seats are allocated. The harder decision is the ranking rule itself. Prioritizing order volume gives larger merchants an advantage. Before using this for a real program, I'd ask whether the goal is engagement, revenue, or access for newer merchants.

The [Python implementation](offer.py) and browser read a shared [simulation](data.js). There is no shared reservation service, so two reviewers in separate tabs cannot coordinate bookings.

[View the mobile screenshot](docs/mobile.png) · [Back to the project](README.md)
