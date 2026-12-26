# ReviewFlow — Google Review & Reputation Manager

**Live demo:** https://salehin-shahed.github.io/reviewflow-reputation/

ReviewFlow helps a local business collect more Google reviews, reply to every
review, recover unhappy customers privately, and see exactly how many
five-star reviews stand between them and their rating goal. It is a portfolio
demo of a sellable reputation-management service for clinics, cleaning
companies, salons, trades and other local businesses — the kind of monthly
retainer service FlowCraft Agency offers alongside premium websites.

## What it does

- **Four demo businesses** (dental clinic, cleaning service, salon, plumbing)
  with 30 fictional reviews each across Google, Facebook and Trustpilot.
- **Reputation dashboard** — average rating, total reviews, five-star share,
  response rate, rating distribution, a hand-drawn 6-month trend chart
  (canvas, no chart library) and a transparent 0–100 reputation score
  (rating 50 + response rate 20 + five-star share 15 + recent volume 15).
- **Rating goal calculator** — solves exactly how many new five-star reviews
  are needed to reach a target average, plus how long that takes at the
  business's asking pace, and a three-month projection with stated assumptions.
- **Customer funnel** — the page a customer sees after tapping a review link.
  Happy customers (4–5 stars) pick highlights and get an editable draft review
  to post on Google. Unhappy customers (1–3 stars) can send private feedback
  to the owner's inbox — and are always shown the public review link too.
  ReviewFlow never blocks or hides public reviews.
- **Request builder + queue** — personalised WhatsApp/SMS/email review
  requests in three tones, copy-ready, with a queue that flags follow-ups
  due after three days.
- **Reviews inbox** — search, filter by rating/source/status, four sort
  orders, and a reply assistant that drafts warm, professional or apologetic
  replies naming the customer and service.
- **Theme insights** — counts what customers keep mentioning (staff, price,
  waiting time, quality, cleanliness, booking) in good vs low reviews, with
  ranked next-step recommendations.
- **Settings** — business name, review link, monthly customers, asking rate
  and accent colour; everything persists in `localStorage` with a demo reset.
- CSV export of all reviews and a print-friendly report.

## Tech

Pure HTML, CSS and JavaScript. No framework, no build step, no dependencies,
no network calls, no external images or fonts. Demo data is fictional and
generated deterministically in `js/data.js`, so the demo looks identical on
every load. State is stored only in the visitor's browser.

## Run it

Open `index.html` in any browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Structure

```
index.html      page structure
css/style.css   responsive styling + print report
js/data.js      fictional businesses, seeded reviews, themes
js/app.js       dashboard, funnel, requests, inbox, insights
```

Built by **Salehin Shahed**, Freelance Webflow Developer and Founder & CEO of
FlowCraft Agency — one real, sellable project a day.
