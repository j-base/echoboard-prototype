# D2 - Echoboard

<!-- design-template: d2 v3. Keep this line. The design checks read it. -->

## Document Info

| | |
|-------|-------|
| **Author** | James Peek, Lightworks |
| **Status** | Approved |
| **D1** | [D1 - Echoboard](d1-echoboard.md) |

## Design

### The feedback item

A **feedback item** is one message from the feedback form. It holds what the customer wrote: the message, their name and email, and an optional rating from 1 to 5 and channel (web, email, phone or chat). It also has a number and the moment it arrived.

On arrival it gets three **labels**: a theme (billing, delivery, product quality, support or website), a sentiment (positive, neutral or negative) and an urgency (low, medium or high). Each label keeps its **evidence**: the words that set it, or a note that the rating or the label's **default** did.

It then gets one **action**, chosen by an **action rule** whose number it keeps, with that rule's **reason**, one line in plain words. Two actions open a **case**, follow-up work for an analyst: "Open a case" and "Escalate to a supervisor". The other two, "Send a thank-you" and "No action", are only recorded, and nothing is sent to the customer.

```mermaid
flowchart LR
    I["Feedback item"] --> W["What the customer wrote: message, name, email, rating, channel"]
    I --> L["Labels: theme, sentiment, urgency, each with its evidence"]
    I --> A["Action, with its rule and reason"]
    A -->|"Open a case or escalate"| C["Case: escalated or not, status, owner"]
    C -->|"Once assigned"| S["Owner from the staff list"]
```

- **FR-1**: An item MUST keep the labels, evidence, action, rule and reason it got on arrival, unchanged.
  - Reason: the worklist, the case and the dashboard then tell one story.
  - Turned down: working them out again each time a page shows them, which gives old items reasons they never had once a rule changes.
  - Cost: a wrong label stays wrong.
  - Covers: S-2, S-3

### The case

A case belongs to the item whose action opened it. Its **status** is **new** when it opens, **in progress** while someone works it, and **resolved** when the work is done. Once assigned it has an **owner**, a name from the **staff list** of four fictional staff: Maya Chen (who signs in with the demo account), Ravi Menon, Claire Dubois and Jonas Berg. A case has no deadlines, comments or history of its own (KD-2); the survey response card shows the customer's comment, which belongs to the response. An **escalated** case is one that "Escalate to a supervisor" opened, for the supervisor role the demo account also plays.

- **FR-2**: A case MUST belong to exactly one feedback item, the one whose action opened it.
  - Reason: every case leads back to a customer's words and its reason.
  - Turned down: letting analysts open cases by hand, which gives cases with no feedback or reason behind them.
  - Covers: S-4
- **FR-2a**: An item MUST have exactly one case when its action is "Open a case" or "Escalate to a supervisor", and none otherwise.
  - Reason: a second case would split one item's follow-up between two owners.
  - Covers: S-3, S-4
- **FR-3**: A case MUST carry an escalated marker exactly when "Escalate to a supervisor" opened it.
  - Reason: the case list and case view show which cases are for a supervisor.
  - Turned down: a separate page of escalated cases, a second screen for the one account that sees every case.
  - Covers: S-3, S-4
- **FR-3a**: Every case MUST start new with no owner, escalated or not.
  - Reason: an analyst picks each one up from the case list.
  - Turned down: assigning an escalated case straight to a supervisor, which needs a second account (KD-5).
  - Covers: S-4

A case gets at most one **send** ([The survey](#the-survey)), shown as "Survey sent": an analyst's resolve makes it while the follow-up survey is on and the case has none yet; a case a survey response opened gets none (FR-42). Once answered, the case shows a **survey response card** with the score, any category and the comment. A low stock survey score opens a **follow-up case**, which shows the same card, each case linking to the other.

- **FR-36**: A case MUST get at most one send, made when an analyst moves it into resolved from another status while the follow-up survey is on and the case has no send yet, saved together with that change or not at all; a change that leaves a resolved case resolved makes none, and a case a survey response opened gets none (FR-42).
  - Reason: the case shows one survey and one answer.
  - Turned down: a send at every resolve, which asks the customer again after a reopen.
  - Covers: S-11

### The survey

A **survey** is one page of questions a customer answers after their case is resolved. Echoboard has three **stock surveys**, each one question on a fixed scale: recommend (0 to 10), satisfaction (1 to 5) and ease (1 to 5). An analyst may reword a stock survey's question, never its scale (KD-9, KD-10). An analyst also builds **custom surveys** from questions of four **answer types**: rating scale, single choice, short answer and long answer. Each single-choice option carries **points**. Every survey page ends with one optional comment.

The **follow-up survey setting** turns sending on or off and names the one survey to send. It also holds each stock survey's **low score**, at or below which a response opens a follow-up case (KD-11).

A send records the survey a resolved case's customer gets, through a **link** that takes one response. Nothing is emailed (KD-12, KD-13). A **response** holds the answers, the comment, when it arrived and its score. A low stock survey score becomes a **follow-up item**, a feedback item like any other, whose action opens the follow-up case.

```mermaid
flowchart LR
    St["Follow-up survey setting: on or off, low scores"] -->|"Names the survey to send"| Sv["Survey: stock or custom"]
    Sv --> Q["Questions, each with its answer type, options with points"]
    C["Resolved case"] --> Se["Send, with its link"]
    Se --> R["Response: answers, comment, score"]
    R -->|"Stock survey, at or below its low score"| I["Follow-up item and its case"]
```

- **FR-37**: Echoboard MUST score responses as the table says, rounding as the line under it says.
  - Reason: recommend, satisfaction and ease then read as the industry's NPS, CSAT and CES, which analysts already know.
  - Turned down: one average for every survey, which matches none of those scores; points for a custom survey's rating-scale and text answers, which mix a scale with points an analyst set.
  - Covers: S-10, S-13

| Survey | One response's score | Its category | The score of many responses |
|---|---|---|---|
| Recommend | The answer, 0 to 10 | Detractor 0 to 6, passive 7 or 8, promoter 9 or 10 | NPS: promoters less detractors, divided by all responses, times 100, a whole number from -100 to 100 |
| Satisfaction | The answer, 1 to 5 | The answer's label | CSAT: the percentage of responses scoring 4 or 5, a whole number |
| Ease | The answer, 1 to 5 | The answer's label | CES: the average answer, to one decimal |
| Custom | The sum of the points of its chosen single-choice options, 0 when it has no single-choice question | None; its points show instead | The average score, to one decimal |

Every figure rounds to the nearest, halves away from zero. The NPS rounds once, to a whole number. Each shown percentage, the CSAT and the response rate round the same way on their own. The CES and the custom average round to one decimal. The NPS change is the difference of the two NPS values as shown.

### Terms from other designs

None.

### The core rule

Every feedback item gets one label of each kind from the classifier, then exactly one action from the first action rule its labels match (KD-6, KD-7). The action takes effect as the item is saved (KD-8), and its reason shows beside it wherever it shows. A label no keyword sets takes its default, and the last action rule matches anything, so no item lacks labels, an action or a reason. A follow-up item is the one exception: intake makes its sentiment negative from the survey score, its urgency medium unless an urgency keyword matched, and its theme that of the case its survey followed when no theme keyword matched.

### Worked example

At Quillmere Homewares, Echoboard holds the 50 seed items, and Maya Chen is logged in. Tom Okafor submits "I was charged twice for my order and need it fixed urgently", rated 1, channel web. Lena Brandt submits "My order arrived early. Thank you!" with neither. Once Tom's refund is through, Maya resolves his case, with the follow-up survey on and sending the recommend survey. Tom scores 3 out of 10 and comments "The refund took two weeks to come through."

| Ref | Entity | State |
|---|---|---|
| 1 | Tom's item | Billing from "charged", negative from the rating, high from "urgently". Rule 1: "Escalate to a supervisor" |
| 2 | Tom's case | Escalated, new, no owner, until Maya assigns it to herself and moves it to in progress, then resolves it |
| 3 | Lena's item | Delivery from "arrived", positive from "thank you", low. Rule 5: "Send a thank-you", no case |
| 4 | Tom's send | Made as Maya resolves his case, waiting, then answered with his 3, a detractor |
| 5 | Tom's follow-up item | Billing from "refund", negative from the survey score, medium as no urgency keyword matched. Rule 3: "Open a case", and its follow-up case opens, new with no owner |

### Lifecycle

A feedback item has no states (FR-1). A case moves between new, in progress and resolved, shown in the case view as a stage chevron bar.

```mermaid
stateDiagram-v2
    state "New" as N
    state "In progress" as P
    state "Resolved" as R
    [*] --> N: an action opens the case
    N --> P: work starts
    P --> R: work done
    N --> R: not needed
    R --> P: reopened
    P --> N: moved back
    R --> N: moved back
```

- **FR-4**: An analyst MUST be able to move a case from any status to either of the other two.
  - Reason: an unneeded case is resolved straight from new (KD-8), and a mistaken resolve is undone.
  - Turned down: forward moves only, which blocks both.
  - Covers: S-4

A send is **waiting** until its one response is saved, then **answered** for good (SR-14).

```mermaid
stateDiagram-v2
    state "Waiting" as W
    state "Answered" as A
    [*] --> W: a resolve with the follow-up survey on, the case with no send yet
    W --> A: its response is saved
```

### How it fits together

The form and the seed loader hand feedback to **intake**, which runs the classifier and the action rules and saves the result in the data file. The analyst pages read and change that file, behind the login. Resolving a case there makes its one send, while the follow-up survey is on and the case has none yet (FR-36); a case a survey response opened gets none (FR-42). The survey page hands each response to intake, which turns a low score into a follow-up item through the same classifier and action rules. The seed loader writes its survey history straight to the file.

```mermaid
flowchart LR
    F["Feedback form, public"] --> In["Intake"]
    SP["Survey page, public"] --> In
    Sd["Seed loader"] --> In
    In --> Cl["Classifier"]
    In --> AR["Action rules"]
    In --> D[("Data file")]
    Sd -->|"Survey history"| D
    Lg["Login"] --> Pg["Analyst pages"]
    Pg -->|"Changes, and a send on resolve"| D
```

### Taking in feedback

A customer submits the form. Intake checks the fields, gets the labels from the classifier and the action from the action rules, then saves the item, with a case when the action opens one. The customer sees a confirmation.

```mermaid
sequenceDiagram
    participant Cu as Customer
    participant In as Intake
    participant Cl as Classifier
    participant AR as Action rules
    participant D as Data file
    Cu->>In: Message, name, email, optional rating and channel
    In->>Cl: Message and rating
    Cl-->>In: Three labels, each with its evidence
    In->>AR: Three labels
    AR-->>In: Action, rule number and reason
    In->>D: Save the item, and a case if the action opens one
    In-->>Cu: Confirmation
```

| ID | Given | When | Then | Rules |
|---|---|---|---|---|
| E-1 | The form is open | Tom submits his message, rated 1, channel web | Billing, negative and high. Rule 1 escalates, and an escalated case opens, new with no owner. Tom sees a confirmation with none of this | FR-2, FR-3, FR-3a, FR-5, FR-6, FR-7, FR-17, SR-1 |
| E-2 | The form is open | Lena submits her message with no rating | Delivery, positive and low. Rule 5 gives "Send a thank-you", and no case opens | FR-5, FR-7 |
| E-3 | The form is open | A customer writes "Just saying hello." with no rating | No keyword matches, so support, neutral and low. Rule 6 gives "No action" | FR-5, FR-7 |
| E-4 | The form is open | A customer writes "Lovely sofa, shame about the price.", rated 2 | Billing from "price". The rating makes the sentiment negative whatever "lovely" says, so urgency is medium. Rule 3 opens a case | FR-5, FR-6, FR-7 |
| E-5 | The form is open | A customer writes "Delivered on Tuesday.", rated 5 | Delivery, and the rating turns neutral into positive. Rule 5 gives "Send a thank-you" | FR-5, FR-6a, FR-7 |
| E-6 | The form is open | Tom submits with an empty message | The form refuses it, and nothing is saved | FR-12, FR-13 |
| E-7 | Tom sees his confirmation | He refreshes the page | No second item is saved | FR-18 |
| E-24 | The form is open | A customer writes "My parcel is late and I am furious. I need it urgently." | Delivery, negative and high. Rule 2 opens a case, not escalated | FR-2a, FR-3, FR-5, FR-7 |
| E-25 | The form is open | A customer writes "I need to change my delivery address urgently." | Delivery, neutral and high. Rule 4 opens a case | FR-5, FR-7 |
| E-26 | The form is open | A customer writes "The chocolate tin arrived with the wrong price." | Billing, as "price" ties with "arrived" and billing comes first, because "late" inside "chocolate" does not count (counted, delivery would win). Negative from "wrong", so medium. Rule 3 opens a case | FR-5, FR-7, FR-14 |
| E-27 | The form is open | Tom gives his email as "tom@example" | The form refuses it, and nothing is saved | FR-12, FR-13 |
| E-28 | The form is open | Tom double-clicks submit | One item is saved, and he sees one confirmation | FR-18a, FR-18b |
| E-32 | Tom's form was saved, and the same form shows again | He types a different message and submits | The form says it was already sent and keeps his message, and nothing is saved; he submits again, and it is saved once | FR-18a, FR-18c |

- **FR-5**: The classifier MUST set each label as its row in the first table says, using only the keywords in the second.
  - Reason: the seed and demo messages are written for these rules (KD-3).
  - Turned down: an "other" theme for unmatched messages, outside the five themes, or a weighted score, which gives the evidence no single word to show.
  - Cost: an unmatched message counts as support on the dashboard.
  - Covers: S-2

| Label | From the keywords | Default |
|---|---|---|
| Theme | The theme with most matches, a tie going to the earliest of billing, delivery, product quality, website, support | Support |
| Sentiment | Positive or negative, whichever matches more | Neutral, also on a tie |
| Urgency | High when an urgency keyword matches | Medium when the sentiment, after the rating, is negative, and low otherwise |

| List | Keywords |
|---|---|
| Billing | charged, overcharged, refund, price, invoice, payment, paid |
| Delivery | delivery, delivered, arrived, late, parcel, courier, tracking |
| Product quality | broken, faulty, damaged, cracked, defective, quality, stopped working |
| Website | website, site, checkout, basket, login, password, page |
| Support | support, help, helpline, customer service, reply, staff, contact |
| Positive | thank you, thanks, lovely, great, love, excellent, happy |
| Negative | disappointed, terrible, awful, furious, angry, unhappy, poor, wrong |
| High urgency | urgent, urgently, immediately, asap, as soon as possible, right away, emergency |

- **FR-6**: A rating of 1 or 2 MUST make the sentiment negative, whatever the words say.
  - Reason: a low rating is the plainest sign of an unhappy customer, and catches the polite or sarcastic complaint the keywords miss (KD-3).
  - Turned down: the words alone, which leaves such a complaint without a case.
  - Covers: S-2
- **FR-6a**: A rating of 4 or 5 MUST make the sentiment positive when no sentiment keyword matched.
  - Reason: a customer who rates 4 or 5 without telling words is pleased, and gets a thank-you.
  - Turned down: letting a high rating override negative words or break a tie, which gives a complaint rated high by mistake a thank-you.
  - Covers: S-2
- **FR-7**: The action rules MUST give each item the action, number and reason of the first row its labels match.
  - Reason: anyone can check an action against one row, and the last row leaves no item without one.
  - Turned down: escalating every urgent complaint, which sends delivery and website ones to a supervisor who adds nothing to them.
  - Covers: S-3

| Rule | Sentiment | Urgency | Theme | Action | Reason shown |
|---|---|---|---|---|---|
| 1 | Negative | High | Billing | Escalate to a supervisor | Negative billing feedback with high urgency goes to a supervisor. |
| 2 | Negative | High | Any | Open a case | Negative feedback with high urgency needs a case. |
| 3 | Negative | Any | Any | Open a case | Negative feedback needs a case so someone follows it up. |
| 4 | Neutral | High | Any | Open a case | Urgent feedback needs a case even when it is not a complaint. |
| 5 | Positive | Any | Any | Send a thank-you | Positive feedback gets a thank-you. |
| 6 | Any | Any | Any | No action | No rule called for an action, so the feedback is only counted. |

### Answering a survey

The survey page shows a link's survey, or only the thank-you once it is answered. Intake saves each response. For a stock survey scored at or below its low score, it also makes a follow-up item: the classifier labels the comment; intake makes the sentiment negative, the urgency medium unless an urgency keyword matched, and the theme the case's when no theme keyword matched; and the action rules act as for any item. Intake asks the classifier before it saves anything, then records the response against its send before it saves the follow-up item and its case (FR-44).

```mermaid
sequenceDiagram
    participant Cu as Customer
    participant SP as Survey page
    participant In as Intake
    participant Cl as Classifier
    participant AR as Action rules
    participant D as Data file
    Cu->>SP: Opens the link
    SP-->>Cu: The survey, or the thank-you once answered
    Cu->>SP: Answers and an optional comment
    SP->>In: The response and its link
    In->>D: Read the link's send and its survey's low score
    opt A stock survey scored at or below its low score
        In->>Cl: The comment, or the fixed line, with no rating
        Cl-->>In: Three labels, each with its evidence
        Note over In: Negative from the score, medium urgency unless an urgency keyword matched, and the case's theme when no theme keyword matched
        In->>AR: Three labels
        AR-->>In: Action, rule number and reason
    end
    In->>D: In one transaction, record the response against its send, then save any follow-up item and its case
    SP-->>Cu: Thank-you
```

| ID | Given | When | Then | Rules |
|---|---|---|---|---|
| E-34 | Tom's recommend link is waiting | He scores 3, commenting "The refund took two weeks to come through." | A follow-up item with his details reads billing from "refund", negative from "survey score 3", medium as no urgency keyword matched; rule 3 opens its case. Tom sees only the thank-you | FR-37, FR-38, FR-43, FR-43b, FR-43c, FR-44, SR-11 |
| E-35 | Tom's link is answered | He opens it again, or submits from an older tab | Only the thank-you shows, and nothing saves | FR-44a, SR-14 |
| E-36 | A link is waiting | Two answers to it arrive together | One response saves, with at most one follow-up case | FR-44, SR-14 |
| E-37 | No send has the link's token | Someone opens it, or sends an answer to it | The usual not-found page shows, and nothing saves | SR-13a |
| E-38 | A recommend link and a custom survey's link are waiting | One customer scores 7, the other picks options worth -5 | Both responses save, passive and -5, and no case opens | FR-37, FR-43 |
| E-39 | A delivery case's satisfaction link is waiting | The customer scores 2 with no comment | The follow-up item reads "Scored 2 out of 5 on the satisfaction survey, with no comment.", delivery from that case's theme; rule 3 opens its case | FR-38a, FR-43a |
| E-40 | A recommend link is waiting | The customer submits no score | The page asks for one, and nothing saves | FR-44b |
| E-41 | The classifier answers with a label outside its set | The customer submits a low score | The generic error of FR-44c appears, nothing saves, and the link still waits | FR-34, FR-44c, SR-11 |

- **FR-38**: Intake MUST make a follow-up item's sentiment negative, with the evidence "survey score N", after the classifier answers.
  - Reason: a low score is the customer's verdict, as a form rating of 1 or 2 is (FR-6), where a polite comment would leave it without a case.
  - Turned down: handing the score to the classifier as the rating, which changes its contract (FR-32) and has no place for 0 to 10.
  - Covers: S-14
- **FR-38a**: When no theme keyword matched, intake MUST give a follow-up item the theme of the case its survey followed, with the evidence "theme of case N".
  - Reason: a score with no comment still follows a known complaint.
  - Turned down: the support default, which files a refund's follow-up away from its case's theme.
  - Covers: S-14

### Analyst screens

After the login, the analyst works in the **workbench**, the case-management layout of KD-1. The worklist opens an item, the case list opens a case, and an item and its case link to each other. **Explain**, open by default, shows the detail behind an action's reason.

```mermaid
flowchart LR
    Lg["Login"] --> Da["Dashboard"]
    Da <--> W["Feedback worklist"]
    Da <--> CL["Case list"]
    W --> IV["Feedback item view"]
    CL --> CV["Case view"]
    IV <--> CV
```

| ID | Given | When | Then | Rules |
|---|---|---|---|---|
| E-8 | Maya is logged out | She logs in with the demo account | The dashboard opens on all dates, showing the 50 seed items by theme, by sentiment and on the daily trend chart | FR-8, FR-19, FR-23 |
| E-9 | Tom's and Lena's items have arrived | Maya opens the feedback worklist | Lena's row, then Tom's, head the list, each with its labels, action and reason in view, and Tom's row links to his case | FR-8, FR-9, FR-11 |
| E-10 | Tom's item view is open | Maya reads Explain, open by default | It shows rule 1 and the labels it read, with "charged", the rating 1 and "urgently" as the evidence | FR-10 |
| E-11 | Tom's case is new with no owner | Maya opens the case list | Tom's case heads it, marked escalated, new and with no owner | FR-3, FR-3a, FR-8, FR-20 |
| E-12 | Tom's case view is open | Maya assigns it to herself, then moves it to in progress | The owner reads Maya Chen, and the chevron bar marks in progress as current | FR-4, FR-15, FR-16, FR-21 |
| E-13 | Tom's case view is open | Maya follows its link to the feedback | Tom's item view opens on his message | FR-8, FR-8b |
| E-14 | Earlier today, before Tom and Lena wrote, Maya viewed the last 7 days | She opens the dashboard from the left navigation and picks the last 7 days again | Billing and delivery each count one more item than she saw, and today's bar on the daily trend chart is 2 higher | FR-8a, FR-22, FR-22a, FR-23a |
| E-29 | A seed case is new with no owner | Maya resolves it, then reopens it to in progress | It reads resolved, then in progress, and still has no owner | FR-4, FR-16 |
| E-33 | Tom's case view is open with no person chosen | Maya presses Assign | The view asks her to choose a person first, and the case still has no owner | FR-15 |
| E-42 | Maya is logged in | She opens Surveys | The three stock surveys, recommend ACTIVE, and the seed's custom survey, each with responses and score | FR-8, FR-8a, FR-45 |
| E-43 | The surveys list is open | Maya builds a survey with points on a single choice's options, and previews it | The preview saves nothing; saved, it lists as Custom, INACTIVE | FR-40, FR-40b, FR-45 |
| E-44 | A custom survey has a send | Maya edits it and the recommend survey | Only question and option wording can change | FR-39, FR-39a, FR-40a |
| E-45 | Maya opens Settings | She looks at the follow-up survey | On, sending recommend, with low scores 6, 2 and 2 | FR-41, FR-50 |
| E-46 | Tom's case is in progress | Maya resolves it, then reopens and resolves it again | "Survey sent" shows the time, Tom's email, the link with Copy, and waiting; the second resolve sends nothing | FR-8b, FR-36, FR-42a |
| E-47 | Tom has scored 3 | Maya opens both his cases, then the follow-up item's Explain | Each card shows 3 out of 10, DETRACTOR, his comment and a link to the other case; Explain shows "survey score 3" | FR-8b, FR-10, FR-38, FR-45 |
| E-48 | Tom's follow-up case is open | Maya resolves it | No send is made | FR-42 |
| E-49 | A recommend link is waiting | Maya makes satisfaction the survey to send and sets the recommend low score to 4; the customer scores 5 | The page shows recommend, and no case opens | FR-41a, FR-41b |
| E-50 | Tom has scored 3 | Maya opens the recommend survey's responses | Tom's heads the list, DETRACTOR, linked to the follow-up case | FR-45, FR-46 |
| E-51 | Maya is viewing the last 7 days | Tom's response arrives, and she looks again | One more detractor; the NPS, its change, the rate and the trend's last point move. On all dates the NPS shows no change figure, though the counts still move | FR-37, FR-47, FR-47a, FR-47b, FR-47c, FR-48 |
| E-54 | Maya is logged in | She opens the dashboard, then a waiting survey link | The dashboard shows the dark slate navigation with Dashboard as a blue-tinted pill, white cards, and the theme bars and daily trend chart in blue; the survey page shows the same type, a white card and a blue pill Submit | FR-51 |

- **FR-8**: Echoboard MUST offer the analyst the screens in the table, each showing what its row lists.
  - Reason: these are the screens a person who knows such workbenches expects (KD-1).
  - Turned down: items and cases in drawers over the lists, which drops the three-column case view (S-8).
  - Covers: S-3, S-4, S-5, S-8, S-9, S-10, S-13, S-15

| Screen | Shows |
|---|---|
| Dashboard | For the chosen dates: the item count, counts for all five themes and all three sentiments, at zero when none, the daily trend chart, and the customer satisfaction section |
| Feedback worklist | Every item: its arrival, the customer's name, the start of the message, the labels, the action, its reason, and a link to any case |
| Feedback item view | Its number and arrival, the message, the customer's name and email, the rating, channel, labels, action and reason, a link to any case, Explain (FR-10), and a follow-up item's survey response card |
| Case list | Every case: its number, theme, escalated marker, status, owner, and its item's arrival |
| Case view | The three columns of FR-8b |
| Surveys list | Every survey: its name, type, questions, responses, score, and whether it is the survey to send |
| Survey editor | One survey's questions, each with its answer type and any options and points, and a preview |
| Responses list | One survey's responses, each opening on every answer and the comment |
| Follow-up survey setting | Whether a survey is sent on resolve, the survey to send, and the three low scores |
| Not found | That nothing is at its address: no item, case or survey with its number, no response with its number in that survey (a response number from another survey included), each an analyst page behind the login, and no send with its survey link, which shows the same page signed in or not |

- **FR-8a**: Every analyst screen MUST show a dark left navigation to Dashboard, Feedback, Cases, Surveys, Settings (which opens the follow-up survey setting) and Sign out.
  - Reason: any screen is then one click away (KD-1).
  - Covers: S-8
- **FR-8b**: The case view MUST hold three columns: left, the case summary (number, status, owner, escalated marker, customer, labels); centre, the stage chevron bar, the action and its reason, the message, any "Survey sent" line, and the assign and status controls; right, the utilities pane (the item link, any survey response card, and Explain's detail). On a window narrower than about 1360px, the utilities pane moves under the summary, so the centre column keeps room to read (between about 1000px and 1150px it is still narrow); narrower than about 1000px, the three stack in one column: the summary, then the centre column, then the utilities pane.
  - Reason: each kind of work then has its own place (KD-1).
  - Covers: S-8, S-11, S-14
- **FR-9**: Every screen that shows an action MUST show its reason beside it, with no click needed.
  - Reason: the reason is what lets an analyst check and trust the action (KD-2).
  - Turned down: the reason only behind Explain, as such workbenches often keep it, which hides what Echoboard centres on.
  - Covers: S-3
- **FR-10**: The item and case views MUST offer Explain, showing the action's rule, the labels it read and each label's evidence.
  - Reason: a wrong label then shows the word that misled the classifier.
  - Turned down: no Explain, which leaves a wrong label with no visible cause.
  - Covers: S-2, S-3
- **FR-11**: The worklist MUST list items newest first, the higher item number first when two arrived at the same moment.
  - Reason: a new item, such as Lena's, shows where the analyst looks first.
  - Turned down: the usual urgency order, which puts a new item of low urgency below every older urgent one.
  - Covers: S-3

### Who may do what

| Role | Holds | Why it exists |
|---|---|---|
| Customer | The feedback form and its confirmation, with no login, and a small staff sign-in link to the login. The survey page and its thank-you for a link they hold | Anyone can leave feedback or answer a survey they were sent (KD-5) |
| Analyst | Every other page and change, the survey screens and setting included, after logging in with the demo account, behind SR-6 and SR-7 | Works the feedback, cases and surveys, and plays the supervisor |

- **SR-1**: The confirmation MUST NOT show the item's labels, action or reason.
  - Reason: they are the analysts' view of the feedback, not a reply.
  - Turned down: showing the action, which could tell a customer their complaint got no case.
  - Covers: S-1
- **SR-2**: Echoboard MUST accept connections only from the laptop it runs on.
  - Reason: with the login details public, anyone on the same network could otherwise log in.
  - Turned down: listening on every network address, which lets a phone show the form but opens the analyst pages to a shared network.
- **SR-11**: The survey page and its thank-you MUST NOT show, or send to the browser, anything of the case, its item or any follow-up case, apart from the generic error of FR-44c, the same whatever the score.
  - Reason: the link holder sees only the survey, as with the form's confirmation (SR-1), and every score gets the same thank-you. A classifier that answers late would make a low score's thank-you come later; the keyword classifier answers at once, so this is noted, not guarded.
  - Turned down: a thank-you that names the follow-up case, which tells the customer how their score was handled.
  - Covers: S-12

### Threats

The login guards nothing real: its details are public with the code, the data is fictional, and Echoboard runs only on one laptop.

| Threat | Answered by |
|---|---|
| Anyone with the code logs in | SR-3, an accepted gap |
| Someone on the same network opens the analyst pages | SR-2 |
| A web page open on the laptop points another site's name at it and reads the analyst pages | SR-10 |
| Markup in a message runs as a script on an analyst page | SR-5 |
| A change sent straight to the server skips the login | SR-6, SR-7 |
| A real name or email typed in stays on the laptop | SR-4, an accepted gap |
| Someone guesses a survey link and answers in the customer's place | SR-13, SR-13a |
| A customer answers again and again to stuff a score | SR-14 |
| A web page open on the laptop posts answers to a survey link | SR-10 |
| Markup in a survey comment or answer runs on an analyst page | SR-5 |
| The survey page tells a customer how their case or score was handled | SR-11 |
| Someone other than the customer answers a link they hold | SR-12, an accepted gap |

- **SR-3**: The demo account's user name and password MAY be public with the code.
  - Reason: an accepted gap, since the login only shows the split between customers and staff (KD-5).
  - Turned down: personal accounts with protected passwords, the account system KD-5 turned down.
- **SR-4**: The form MAY keep whatever name and email a customer types.
  - Reason: an accepted gap. No check tells a real address from a made-up one, and nothing leaves the laptop.
  - Turned down: a notice asking for made-up details, which breaks the customer's view in a live demo.
- **SR-12**: A survey link MAY take its one response at any time, with no expiry.
  - Reason: an accepted gap. The data is fictional and stays on the laptop, and the presenter answers in the customer's place (KD-13).
  - Turned down: links that expire after some days, which a demo rehearsed the week before would find dead.

### Environment settings

Three, all optional: `ECHOBOARD_DB_PATH` names the data file (`.data/echoboard.db` when unset), which keeps the end-to-end tests' file apart from the presenter's (NFR-4), `PORT` sets the port (3000 when unset), and `ECHOBOARD_DIST_DIR` names the build folder (`.next` when unset), which the end-to-end run sets so it never overwrites the presenter's build. The demo account (user name `analyst`, password `echoboard-demo`, never shown on the login page), the staff list, the keywords and the action rules are fixed in the code. The follow-up survey setting is kept in the data file and changed on its screen (FR-41), not in the environment.

### Targets

Echoboard serves one presenter on one laptop: about 50 seed items plus the few a demo adds, and their survey history.

| ID | Target | Reason |
|---|---|---|
| NFR-1 | Every page SHOULD show within 1 second with up to 500 items and 5,000 survey responses, apart from its first visit after a start | A demo moves at the pace of talk. 500 is ten times the seed, 5,000 responses is ten for each of those items, and development mode builds each page on its first visit |

## Specification

### Components

| Component | What it does |
|---|---|
| Feedback form | Takes a submission and shows the confirmation |
| Survey page | Shows a link's survey, takes its one response and shows the thank-you |
| Intake | Checks a submission, runs the classifier and action rules, and saves the item with any case. Saves a survey response, with any follow-up item and case |
| Closed loop step | In intake, after the classifier: makes a follow-up item's sentiment negative, its urgency medium unless an urgency keyword matched, and its theme the case's when no theme keyword matched (FR-38, FR-38a, FR-43c) |
| Classifier | Labels a message and rating, with evidence. The keyword classifier is the one built |
| Action rules | Turn three labels into an action, its rule number and its reason |
| Login | Checks the demo account, and starts and ends sessions |
| Analyst pages | The workbench screens and the case changes |
| Send on resolve | Part of an analyst's change of a case's status into resolved from another status, never the seed loader's: makes the case's one send while the follow-up survey is on and the case has no send yet, never for a case a survey response opened (FR-36, FR-42), saved together with that change or not at all |
| Survey screens | The surveys list, survey editor, responses and the follow-up survey setting |
| Satisfaction section | The dashboard's scores, charts and counts of survey responses for the chosen dates |
| Seed loader | Creates and seeds the data file when it is missing, and publishes it only once its seeding finishes. Writes the survey history |
| Data file | Holds the items, the cases, the surveys, sends and responses, and the follow-up survey setting |

The look of FR-51 adds no component: the analyst pages and the public pages, the form, the survey page and the login, each take it.

### Rules for the feedback item

- **FR-12**: The form MUST accept each field only as its row allows.
  - Reason: 2,000 UTF-16 units fits a long complaint, where no cap lets one paste swamp the worklist, and 254 is the longest valid email.
  - Covers: S-1

| Field | Needed | Accepted |
|---|---|---|
| Message | Yes | 1 to 2,000 UTF-16 units (most emoji count as two, a flag four), ignoring white space at either end; the browser stops typing at 2,000, white space included |
| Name | Yes | 1 to 100 UTF-16 units (most emoji count as two, a flag four), ignoring white space at either end |
| Email | Yes | Up to 254 UTF-16 units, ignoring white space at either end: some text, one @, then a domain with a dot |
| Rating | No | A whole number from 1 to 5 |
| Channel | No | web, email, phone or chat, ignoring case |

- **FR-13**: A refused submission MUST save nothing.
  - Reason: half an item would show in the worklist without labels or an action.
  - Covers: S-1
- **FR-14**: The classifier MUST match keywords as whole words or phrases, ignoring case and treating each punctuation mark as a space between words.
  - Reason: matching inside words reads "late" in "chocolate" as a delivery complaint.
  - From: FR-5
  - Covers: S-2
- **FR-14a**: A label MUST count each distinct keyword once however often it repeats, and a matched phrase once, never again for its own words.
  - Reason: a word repeated for emphasis would otherwise outweigh the rest.
  - From: FR-5
  - Covers: S-2

### Rules for the case

- **FR-15**: Assigning a case MUST set its owner to a name from the staff list.
  - Reason: free text would split one person's cases across spellings.
  - Covers: S-4
- **FR-16**: A change to a case's status or owner MUST leave the other as it was.
  - Reason: the seed's resolved cases keep their owners, and assigning stays a step apart from starting work.
  - Covers: S-4

### Rules for the survey

The examples for these rules are under [Analyst screens](#analyst-screens) and [Answering a survey](#answering-a-survey). The data file keeps these records, a follow-up item linked from its response, since an item never changes once saved (FR-1).

| Record | Holds | Links |
|---|---|---|
| Survey | Number, name, type (a stock survey's or custom), last change | Its questions, in order |
| Question | Text, answer type, and a rating scale's range | Its options, in order, for a single choice |
| Option | Text, points | |
| Follow-up survey setting | On or off, the survey to send, the three low scores | One only |
| Send | Number, sent time, customer's name and email, channel (none when the item has none), link token (none on a seeded send, FR-49a) | One survey; at most one case, and a case at most one send |
| Response | Number, arrival time, score, comment | One send, which takes at most one response; any follow-up item |
| Answer | The rating or the text | One response and one question; for a single choice, the chosen option itself, so rewording the option keeps its answers |

- **FR-39**: The stock surveys MUST start with the wording and scales in the table.
  - Reason: these are the industry's usual NPS, CSAT and CES questions and scales.
  - Covers: S-10

| Survey | Question | Scale and labels |
|---|---|---|
| Recommend | On a scale of zero to ten, how likely are you to recommend us to a friend or colleague? | 0 to 10, 0 "Not at all likely", 10 "Extremely likely" |
| Satisfaction | How would you rate your satisfaction with our service? | 1 Very unsatisfied, 2 Unsatisfied, 3 Neutral, 4 Satisfied, 5 Very satisfied |
| Ease | How easy was it for you to solve your issue? | 1 Very difficult, 2 Difficult, 3 Neither, 4 Easy, 5 Very easy |

- **FR-39a**: An analyst MUST be able to change a stock survey's question wording and nothing else of it.
  - Reason: a changed scale would break the standard scores and the meaning of earlier responses.
  - From: KD-9
  - Covers: S-10
- **FR-40**: The survey editor MUST accept each field only as its row allows.
  - Reason: 20 questions fill one page, and 300 units fits a long question without letting one paste swamp it.
  - Covers: S-10

| Field | Accepted |
|---|---|
| Survey name | 1 to 100 UTF-16 units, ignoring white space at either end |
| Questions | 1 to 20, on one page |
| Question and option text | 1 to 300 UTF-16 units each, ignoring white space at either end |
| Answer type | Rating scale 0 to 10 or 1 to 5, either shown as its numbers alone, with no end labels (only a stock survey has them, FR-39), single choice, short answer or long answer |
| Options | 2 to 10 for each single choice |
| Points | A whole number from -100 to 100 for each option |

- **FR-40a**: A custom survey that has a send MUST refuse any change other than to its question and option wording.
  - Reason: earlier responses keep their meaning, where a copy of the survey for each change adds versions to every screen.
  - Covers: S-10
- **FR-40b**: Preview MUST show the survey as a customer sees it and save nothing.
  - Reason: an analyst checks the page before sending it, without a test send.
  - Covers: S-10
- **FR-41**: The follow-up survey setting MUST accept each field only as its row allows.
  - Reason: each low score sits on its own survey's scale.
  - From: KD-9, KD-11
  - Covers: S-9

| Field | Accepted | Default |
|---|---|---|
| Send a survey when a case is resolved | On or off | On in a fresh seed, off in a migrated data file (FR-50, FR-50a) |
| Survey to send | Any one survey, needed when the setting is on | The recommend survey |
| Recommend low score | A whole number from 0 to 10 | 6 |
| Satisfaction low score | A whole number from 1 to 5 | 2 |
| Ease low score | A whole number from 1 to 5 | 2 |

Turning sending off keeps the survey to send and the low scores, and answers to waiting links still use those low scores.

- **FR-41a**: A response MUST be judged against the low score in force when its answer reaches intake, the moment that is its arrival time, so a changed low score applies only to responses that arrive after it is saved.
  - Reason: a response and any follow-up case it opened stay as they were.
  - From: KD-11
  - Covers: S-9, S-14
- **FR-41b**: A send MUST keep the survey it was made with, whatever survey the setting names later.
  - Reason: a waiting link would otherwise change its questions.
  - Covers: S-9, S-11
- **FR-42**: A case that a survey response opened MUST get no send.
  - Reason: a survey about a survey answer asks the unhappy customer again, and could open case after case.
  - Covers: S-11
- **FR-42a**: A send MUST keep the name, email and channel of the item behind its case.
  - Reason: the case shows where the survey went, and the responses list who answered.
  - Covers: S-11, S-15

### Saving a submission

The examples for these rules are under [Taking in feedback](#taking-in-feedback).

- **FR-17**: Intake MUST save an item and any case its action opens together, or neither.
  - Reason: a failure halfway leaves an escalated item whose case link leads nowhere.
  - From: KD-8
  - Covers: S-3
- **FR-18**: Refreshing or going back to the confirmation MUST NOT submit the feedback again.
  - Reason: a resent form adds a second item and case in front of the audience.
  - Covers: S-1
- **FR-18a**: One submission MUST save at most one item, however many times it is sent.
  - Reason: a double click while the classifier answers late (FR-33) would save it twice.
  - Covers: S-1
- **FR-18b**: Once the page has loaded, the form MUST ignore further submits until its confirmation or a refusal shows.
  - Reason: a button that still works invites a second click; a click before the page has loaded still saves one item (FR-18a).
  - Covers: S-1
- **FR-18c**: A submission sent again with any detail changed from its saved item MUST be refused with a notice and never confirmed, keeping what was typed, so that sending it again saves it once as new feedback.
  - Reason: a form shown again after its first send would otherwise thank the customer and drop the new message.
  - Covers: S-1

### Saving a survey response

The examples for these rules are under [Answering a survey](#answering-a-survey).

- **FR-43**: A response MUST open a follow-up item exactly when its survey is a stock survey and its score is at or below that survey's low score.
  - Reason: a custom survey's points have no standard meaning to compare with a low score.
  - From: KD-11
  - Covers: S-14
- **FR-43a**: A follow-up item's message MUST be the comment, or, with no comment, the line "Scored N out of M on the {survey} survey, with no comment.", where N is the score, M the top of its scale and {survey} recommend, satisfaction or ease. A comment that is empty once white space at either end is ignored counts as no comment.
  - Reason: every item needs a message, and a line such as "Scored 3 out of 10 on the recommend survey, with no comment." tells the analyst what the customer gave.
  - Covers: S-14
- **FR-43b**: A follow-up item MUST take the name, email and channel of the item behind the case its survey followed, with no rating.
  - Reason: the survey page asks for none, and a survey score is no form rating.
  - Covers: S-14
- **FR-43c**: A follow-up item's urgency MUST be high when an urgency keyword matched, and otherwise medium, keeping the evidence "default".
  - Reason: the urgency rule (FR-5) reads the sentiment after intake makes it negative, where the classifier saw a neutral comment.
  - From: FR-38
  - Covers: S-14
- **FR-44**: Intake MUST save a response and any follow-up item and case together, or none of them. It first reads the link and its survey's low score, and asks the classifier when a follow-up item is needed. Then, in one transaction, it records the response against its send, which takes only one, and only after that saves the follow-up item, as a submission of its own, and its case. A send already answered by then saves nothing, and its answer gets the thank-you (FR-44a).
  - Reason: a failure halfway leaves a low score with no case, or a case whose card leads nowhere.
  - From: FR-17
  - Covers: S-12, S-14
- **FR-44a**: Any answer sent to an answered link, a link answered while the classifier worked on this answer included, MUST show the thank-you and save nothing, whatever the answer holds.
  - Reason: a refresh or a second tab is not a second response (SR-14).
  - Covers: S-12
- **FR-44b**: The survey page MUST accept each answer only as its row allows, saving nothing when it refuses one.
  - Reason: a score is what the survey asks for, and the caps keep one paste from swamping the responses.
  - Covers: S-12

| Answer | Needed | Accepted |
|---|---|---|
| Rating scale | Yes | One whole number on its scale |
| Single choice | Yes | One of its options |
| Short answer | No | Up to 300 UTF-16 units, ignoring white space at either end |
| Long answer | No | Up to 2,000 UTF-16 units, ignoring white space at either end |
| Comment | No | Up to 2,000 UTF-16 units, counted as FR-12 counts a message |

- **FR-44c**: A save of a response that fails for a reason no other rule names, intake refusing its follow-up item (FR-34) or the data file failing to write, MUST save nothing and show one generic error, "Your answer could not be saved. Please try again.", leaving its link waiting. A lost race or an answered link still gets the thank-you (FR-44, FR-44a), a refused answer still asks again (FR-44b), and an unknown link still gets the not-found page (SR-13a).
  - Reason: the customer can submit again, where a thank-you would drop the answer.
  - Covers: S-12, S-14

### Working the screens

The examples for these rules are under [Analyst screens](#analyst-screens).

- **FR-19**: A successful login MUST open the dashboard.
  - Reason: the D1's scenario starts there, where the worklist would need an extra click.
  - Covers: S-5, S-7
- **FR-20**: The case list MUST list cases newest first, the higher case number first when two opened at the same moment.
  - Reason: a new case, such as Tom's, shows at the top, as in the worklist.
  - From: FR-11
  - Covers: S-4
- **FR-21**: The case view's stage chevron bar MUST mark the case's current status.
  - Reason: an analyst sees at a glance how far the case has come.
  - From: KD-1
  - Covers: S-8
- **FR-21a**: Every page MUST show Echoboard's own name and no other product's name, logo, icon or design asset.
  - Reason: a borrowed mark would present Echoboard as another product.
  - From: KD-1
  - Covers: S-8
  - Checked by: reading the screens and the app's image and icon files.
- **FR-51**: Every page MUST take the look in the table: the form, the login, the not-found page and the survey page as well as the analyst screens.
  - Reason: a person who knows such workbenches recognises the screens at once (KD-1).
  - Turned down: the look on the survey screens alone, which gives one app two looks.
  - From: KD-14, KD-1
  - Covers: S-16
  - Checked by: reading the screens, and reading the font files and the code that loads them. The existing tests still pass unchanged, other than one that pins a colour or a style.

| Part | The look |
|---|---|
| Colour | Echoboard's own colour values: one blue brand colour for links, primary buttons, the current navigation item, focus rings and charts, a darker blue on hover, a pale blue tint for the selected settings group and a chosen rating or choice; a light grey-blue page background; white cards. Each text colour has a contrast of 4.5:1 or more on its background |
| Type | Open Sans at 14px as the base size, regular, semibold and bold; titles and the big scores keep their larger sizes. The app serves the three weights from font files it holds, committed in the repo or bundled from an installed package when it builds, so neither building nor running fetches a font from an outside service, as nothing leaves the laptop |
| Left navigation | Dark slate, its current item a rounded blue-tinted pill, in place of today's dark teal; Sign out styled as a navigation item |
| Buttons | Pill-shaped, at least 32px high; the primary one filled blue, the others outlined in blue |
| Cards | Rounded corners and a soft shadow; a card title with a muted count beside it ("N results", "1 result" for one) where the card lists records. The worklist card is titled "Feedback items" and the case list card "Cases"; the Feedback page title keeps its "· N items" note |
| Page titles | A small blue square tile with a white icon beside each analyst page title, the icon its section's navigation icon; the public pages take none |
| Badges | Words shown in upper case by style alone, the words in the page unchanged, on a tinted fill: green for done or good (resolved, positive, promoter, ACTIVE), red for urgent or bad (escalated, negative, high, detractor), orange for warning (medium, in progress), purple for pending (new), grey for neutral (neutral, low, passive, themes, INACTIVE). A satisfaction or ease answer label is red at 1 and 2, grey at 3, and green at 4 and 5. Colour is never the only signal: the word always shows |
| Stage chevron bar | The current stage filled brand blue with white bold text, earlier stages green with a tick, later stages grey; the stage words unchanged |
| Tables | Semibold headers on a light grey band, striped rows |
| Charts | The theme bars, the daily trend chart and the NPS trend line in the brand blue; the satisfaction section's five red to dark green colours unchanged |

The look changes no layout, text, address or behaviour: only colour, type and shape, and the small additions: the page title tiles, the two card titles, the result counts and the stage bar's ticks. Every other rule holds. It comes after every survey part, so the surveys never wait on it; until then the survey screens take the app's look before it.

- **FR-45**: Each survey screen and part MUST lay out as its row says.
  - Reason: a person who knows such workbenches expects these layouts.
  - From: KD-1
  - Covers: S-8, S-9, S-10, S-12, S-13, S-14, S-15

| Screen or part | Layout |
|---|---|
| Follow-up survey setting | A split view. On the left, setting groups, each a bold title over a grey one-line subtitle, the selected one shaded; the only group is "Follow-up survey / Send a survey when a case is resolved". On the right, a white card "Follow-up survey": the checkbox, then, once ticked, the required "Survey to send" dropdown and the three low scores, each "open a follow-up case at or below". Save at the top right |
| Surveys list | A page title with a small icon tile, and "Create survey" as the main button at the top right. A card "Surveys" with a muted "N results", and columns Name, Type (Recommend, Satisfaction, Ease or Custom), Questions, Responses (a link to the responses list), Score (NPS, CSAT %, CES or average points, a dash with no responses), Status as an upper-case badge (ACTIVE for the survey to send while the follow-up survey is on, INACTIVE otherwise), and Updated. The stock surveys list first, then custom surveys by number |
| Survey editor | The name, then the question rows, each numbered 1-1, 1-2 and on, with its text and a grey pill at the right naming its answer type. An "Add question" menu of the answer types, a points field by each single-choice option, and "Preview" and Save at the top right. A question or option can be removed until the survey has a send. A stock survey, or a custom survey with a send, shows the same rows with only its wording open |
| Survey page | One card: each question, a rating scale as a row of large buttons (0 to 10 in one row on a wide window, wrapping on a narrow one), with a stock survey's end labels from FR-39 under the row and a custom survey's numbers alone, a single choice as full-width stacked choices, then the comment box "Anything else you would like to tell us?" and Submit. Then "Thank you for your feedback." |
| Responses list | A card "Responses" with "N results", and columns Response number, Customer, Score, Category as a badge (PROMOTER green, PASSIVE grey, DETRACTOR red, as FR-51's badges; the answer's label for satisfaction and ease; blank for custom), Channel, Submitted, and Follow-up case |
| One response | Every question with its answer, then the comment |
| "Survey sent" line | When it was sent, the email, the link with a Copy button, and waiting or answered |
| Survey response card | The score with its scale, or a custom survey's points; the category badge, with none for a custom survey; the comment, the survey name, when it arrived, and links to the case the survey followed and any follow-up case, other than the case it is shown on |
| Customer satisfaction section | Under the existing sections, a grey upper-case band "CUSTOMER SATISFACTION", then the cards below, each score card linking to its survey's responses |
| NPS headline | The NPS as a big number with its change and an up or down arrow, no arrow for a change of 0, then promoter, passive and detractor rows with counts and percentages in dark green, grey and red, over a three-colour bar of the three |
| NPS gauge | A semicircle from -100 to 100 with ticks at -50, 0 and 50, five equal bands red, orange, yellow, light green and dark green, a needle and the value |
| Satisfaction and ease cards | The CSAT % or CES average as the headline over a column chart of five bars in the same red to dark green order, the y-axis "# of survey responses", the x-axis "Customer satisfaction score" or "Customer ease of interaction score", each bar labelled with its scale word (FR-39) |
| Responses and rate | The response count and the response rate, both over every survey. The count is responses that arrived in the range, which can differ from the sends behind the rate |
| NPS trend | A line with one point for each week of the range that has recommend responses, skipping any week without |

The five red to dark green chart colours, and the headline rows' dark green, grey and red, are the satisfaction section's own. The badges' colours follow FR-51.

- **FR-46**: The responses list MUST list responses newest first, the higher response number first when two arrived at the same moment.
  - Reason: a new response, such as Tom's, shows at the top, as in the worklist.
  - From: FR-11
  - Covers: S-15

The dashboard counts items by the day they arrived.

- **FR-22**: The dashboard MUST count an item when its arrival day is in the chosen range, both ends included.
  - Reason: the counts and the daily trend chart then agree, where a case's dates would not.
  - Covers: S-5
- **FR-22a**: The dashboard MUST read arrival days in the laptop's time zone.
  - Reason: universal time puts evening feedback on tomorrow's bar, so today's would not rise in an evening demo.
  - Covers: S-5
- **FR-22b**: The daily trend chart MUST show every day in the range, at zero on a day with no items, and mark today's bar as a day still under way.
  - Reason: skipping empty days draws a chart that hides them, and today's bar, still filling, would read as a drop.
  - Covers: S-5
- **FR-23**: The dashboard MUST open on every day from the first item's arrival to today.
  - Reason: the analyst first sees all 50 seed items, where a 30-day default hides the oldest.
  - Covers: S-5
- **FR-23a**: The date control MUST offer the last 7 days (today and the 6 local days before it), the last 30 days (today and the 29 before it), all dates, and chosen from and to dates.
  - Reason: narrowing to the last 7 days takes one step.
  - Covers: S-5
- **FR-24**: The date control MUST refuse a from date after the to date.
  - Reason: a reversed range shows empty counts that look like lost data.
  - Covers: S-5
- **FR-24a**: The date control MUST refuse chosen from and to dates that do not exist or are more than 366 days apart, and any range it does not offer, with an error and no counts.
  - Reason: chosen dates have no other bound, so their daily trend chart would have none, where the all-dates range starts at the first item's arrival.
  - Covers: S-5

The customer satisfaction section counts responses by the day they arrived, in the same range.

- **FR-47**: The customer satisfaction section MUST count a response when the local day it arrived is in the chosen range, both ends included.
  - Reason: the section and the counts above it then cover the same days.
  - From: FR-22, FR-22a
  - Covers: S-13
- **FR-47a**: The NPS headline MUST show its change from the period of the same length just before the range, with none for all dates or when either period has no recommend responses.
  - Reason: all dates has no period before it, and a change from nothing would read as a swing.
  - Covers: S-13
- **FR-47b**: The response rate MUST be the share of the sends made in the range that have a response, as a whole percentage.
  - Reason: counting responses against sends from other days would let the rate pass 100%.
  - Covers: S-13
- **FR-47c**: The NPS trend MUST show one point for each 7 local days of the range, counted from its first day, the last one shorter when the range runs out; a 7-day stretch with no recommend responses has no point, and the line skips it.
  - Reason: a daily NPS on few responses jumps about.
  - Covers: S-13
- **FR-47d**: A score or chart with no responses behind it, or a response rate with no sends, MUST show a dash or "No responses yet", never a zero; sends with no response give a rate of 0%.
  - Reason: an NPS of 0 or a CSAT of 0% is a real result, which an empty range has not earned.
  - Covers: S-13

### Loading the demo data

When the data file is missing, the seed loader seeds a new one, publishing it only once the seed is finished, and loads the demo items through intake, so their labels, actions and cases come from the live rules. It then moves some cases on, so every status shows. Last, it writes the survey history: sends that stand for earlier contacts, each with a fictional customer, and their responses. FR-28 covers the survey records as it covers the items and cases.

| ID | Given | When | Then | Rules |
|---|---|---|---|---|
| E-15 | There is no data file | Sam runs the start command | The first page shows only once 50 items are in, spread over the 42 days before the start, with every theme, sentiment, urgency and action, and cases in every status | NFR-2, FR-25, FR-26, FR-27, FR-27a, FR-30 |
| E-16 | The data file holds the seed and Tom's and Lena's items | Sam stops and starts the app | Both items are still there, and nothing loads twice | FR-28 |
| E-17 | Sam deletes the data file | He starts the app again | The same items, labels, case states, owners and survey history load, dated back from the new start | FR-25, FR-29 |
| E-52 | There is no data file | Sam runs the start command | Survey history for the stock surveys and a custom survey spans the 42 days, NPS +20 to +40 and higher lately. No case has a send | FR-48, FR-48a, FR-48b, FR-49, FR-49a |
| E-53 | A data file from before surveys | Sam starts the app | It gains the stock surveys and the follow-up survey, off, with no history; the cards show "No responses yet" | FR-28, FR-47d, FR-50a |

- **FR-25**: The seed loader MUST load 50 fictional items through intake, spread over the 42 days before the start.
  - Reason: the dashboard needs weeks of history, and intake gives the seed the live rules' labels and cases.
  - Covers: S-6
- **FR-25a**: Every seed message MUST read as a customer might write it about its theme.
  - Reason: an audience trusts labels on real-sounding messages, where test strings look staged.
  - Covers: S-6
  - Checked by: reading the seed.
- **FR-26**: The seed MUST hold every theme, sentiment, urgency and action at least once.
  - Reason: each value shows before the demo adds anything.
  - Covers: S-6
- **FR-27**: The seed loader MUST leave at least 2 cases in each status.
  - Reason: the case list then looks like work under way.
  - Covers: S-6
- **FR-27a**: The seed loader MUST give an owner to each case it leaves in progress or resolved.
  - Reason: work under way or done has someone behind it.
  - Covers: S-6
- **FR-28**: A start that finds a fully seeded data file MUST keep its data and load nothing beyond what its migrations add, bringing it up to the latest migration, and MUST refuse, keeping its data, one whose migration fails, whose rows point at missing rows, or whose item guards (FR-1) are gone after it.
  - Reason: the demo's own items survive a restart.
  - Covers: S-6
- **FR-28a**: A start MUST publish a new data file only once its seeding has finished, and MUST refuse, leaving it as it is, a file at the data path that holds no finished seed.
  - Reason: a first start stopped partway then leaves no file, so the next start seeds afresh, while a file the seed loader did not finish may hold data it must not delete.
  - Covers: S-6
- **FR-29**: Every fresh seed MUST give the same items, labels, case states, case owners and survey history, with dates moved to the new start.
  - Reason: the presenter rehearses on the data the audience sees, where a random sample changes the counts.
  - Covers: S-6
- **FR-48**: A fresh seed MUST add sends and responses for the three stock surveys and one custom survey, over the same 42 days and none before the first item's day, with a recommend response in every 7 local days in a row of the 42.
  - Reason: the satisfaction section has history from the start, inside the all-dates range (FR-23), and the period just before a 7-day or 30-day range inside the seed holds recommend responses, so the NPS change shows (E-51).
  - Covers: S-6
- **FR-48a**: The seed's survey history MUST give a response rate between 30% and 40% and an NPS between +20 and +40 over all dates.
  - Reason: the figures look like a real service's, and leave the gauge room both ways.
  - Covers: S-6
- **FR-48b**: The seed's NPS over the last 30 days MUST be higher than over the 30 days before them.
  - Reason: the NPS headline's change then shows on its own before the demo adds anything.
  - Covers: S-6
- **FR-49**: The seed loader MUST make no send for any case, and no follow-up item from any response.
  - Reason: the 50 items and their cases stay as FR-25 to FR-29 set them, and the closed loop shows live.
  - Covers: S-6
- **FR-49a**: A seeded send MUST carry no link.
  - Reason: a link fixed by the seed (FR-29) would be public with the code, and a low answer to it would have no case to follow.
  - Covers: S-6
- **FR-50**: A fresh seed MUST turn the follow-up survey on, sending the recommend survey, with the default low scores.
  - Reason: resolving a case in the demo shows a send at once.
  - Covers: S-6, S-9
- **FR-50a**: The migration that adds the survey records MUST also add the three stock surveys and the follow-up survey setting, turned off, and no survey history, so a start that brings a data file from before surveys up to date gains them; a fresh seed then turns the setting on (FR-50).
  - Reason: a presenter's own data gains surveys, but no sends or history it never had.
  - Covers: S-6
- **FR-30**: The app MUST finish seeding before it serves any page.
  - Reason: seeding on the first request could run twice when two requests arrive together, loading 100 items.
  - Covers: S-6

### Interfaces

- **FR-31**: Echoboard MUST offer the pages and changes in the table, each to the role it names.
  - Reason: the end-to-end tests and the demo open these addresses, so moving one changes this design.
  - Covers: S-1, S-3, S-4, S-5, S-7, S-9, S-10, S-12, S-15

| Page or change | Address | Who |
|---|---|---|
| Feedback form and confirmation | `/` | Anyone |
| Login | `/login` | Anyone |
| Dashboard | `/dashboard` | Analyst |
| Feedback worklist and item view | `/feedback`, `/feedback/{number}` | Analyst |
| Case list and case view, with assign and change status, a resolve making any send | `/cases`, `/cases/{number}` | Analyst |
| Surveys list | `/surveys` | Analyst |
| Survey editor and its preview | `/surveys/new`, `/surveys/{number}` | Analyst |
| Responses list and one response | `/surveys/{number}/responses`, `/surveys/{number}/responses/{response number}` | Analyst |
| Follow-up survey setting | `/settings/surveys` | Analyst |
| Survey page, its answer and the thank-you | `/survey/{token}` | Anyone holding the link |
| Sign out | Any analyst page | Analyst |

- **FR-32**: The classifier MUST meet the contract in the table: the message and rating in, the three labels and their evidence out.
  - Reason: a language model takes the keyword classifier's place by meeting this contract alone.
  - From: KD-3
  - Covers: S-2

| Direction | Part | Values |
|---|---|---|
| In | Message and rating | As FR-12 accepts them |
| Out | Theme, sentiment and urgency | One value each, from the sets in [The feedback item](#the-feedback-item) |
| Out | Evidence | For each label: the matched keywords, or "rating N" whenever the rating rule applied, or "default" |

The table describes the classifier's answer. A follow-up item's evidence can also read "survey score N" or "theme of case N", kinds the classifier never returns, which intake adds after it answers (FR-38, FR-38a). Explain shows them like the others (FR-10), and FR-34 still applies to the classifier's answer.

- **FR-33**: Intake MUST work with a classifier whose answer arrives some time after it is asked.
  - Reason: a language model behind a remote service answers late, and a contract built on instant answers would need its callers changed.
  - From: KD-3
  - Covers: S-2
- **FR-34**: Intake MUST refuse a submission when the classifier answers with a label outside its set.
  - Reason: a language model could, and the action rules and dashboard know only these values.
  - Covers: S-2
- **FR-35**: The app MUST choose its classifier in one place in the code.
  - Reason: swapping in a language model then changes that place and the new classifier only, though the seed's labels, case mix (FR-26 to FR-27a) and its tests assume the keyword classifier.
  - From: KD-3
  - Covers: S-2
  - Checked by: reading the code, since no automated test can show where a choice is made.

### Security

| ID | Given | When | Then | Rules |
|---|---|---|---|---|
| E-18 | No one is logged in | Someone opens `/cases` or `/surveys` | The login page opens instead | SR-6 |
| E-19 | No one is logged in | A change to Tom's case or the follow-up survey setting reaches the server with no page loaded | It is refused, and nothing changes | SR-6 |
| E-20 | A customer's message or survey comment holds a script tag | Maya opens the worklist, then the item or the response | The tag shows as typed text, and nothing runs | SR-5 |
| E-21 | Maya is logged in | She signs out, then opens `/feedback` with her old session cookie | The login page opens | SR-8 |
| E-22 | Someone has made up a session cookie | They open `/dashboard` | The login page opens | SR-7 |
| E-23 | Echoboard is running | A phone on the same network opens its address | No connection is made | SR-2 |
| E-30 | No one is logged in | Someone signs in as `analyst` with a wrong password | The login page shows an error, and no session starts | SR-9 |
| E-31 | Echoboard is running | A web page in the laptop's browser opens it under another site's name pointed at the laptop | Only a wrong-address notice shows: no form, survey page, login or analyst page, and any change sent that way, a survey answer included, is refused | SR-10 |

- **SR-5**: Every page MUST show customer-typed text as text, never as markup.
  - Reason: a message holding a script would otherwise run in the analyst's browser.
- **SR-6**: The server MUST check the session on every analyst page and every analyst change.
  - Reason: a check made only as pages load leaves the changes open to direct requests.
- **SR-7**: The server MUST accept only a session it started at a successful login.
  - Reason: a made-up session value would open the analyst pages without the password.
  - From: KD-5
- **SR-8**: Signing out MUST end the session for every later request.
  - Reason: an old session cookie would otherwise still open the analyst pages.
  - From: KD-5
- **SR-9**: A login with a wrong user name or password MUST stay on the login page with an error and start no session.
  - Reason: a mistyped detail shows at once, and a guess opens nothing.
  - From: KD-5
  - Covers: S-7
- **SR-10**: Every page and every change MUST refuse a request addressed to any name but `127.0.0.1` or `localhost`, or one with an `Origin` header that names neither (a hidden `null` included). Every change MUST also refuse a request with no `Origin` header. Each refuses before it reads a session, a form, a survey link or the data.
  - Reason: a web page open on the laptop can point a name it controls at the laptop's own address, and its scripts could then log in with the public details (SR-3) and read the analyst pages. A browser sends an `Origin` header on every change (`null` where it hides the page), so a change with none did not come from a page in a browser; a page load sends none, so a page goes by the address alone.
  - From: SR-2
- **SR-13**: Each send's link MUST carry a token of at least 128 random bits from a cryptographic source.
  - Reason: a short or predictable token lets someone find a waiting link and answer in the customer's place.
  - From: KD-12
  - Covers: S-12
  - Checked by: reading the code for the random source, beside a test of the token's length.
- **SR-13a**: An unknown survey link, opened or answered, MUST show the not-found page that any unknown address shows, signed in or not, and an answer sent to it MUST save nothing.
  - Reason: someone trying links then learns nothing about surveys or sends.
  - From: KD-12
  - Covers: S-12
- **SR-14**: A survey link MUST take at most one response, however often or however close together answers to it arrive.
  - Reason: a second answer would count twice in the scores, and two racing answers would otherwise both save. A response is recorded against its send before any follow-up item or case is saved (FR-44), so a losing answer leaves nothing behind.
  - From: KD-12
  - Covers: S-12

### Operations

- **NFR-2**: Running `npm install && npm run dev` on a fresh copy MUST start the app with its demo data.
  - Reason: one command runs the whole flow, with no other service to start.
  - From: KD-4
  - Covers: S-6
- **NFR-3**: Running `npm test` MUST run the unit tests.
  - Reason: one known command checks the classifier, the rules and the seed on any copy.
  - From: KD-4
- **NFR-3a**: Running `npm run test:e2e` MUST run the end-to-end tests.
  - Reason: one known command plays the form and the screens in a real browser.
  - From: KD-4
- **NFR-4**: The end-to-end tests MUST use a data file of their own, never the presenter's.
  - Reason: tests would otherwise add items to the demo's data, and the demo's items would upset the tests' counts.
  - Covers: S-6

### Dependencies

| Design | What this feature relies on |
|---|---|
| None | No other design exists for Echoboard |

Echoboard is one Next.js app in TypeScript, with its data file in SQLite through Drizzle, Vitest for unit tests and Playwright for end-to-end tests.
