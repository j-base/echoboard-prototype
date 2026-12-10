# Echoboard

Echoboard is a customer feedback board for a fictional homewares shop. Customers send feedback through a
public form. Each message gets keyword labels for its theme, sentiment and urgency, each shown with its
evidence (the words, or the rating, that set it), and an ordered set of action rules picks one next step
for it, with the reason. Negative feedback, and neutral feedback marked urgent, opens a case that an
analyst assigns and moves from New to In progress to Resolved, and a dashboard counts what arrived over a
chosen range. Every customer, message and staff member in it is fictional.

## Running it

You need npm and Node 22 (22.14 or later) or Node 24 or later.

```sh
npm install && npm run dev
```

Then open <http://127.0.0.1:3000>.

- The first start creates the data file `.data/echoboard.db` and seeds it with 50 feedback items, and
  prints `Data file .data/echoboard.db created with 50 items.` Later starts keep the file and its changes.
- The feedback form is the home page. The analyst pages (`/dashboard`, `/feedback` and `/cases`) open
  the login page, `/login`, until you log in with the demo login: user name `analyst`, password
  `echoboard-demo`.
- The server listens on loopback only (`127.0.0.1`), so no other machine can reach it, and it answers
  only requests addressed to `127.0.0.1` or `localhost`, so a web page that points another name at
  this computer gets only a wrong-address notice.
- `PORT` sets another port, for example `PORT=3200 npm run dev`.
- `ECHOBOARD_DB_PATH` points at another data file, created and seeded the same way when it is missing.
- To start again from the seed, stop the server, delete the `.data/` folder and start it again.

## Testing

```sh
npm test
```

runs the unit and data tests (Vitest).

```sh
npx playwright install --with-deps chromium
npm run test:e2e
```

runs the browser tests (Playwright). Install the browser once per machine. Each run builds the app into
its own folder, `.next-e2e`, starts it on its own port, 3100, and resets its own data file,
`.data/e2e.db`, so it never touches the data file of the server you run by hand.

```sh
npm run lint
npm run typecheck
```

check the code style and the types.

## Where things live

- `src/server/classifier/index.ts`: the one place the classifier is chosen. `getClassifier()` builds the
  keyword classifier; another classifier meeting the interface in `src/server/classifier/types.ts`
  replaces its one line. The seed's labels, its case mix and their tests assume the keyword classifier.
- `src/server/rules/action-rules.ts`: the action rules, in order. The first rule an item's labels
  match decides its action and reason.
- `docs/designs/echoboard/`: the designs.
