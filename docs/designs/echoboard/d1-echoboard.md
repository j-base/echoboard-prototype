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
- **Analysts work in a familiar case-management workbench layout and look, under Echoboard's own name and branding.**
- **When a case is resolved, Echoboard can send the customer a short follow-up survey, and a low score turns into a new case.** The send is simulated, with its link shown on the case, and the dashboard shows the results.
- **The whole app runs on one laptop.**

Echoboard holds only fictional data and connects to no outside service, so its demo login is a stand-in, not a protection.

## Scenario

Quillmere Homewares is a fictional online homewares shop. Without Echoboard, its feedback waits in a shared inbox until someone reads it, and nobody sees the trend.

- Sam Ortiz, Quillmere's developer, starts Echoboard with one command, which loads 50 fictional items spread over 6 weeks, with survey answers from earlier customers over the same weeks.
- Maya Chen, a customer experience analyst, signs in with the demo account and sees the items counted by theme and by sentiment, with a daily trend chart.
- Tom Okafor writes in the feedback form that he was charged twice and needs it fixed urgently. He rates it 1 out of 5, picks web as the channel and sees a confirmation.
- In the feedback worklist, Maya sees Tom's item labelled billing, negative and high urgency. Its action is "Escalate to a supervisor", with the reason "Negative billing feedback with high urgency goes to a supervisor."
- Maya opens the case list, which shows Tom's escalated case as new with no owner. She opens it, follows its link back to his message, assigns it to herself and moves it to in progress. The case view shows the status chevrons, the escalation and its reason.
- Lena Brandt writes that her order arrived early. Maya sees her item in the worklist, labelled delivery, positive and low urgency, with "Send a thank-you", no case, and the reason "Positive feedback gets a thank-you."
- From the left navigation, Maya returns to the dashboard and narrows it to the last 7 days. Billing and delivery each count one more item, and today's bar on the daily trend chart is up by 2.
- In Surveys, Maya sees the three stock surveys, recommend, satisfaction and ease, beside a custom survey, each with its responses and score. She builds a one-page custom survey, giving points to a single-choice question's options, and previews it.
- In Settings, Maya makes sure the follow-up survey is on, sending the recommend survey, with the default low scores.
- Once Tom's refund is through, Maya resolves his case. The case shows "Survey sent" with its link; nothing is emailed.
- Tom opens the link, scores 3 out of 10 and adds the comment "The refund took two weeks to come through." He sees a thank-you.
- A 3 is at or below the recommend survey's low score, so Tom's answer comes in as new feedback. The classifier reads billing from "refund", intake marks it negative from the low score, and the action rules open a new case, with the reason "Negative feedback needs a case so someone follows it up." Both cases show a survey response card with the score, DETRACTOR and the comment.
- Maya opens the recommend survey's responses and sees Tom's answer at the top, linked to the new case.
- On the dashboard, the customer satisfaction section counts Tom's answer as a detractor in the recommend survey's Net Promoter Score (NPS).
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
    K -->|"Resolved, follow-up survey on"| S["Survey sent, its link shown on the case"]
    S --> P["Tom scores 3 out of 10 on the survey page"]
    P -->|"At or below the low score"| N["New feedback: classifier labels it, intake marks it negative from the score"]
    N --> R
    P --> CS["Dashboard customer satisfaction"]
```

## Scope

### In Scope

- **S-1**: A customer leaves a message, their name and email, and optionally a rating from 1 to 5 and a channel (web, email, phone or chat) in a short web form, and sees a confirmation.
- **S-2**: Each new item is labelled automatically with a theme, a sentiment and an urgency, by one classifier behind a replaceable interface (KD-3).
- **S-3**: Each item gets one action, and a feedback worklist lists every item with its labels, action, plain-words reason and a link to any case it opened.
- **S-4**: An analyst lists the cases that actions open, with their status and owner, follows each back to its feedback, assigns it and changes its status.
- **S-5**: An analyst sees a dashboard of feedback counts by theme and by sentiment, and of feedback over time, for a chosen date range.
- **S-6**: Realistic, fictional feedback spread over several weeks loads with one command, including cases in all three statuses with owners, and survey sends and answers over the same weeks for the three stock surveys and a custom survey.
- **S-7**: The analyst pages sit behind a login screen with one demo account.
- **S-8**: Analysts move through a familiar case-management workbench layout: a dark left navigation that also reaches the surveys and the follow-up survey setting, the feedback worklist, a separate case list, and a three-column case view with a stage chevron bar for its status, its action and reason, and a utilities pane.
- **S-9**: An analyst turns on a follow-up survey sent when a case is resolved, picks the one survey to send, and sets, for each stock survey, the low score at or below which an answer opens a follow-up case (KD-9, KD-11).
- **S-10**: An analyst lists the surveys: three stock surveys, recommend (0 to 10), satisfaction (1 to 5) and ease (1 to 5), whose question wording can be edited but not their scales, and custom surveys. An analyst builds a custom one-page survey from questions of four answer types (rating scale, single choice, short answer and long answer), gives each single-choice option points, and previews it as a customer sees it (KD-9, KD-10).
- **S-11**: A case gets at most one survey send. When an analyst resolves a case with the follow-up survey on and none has been sent for it yet, a simulated send is recorded and its link shown on the case; nothing is emailed or texted (KD-13). A case a survey answer opened gets none.
- **S-12**: A customer opens the survey's link with no sign-in, answers its questions and an optional comment, and sees a thank-you. Each link takes one answer (KD-12).
- **S-13**: An analyst sees a customer satisfaction section on the dashboard for the chosen dates: the recommend survey's NPS with its gauge and trend, the satisfaction survey's customer satisfaction score (CSAT), the ease survey's customer effort score (CES), and the response count and response rate.
- **S-14**: A stock survey answer at or below its low score becomes a new feedback item. The unchanged classifier labels it; intake then sets its sentiment to negative from the low score, its urgency by the existing urgency rule and, when no theme keyword matched, its theme from the case the survey followed; and the unchanged action rules open a follow-up case. The follow-up item, its case and the case the survey followed show a survey response card with the score, its category, the comment and links between the cases (KD-11).
- **S-15**: An analyst lists each survey's responses, newest first, and opens each one to see every answer and the comment.
- **S-16**: Every Echoboard screen, the analyst pages, the login, the feedback form, the survey page and the not-found page alike, shares one look in the style of the workbenches KD-1 follows: one blue brand colour on a light page, the Open Sans font, rounded cards, pill-shaped buttons, upper-case word badges, a small icon tile beside each page title and a result count on each card that lists records; layout, wording and behaviour stay as they are (KD-14).

### Out of Scope

- A language-model classifier beside the rules: it needs a live API key (KD-3).
- Editing the action rules in the app: the rules are fixed (KD-7).
- Sending real email or text messages: a survey send is simulated (KD-13).
- Multi-page surveys, branching between questions, and score bands: one page of questions shows the whole flow.
- Drill-through from a dashboard chart, and survey results broken down by channel or theme: the section shows totals for the chosen dates.
- Translated surveys and scheduled sends: surveys are in one language and go when a case is resolved.
- Changing a stock survey's scale: the stock scales keep the industry scores comparable (KD-9).
- A pixel-level copy of another product's screens or assets: Echoboard takes the workbench look under its own name and branding (KD-1, KD-14).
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

Surveys follow resolved cases (KD-9 to KD-13). In the follow-up survey setting an analyst turns the follow-up survey on and picks the one survey to send: a stock survey, scored as the industry's NPS, CSAT or CES, or a custom survey, scored by the points of its chosen answers. When an analyst resolves a case with it on and none has been sent for that case yet, a send is recorded with its own random, one-use link, shown on the case; a case gets at most one. The link opens a public survey page beside the form, which shows only the survey, nothing of the case. A stock survey answer at or below its survey's low score comes in as new feedback the same way a form submission does. The unchanged classifier labels it; intake, the step that stores arriving feedback, then marks it negative from the low score and sets its urgency and theme as S-14 says; and the unchanged action rules open a follow-up case with their usual reason. A custom survey's answers open none. The dashboard's customer satisfaction section scores the answers for the chosen dates, with weeks of seeded history from the start.

Echoboard stores the names and email addresses customers type in, so it is for fictional data only; nothing leaves the laptop, a survey send included, and it changes no one's access to anything else.

## Key Decisions

- **KD-1**: Echoboard follows the layout, screen flow and interaction patterns of case-management workbenches (S-8). It is built from their public descriptions under Echoboard's own name and branding, and uses no other product's name, logos, icons or design assets.
  - Reason: people who know that style of tool find their way at once.
  - Turned down: a layout of Echoboard's own design, which people used to such workbenches would have to learn, or a pixel-level copy from another product's assets, which carries legal exposure.
  - Cost: public material can differ from an installation's configured screens.
- **KD-2**: Echoboard centres on each item's action and its reason, and keeps cases simple.
  - Reason: the reason is what lets a person check and trust an action.
  - Turned down: centring on a fuller case lifecycle, which shows less of the decisioning.
  - Cost: a case carries no deadlines, comments or history of its own beyond its status and owner; the survey response card shows the customer's answer.
- **KD-3**: Keyword rules do the labelling, behind one classifier interface that a language model could take over with no other change to the app, though the seed's labels, its case mix and their tests assume the keyword classifier.
  - Reason: rules give the same answer every time and need no API key.
  - Turned down: a language-model classifier, which needs a live key and could fail while Echoboard is being shown.
  - Cost: rules miss sarcasm and mixed feelings, so some labels come out wrong, and the seed and demo messages are written for the rules to label as intended.
- **KD-4**: Echoboard is one web app that keeps its data in a local file and runs on one laptop.
  - Reason: a fresh copy runs the whole flow with no other service to start.
  - Turned down: a separate front end, back end and database server, which adds parts to set up and to fail.
  - Cost: it cannot be shared or hosted as it is.
- **KD-5**: Analysts sign in with one built-in demo account, and the feedback form and the survey page need no sign-in.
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
- **KD-9**: One follow-up survey is sent at a time, and a stock survey's question wording can be edited but never its scale (S-9, S-10).
  - Reason: one active survey keeps the follow-up survey setting to a single choice, and fixed scales keep the recommend, satisfaction and ease scores comparable with the industry's NPS, CSAT and CES and with earlier answers.
  - Turned down: a different survey for each channel, which multiplies the setting for one resolve flow; stock scales an analyst can change, which breaks the standard scores.
  - Cost: every survey sent is the same survey, whatever the case's channel or theme.
- **KD-10**: The ease survey asks on a 1 to 5 scale, from very difficult to very easy (S-10).
  - Reason: it matches the satisfaction survey's five points, so the two charts read alike and the customer sees one style of scale.
  - Turned down: a 1 to 7 agreement scale, the other common form of the ease score.
  - Cost: ease scores do not compare directly with benchmarks taken on the 1 to 7 scale.
- **KD-11**: A low stock survey score becomes a feedback item that runs through the unchanged classifier and action rules, which open its follow-up case; between them, intake sets its sentiment, urgency and theme as S-14 says. The low score is set in the follow-up survey setting, by default 0 to 6 for recommend and 1 to 2 for satisfaction and ease (S-9, S-14).
  - Reason: the follow-up gets the same action, reason and case list as any complaint, and a low score opens a case even when the comment is polite.
  - Turned down: a separate follow-up queue, which analysts would watch beside the case list; also opening a case for middling recommend scores of 7 and 8 (0 to 8), which floods the case list.
  - Cost: a follow-up item counts in the theme and sentiment totals like any other feedback, a changed low score applies only to later answers, and a custom survey's answers never open a case.
- **KD-12**: Each send gets its own unguessable link that takes one answer, behind the form's checks that turn away requests from another site or address (S-12).
  - Reason: only the customer holding the link can answer, and only once, so scores cannot be stuffed.
  - Turned down: one shared link per survey, which lets anyone answer many times.
  - Cost: a link does not expire, so whoever holds it can answer once in the customer's place.
- **KD-13**: Sending is simulated: the send is recorded and its link shown on the case, and nothing is emailed or texted (S-11).
  - Reason: the whole flow runs on one laptop with no outside service (KD-4).
  - Turned down: real email, which needs an outside mail service and real addresses.
  - Cost: the presenter opens the link from the case in the customer's place.
- **KD-14**: Every Echoboard screen takes the look of the case-management workbenches KD-1 follows: one blue brand colour, the Open Sans font, pill-shaped buttons, upper-case word badges, a small icon tile beside each page title and a result count on each list card (S-16).
  - Reason: people who know such workbenches recognise the screens at once (KD-1).
  - Turned down: keeping the dark teal look, which looks like a different kind of tool; restyling only the survey screens, which gives one app two looks.
  - Cost: every screen changes look at once, so it is built last, after the surveys.

## Related Designs

| Design | How it relates | Change needed there | Tracked in |
|---|---|---|---|
| None | No other design exists for Echoboard. | None | None |
