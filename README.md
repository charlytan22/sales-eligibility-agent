# Offer Desk · Sales eligibility assistant

Awan Studio passes every requirement for a workshop. So why can't the sales team invite them? They're fourth in line for three seats.

I built this student portfolio project to practice turning a business requirement into something I could test. I used a small text classifier to understand the sales rep's request. Separate checks decide who qualifies, who gets a seat and whether a draft may be prepared.

[Open in Google Colab](https://colab.research.google.com/github/charlytan22/sales-eligibility-agent/blob/main/offers.ipynb) · [View notebook](offers.ipynb) · [Download demo ZIP](https://github.com/charlytan22/sales-eligibility-agent/archive/refs/heads/main.zip) · [See the fourth seat](DESIGN.md)

![An eligible account is on the waitlist because three other accounts rank ahead of it](docs/preview.png)

*Awan Studio meets all five requirements. Change the capacity from three to four to see which decision changes.*

## Try it with a fourth seat

Extract the demo ZIP and open `index.html`. Awan Studio has 90 orders and is fourth in the Launch clinic queue. It meets all five requirements. Increase capacity from three to four, then prepare an invitation. Change the account to Nala Home. A declined consent blocks outreach even with an empty queue. Reducing capacity or switching accounts discards the previous draft.

Try “siapa yang lolos”, “explain this decision” or “buatkan draf undangan”. The command operates on the selected account. The export includes only assigned seats. Nothing leaves the browser unless you save a file.

## Where I used machine learning

- **Language routing.** A multinomial naive Bayes model trained in memory on 42 original English and Indonesian commands selects the ranking, explanation or draft tool. A maximum normalized weight below 0.54 requests clarification. The weight is not calibrated. The 18 separate hand-written checks produce 17 correct choices and one abstention. This small sample cannot establish field accuracy.
- **Eligibility.** A deterministic function checks explicit consent, account holds, months active, order volume and time since contact. A hold or refusal wins. Missing values trigger review. All numeric boundaries are inclusive.
- **Allocation.** Eligible merchants are ranked by orders over 30 days, then days since contact, then ID. This favors high-volume merchants. A different business objective should change the policy. Each offer is a separate simulation.
- **Preparation.** An approved template uses the verified offer and account. Only a selected merchant can receive a draft. A person can edit and download it. There is no sending tool or connection to customer data.

The browser and Python notebook share [one set of cases and rules](data.js). Open the linked Colab notebook and choose **Runtime → Run all**. Change `quota` from 3 to 4 and run the decision cell again. For local tests use `python -m unittest -v` with standard Python 3.12. The notebook uses pandas for display.

The classifier asked for clarification on “Tell me the reason for the hold”. I would collect more ways of asking for an explanation, including negations and account names. The CLI and notebook use the selected ID explicitly. A real installation would need a current consent record and shared capacity reservations. Offers, accounts and training examples are synthetic. The business question was inspired by [Cliff Panos' work on offer targeting](https://www.databricks.com/blog/agent-bricks-action-smarter-offer-targeting-sales-teams).
