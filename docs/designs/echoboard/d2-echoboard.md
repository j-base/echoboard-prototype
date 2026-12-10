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

A case belongs to the item whose action opened it. Its **status** is **new** when it opens, **in progress** while someone works it, and **resolved** when the work is done. Once assigned it has an **owner**, a name from the **staff list** of four fictional staff: Maya Chen (who signs in with the demo account), Ravi Menon, Claire Dubois and Jonas Berg. A case has no deadlines, comments or history (KD-2). An **escalated** case is one that "Escalate to a supervisor" opened, for the supervisor role the demo account also plays.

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

### Terms from other designs

None.

### The core rule

Every feedback item gets one label of each kind from the classifier, then exactly one action from the first action rule its labels match (KD-6, KD-7). The action takes effect as the item is saved (KD-8), and its reason shows beside it wherever it shows. A label no keyword sets takes its default, and the last action rule matches anything, so no item lacks labels, an action or a reason.

### Worked example

At Quillmere Homewares, Echoboard holds the 50 seed items, and Maya Chen is logged in. Tom Okafor submits "I was charged twice for my order and need it fixed urgently", rated 1, channel web. Lena Brandt submits "My order arrived early. Thank you!" with neither.

| Ref | Entity | State |
|---|---|---|
| 1 | Tom's item | Billing from "charged", negative from the rating, high from "urgently". Rule 1: "Escalate to a supervisor" |
| 2 | Tom's case | Escalated, new, no owner, until Maya assigns it to herself and moves it to in progress |
| 3 | Lena's item | Delivery from "arrived", positive from "thank you", low. Rule 5: "Send a thank-you", no case |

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

### How it fits together

The form and the seed loader hand feedback to **intake**, which runs the classifier and the action rules and saves the result in the data file. The analyst pages read and change that file, behind the login.

```mermaid
flowchart LR
    F["Feedback form, public"] --> In["Intake"]
    Sd["Seed loader"] --> In
    In --> Cl["Classifier"]
    In --> AR["Action rules"]
    In --> D[("Data file")]
    Lg["Login"] --> Pg["Analyst pages"]
    Pg --> D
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

- **FR-8**: Echoboard MUST offer the analyst the screens in the table, each showing what its row lists.
  - Reason: these are the screens a person who knows such workbenches expects (KD-1).
  - Turned down: items and cases in drawers over the lists, which drops the three-column case view (S-8).
  - Covers: S-3, S-4, S-5, S-8

| Screen | Shows |
|---|---|
| Dashboard | For the chosen dates: the item count, counts for all five themes and all three sentiments, at zero when none, and the daily trend chart |
| Feedback worklist | Every item: its arrival, the customer's name, the start of the message, the labels, the action, its reason, and a link to any case |
| Feedback item view | Its number and arrival, the message, the customer's name and email, the rating, channel, labels, action and reason, a link to any case, and Explain (FR-10) |
| Case list | Every case: its number, theme, escalated marker, status, owner, and its item's arrival |
| Case view | The three columns of FR-8b |
| Not found | That no item or case has the number in its address |

- **FR-8a**: Every analyst screen MUST show a dark left navigation to Dashboard, Feedback, Cases and Sign out.
  - Reason: any screen is then one click away (KD-1).
  - Covers: S-8
- **FR-8b**: The case view MUST hold three columns: left, the case summary (number, status, owner, escalated marker, customer, labels); centre, the stage chevron bar, the action and its reason, the message, and the assign and status controls; right, the utilities pane (the item link and Explain's detail). On a window narrower than about 1360px, the utilities pane moves under the summary, so the centre column keeps room to read (between about 1000px and 1150px it is still narrow); narrower than about 1000px, the three stack in one column: the summary, then the centre column, then the utilities pane.
  - Reason: each kind of work then has its own place (KD-1).
  - Covers: S-8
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
| Customer | The feedback form and its confirmation, with no login, and a small staff sign-in link to the login | Anyone can leave feedback (KD-5) |
| Analyst | Every other page and change, after logging in with the demo account | Works the feedback and cases, and plays the supervisor |

- **SR-1**: The confirmation MUST NOT show the item's labels, action or reason.
  - Reason: they are the analysts' view of the feedback, not a reply.
  - Turned down: showing the action, which could tell a customer their complaint got no case.
  - Covers: S-1
- **SR-2**: Echoboard MUST accept connections only from the laptop it runs on.
  - Reason: with the login details public, anyone on the same network could otherwise log in.
  - Turned down: listening on every network address, which lets a phone show the form but opens the analyst pages to a shared network.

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

- **SR-3**: The demo account's user name and password MAY be public with the code.
  - Reason: an accepted gap, since the login only shows the split between customers and staff (KD-5).
  - Turned down: personal accounts with protected passwords, the account system KD-5 turned down.
- **SR-4**: The form MAY keep whatever name and email a customer types.
  - Reason: an accepted gap. No check tells a real address from a made-up one, and nothing leaves the laptop.
  - Turned down: a notice asking for made-up details, which breaks the customer's view in a live demo.

### Settings

Three, all optional: `ECHOBOARD_DB_PATH` names the data file (`.data/echoboard.db` when unset), which keeps the end-to-end tests' file apart from the presenter's (NFR-4), `PORT` sets the port (3000 when unset), and `ECHOBOARD_DIST_DIR` names the build folder (`.next` when unset), which the end-to-end run sets so it never overwrites the presenter's build. The demo account (user name `analyst`, password `echoboard-demo`, never shown on the login page), the staff list, the keywords and the action rules are fixed in the code.

### Targets

Echoboard serves one presenter on one laptop: about 50 seed items plus the few a demo adds.

| ID | Target | Reason |
|---|---|---|
| NFR-1 | Every page SHOULD show within 1 second with up to 500 items, apart from its first visit after a start | A demo moves at the pace of talk. 500 is ten times the seed, and development mode builds each page on its first visit |

## Specification

### Components

| Component | What it does |
|---|---|
| Feedback form | Takes a submission and shows the confirmation |
| Intake | Checks a submission, runs the classifier and action rules, and saves the item with any case |
| Classifier | Labels a message and rating, with evidence. The keyword classifier is the one built |
| Action rules | Turn three labels into an action, its rule number and its reason |
| Login | Checks the demo account, and starts and ends sessions |
| Analyst pages | The workbench screens and the case changes |
| Seed loader | Creates and seeds the data file when it is missing, and publishes it only once its seeding finishes |
| Data file | Holds the items and the cases |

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

### Loading the demo data

When the data file is missing, the seed loader seeds a new one, publishing it only once the seed is finished, and loads the demo items through intake, so their labels, actions and cases come from the live rules. It then moves some cases on, so every status shows.

| ID | Given | When | Then | Rules |
|---|---|---|---|---|
| E-15 | There is no data file | Sam runs the start command | The first page shows only once 50 items are in, spread over the 42 days before the start, with every theme, sentiment, urgency and action, and cases in every status | NFR-2, FR-25, FR-26, FR-27, FR-27a, FR-30 |
| E-16 | The data file holds the seed and Tom's and Lena's items | Sam stops and starts the app | Both items are still there, and nothing loads twice | FR-28 |
| E-17 | Sam deletes the data file | He starts the app again | The same items, labels, case states and owners load, dated back from the new start | FR-25, FR-29 |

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
- **FR-28**: A start that finds a fully seeded data file MUST keep its data and load nothing, bringing it up to the latest migration, and MUST refuse, keeping its data, one whose migration fails, whose rows point at missing rows, or whose item guards (FR-1) are gone after it.
  - Reason: the demo's own items survive a restart.
  - Covers: S-6
- **FR-28a**: A start MUST publish a new data file only once its seeding has finished, and MUST refuse, leaving it as it is, a file at the data path that holds no finished seed.
  - Reason: a first start stopped partway then leaves no file, so the next start seeds afresh, while a file the seed loader did not finish may hold data it must not delete.
  - Covers: S-6
- **FR-29**: Every fresh seed MUST give the same items, labels, case states and case owners, with dates moved to the new start.
  - Reason: the presenter rehearses on the data the audience sees, where a random sample changes the counts.
  - Covers: S-6
- **FR-30**: The app MUST finish seeding before it serves any page.
  - Reason: seeding on the first request could run twice when two requests arrive together, loading 100 items.
  - Covers: S-6

### Interfaces

- **FR-31**: Echoboard MUST offer the pages and changes in the table, each to the role it names.
  - Reason: the end-to-end tests and the demo open these addresses, so moving one changes this design.
  - Covers: S-1, S-3, S-4, S-5, S-7

| Page or change | Address | Who |
|---|---|---|
| Feedback form and confirmation | `/` | Anyone |
| Login | `/login` | Anyone |
| Dashboard | `/dashboard` | Analyst |
| Feedback worklist and item view | `/feedback`, `/feedback/{number}` | Analyst |
| Case list and case view, with assign and change status | `/cases`, `/cases/{number}` | Analyst |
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
| E-18 | No one is logged in | Someone opens `/cases` | The login page opens instead | SR-6 |
| E-19 | No one is logged in | A change to Tom's case reaches the server with no page loaded | It is refused, and the case is unchanged | SR-6 |
| E-20 | A customer's message holds a script tag | Maya opens the worklist, then the item | The tag shows as typed text, and nothing runs | SR-5 |
| E-21 | Maya is logged in | She signs out, then opens `/feedback` with her old session cookie | The login page opens | SR-8 |
| E-22 | Someone has made up a session cookie | They open `/dashboard` | The login page opens | SR-7 |
| E-23 | Echoboard is running | A phone on the same network opens its address | No connection is made | SR-2 |
| E-30 | No one is logged in | Someone signs in as `analyst` with a wrong password | The login page shows an error, and no session starts | SR-9 |
| E-31 | Echoboard is running | A web page in the laptop's browser opens it under another site's name pointed at the laptop | Only a wrong-address notice shows: no form, no login and no analyst page, and any change sent that way is refused | SR-10 |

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
- **SR-10**: Every page and every change MUST refuse a request addressed to any name but `127.0.0.1` or `localhost`, or one with an `Origin` header that names neither (a hidden `null` included). Every change MUST also refuse a request with no `Origin` header. Each refuses before it reads a session, a form or the data.
  - Reason: a web page open on the laptop can point a name it controls at the laptop's own address, and its scripts could then log in with the public details (SR-3) and read the analyst pages. A browser sends an `Origin` header on every change (`null` where it hides the page), so a change with none did not come from a page in a browser; a page load sends none, so a page goes by the address alone.
  - From: SR-2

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
