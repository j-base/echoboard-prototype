# D1 - Echoboard

<!-- design-template: d1 v3. Keep this line. The design checks read it. -->

## Document Info

| | |
|-------|-------|
| **Author** | James Peek, Lightworks |
| **Status** | Approved |
| **Idea** | Customer feedback prototype |
| **Group** | None |
| **Extends** | None |

## Summary

Echoboard is a prototype web app that takes in customer feedback and labels each item with what it is about and how the customer feels, so nothing waits to be sorted by hand. Like the next best action in a decisioning tool, each item then gets exactly one action, always shown with its reason in plain words.

- **Fixed rules make every choice, so each choice has a reason.**
- **One classifier does the labelling, and an AI language model could replace it with no other change to the app.** The seed's labels, its case mix and their tests assume the keyword classifier.
- **Analysts work in a familiar case-management workbench layout, under Echoboard's own name and branding.**
- **The whole app runs on one laptop.**

Echoboard holds only fictional data and connects to no outside service, so its demo login is a stand-in, not a protection.

## Scenario

Quillmere Homewares is a fictional online homewares shop. Without Echoboard, its feedback waits in a shared inbox until someone reads it, and nobody sees the trend.

- Sam Ortiz, Quillmere's developer, starts Echoboard with one command, which loads 50 fictional items spread over 6 weeks.
- Maya Chen, a customer experience analyst, signs in with the demo account and sees the items counted by theme and by sentiment, with a daily trend chart.
- Tom Okafor writes in the feedback form that he was charged twice and needs it fixed urgently. He rates it 1 out of 5, picks web as the channel and sees a confirmation.
- In the feedback worklist, Maya sees Tom's item labelled billing, negative and high urgency. Its action is "Escalate to a supervisor", with the reason "Negative billing feedback with high urgency goes to a supervisor."
- Maya opens the case list, which shows Tom's escalated case as new with no owner. She opens it, follows its link back to his message, assigns it to herself and moves it to in progress. The case view shows the status chevrons, the escalation and its reason.
- Lena Brandt writes that her order arrived early. Maya sees her item in the worklist, labelled delivery, positive and low urgency, with "Send a thank-you", no case, and the reason "Positive feedback gets a thank-you."
- From the left navigation, Maya returns to the dashboard and narrows it to the last 7 days. Billing and delivery each count one more item, and today's bar on the daily trend chart is up by 2.
- Sam opens the classifier's code and shows Maya the one place an AI language model would plug in.

```mermaid
flowchart LR
    T["Tom: double charge, urgent"] --> F["Feedback form"]
    L["Lena: early delivery, happy"] --> F
    F --> C["Classifier labels theme, sentiment and urgency"]
    C --> R["Action rules apply one action and its reason"]
    R -->|"Every item, with its action and reason"| W["Feedback worklist"]
    R -->|"Open a case or escalate only"| K["New case in the case list"]
    C --> D["Dashboard counts and trend"]
```

## Scope

### In Scope

- **S-1**: A customer leaves a message, their name and email, and optionally a rating from 1 to 5 and a channel (web, email, phone or chat) in a short web form, and sees a confirmation.
- **S-2**: Each new item is labelled automatically with a theme, a sentiment and an urgency, by one classifier behind a replaceable interface (KD-3).
- **S-3**: Each item gets one action, and a feedback worklist lists every item with its labels, action, plain-words reason and a link to any case it opened.
- **S-4**: An analyst lists the cases that actions open, with their status and owner, follows each back to its feedback, assigns it and changes its status.
- **S-5**: An analyst sees a dashboard of feedback counts by theme and by sentiment, and of feedback over time, for a chosen date range.
- **S-6**: Realistic, fictional feedback spread over several weeks loads with one command, including cases in all three statuses with owners.
- **S-7**: The analyst pages sit behind a login screen with one demo account.
- **S-8**: Analysts move through a familiar case-management workbench layout: a dark left navigation, the feedback worklist, a separate case list, and a three-column case view with a stage chevron bar for its status, its action and reason, and a utilities pane.

### Out of Scope

- A language-model classifier beside the rules: it needs a live API key (KD-3).
- Editing the action rules in the app: the rules are fixed (KD-7).
- Follow-up surveys when a case is resolved: Echoboard sends nothing to customers.
- Spotting new themes early from feedback no keyword matches: fixed rules cannot find a theme they do not name.
- Real sign-in beyond the demo login: the data is fictional (KD-5).
- Links to email, a customer records system or any existing case-management product: Echoboard runs on its own.
- Real customer data: every item is fictional.
- Several organizations in one app: one fictional company shows the whole flow.
- Running anywhere but a laptop: one machine shows the whole flow (KD-4).

## Approach

The classifier labels each item on arrival with keyword rules, reading the message and any rating, where a 1 or 2 points to negative (KD-3). It picks a theme (billing, delivery, product quality, support or website), a sentiment (positive, neutral or negative) and an urgency (low, medium or high), with a default of each kind when no keyword matches.

Action rules then give every item one action from its labels, applied at once, with no action as the fallback (KD-6, KD-7, KD-8). In the feedback worklist, the deciding rule's one-line, plain-words reason always shows beside the action (KD-2). "Open a case" creates a new case in the case list; "Escalate to a supervisor" creates one marked as escalated for a supervisor, a role the one demo account also plays; "Send a thank-you" is recorded on the item, and nothing is sent; "No action" records that no rule called for one. A case gets an owner once it is assigned, and has a status of new, in progress or resolved, shown as chevrons in the case view (KD-1).

The dashboard counts the stored items for the chosen dates. The login guards only the analyst pages, and the form stays open, with a small staff sign-in link to the login (KD-5). One command creates the data file and runs the seed items through the same classifier and rules as live feedback, then gives their cases a spread of statuses and owners, who are fictional staff names, not sign-in accounts.

Echoboard stores the names and email addresses customers type in, so it is for fictional data only; nothing leaves the laptop, and it changes no one's access to anything else.

## Key Decisions

- **KD-1**: Echoboard follows the layout, screen flow and interaction patterns of case-management workbenches (S-8). It is built from their public descriptions under Echoboard's own name and branding, and uses no other product's name, logos, icons or design assets.
  - Reason: people who know that style of tool find their way at once.
  - Turned down: a layout of Echoboard's own design, which people used to such workbenches would have to learn, or a pixel-level copy from another product's assets, which carries legal exposure.
  - Cost: public material can differ from an installation's configured screens.
- **KD-2**: Echoboard centres on each item's action and its reason, and keeps cases simple.
  - Reason: the reason is what lets a person check and trust an action.
  - Turned down: centring on a fuller case lifecycle, which shows less of the decisioning.
  - Cost: a case carries no deadlines, comments or history beyond its status and owner.
- **KD-3**: Keyword rules do the labelling, behind one classifier interface that a language model could take over with no other change to the app, though the seed's labels, its case mix and their tests assume the keyword classifier.
  - Reason: rules give the same answer every time and need no API key.
  - Turned down: a language-model classifier, which needs a live key and could fail while Echoboard is being shown.
  - Cost: rules miss sarcasm and mixed feelings, so some labels come out wrong, and the seed and demo messages are written for the rules to label as intended.
- **KD-4**: Echoboard is one web app that keeps its data in a local file and runs on one laptop.
  - Reason: a fresh copy runs the whole flow with no other service to start.
  - Turned down: a separate front end, back end and database server, which adds parts to set up and to fail.
  - Cost: it cannot be shared or hosted as it is.
- **KD-5**: Analysts sign in with one built-in demo account, and the feedback form needs no sign-in.
  - Reason: it shows the split between customers and staff without an account system.
  - Turned down: real accounts or single sign-on, which protect nothing more while the data is fictional.
  - Cost: the account's details are public with the code, so the login protects nothing.
- **KD-6**: Each item gets exactly one action.
  - Reason: one action with one reason is quick to read and to check.
  - Turned down: a ranked list of actions for each item, which gives the analyst a choice to make on every item.
  - Cost: a second action that also applies, such as a thank-you alongside an escalation, is never shown.
- **KD-7**: Fixed rules on the labels choose the action.
  - Reason: a fixed rule is predictable and is its own explanation.
  - Turned down: a model that scores actions and learns from outcomes, which needs a history Echoboard lacks and gives no plain reason.
  - Cost: changing a rule needs a code change, and the action rules read only the labels.
- **KD-8**: An action takes effect when the feedback arrives, so a case opens with no analyst step.
  - Reason: the case is already in the case list when an analyst looks.
  - Turned down: holding each action until an analyst accepts it, which adds a step before any case exists.
  - Cost: a wrong label can open an unneeded case, which the analyst resolves by hand.

## Related Designs

| Design | How it relates | Change needed there | Tracked in |
|---|---|---|---|
| None | No other design exists for Echoboard. | None | None |
