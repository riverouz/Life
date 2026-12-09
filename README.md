# Life

A private day book. Week 1 is two things: finish one water bottle, and walk for five minutes. The rest of the plan — fuel, one meal swap, a home gym, sleep — stays off until you turn it on.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:3000

Your days are stored per signed-in person. On this machine, with no database URL, they stay in a local `.pglite` folder. The published app uses its own database.

`npm test` checks the streak rules. `npm run check` runs them against the database.
