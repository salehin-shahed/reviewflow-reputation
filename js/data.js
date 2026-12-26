/* ReviewFlow demo data — every business, customer and review below is fictional. */
(function () {
  "use strict";

  var BUSINESSES = [
    {
      id: "bright-smile", name: "Bright Smile Dental", industry: "Dental clinic", city: "Manchester",
      owner: "Dr Amara Khan", monthlyCustomers: 220, askRate: 70, accent: "#0f766e",
      link: "https://g.page/r/bright-smile-dental/review",
      services: ["Check-up & clean", "Teeth whitening", "Invisalign consultation", "Dental implant", "Emergency appointment"]
    },
    {
      id: "sparkle-home", name: "Sparkle Home Cleaning", industry: "Cleaning service", city: "Bristol",
      owner: "Megan Doyle", monthlyCustomers: 160, askRate: 80, accent: "#2563eb",
      link: "https://g.page/r/sparkle-home-cleaning/review",
      services: ["Regular house clean", "Deep clean", "End-of-tenancy clean", "Oven clean", "Carpet clean"]
    },
    {
      id: "glow-studio", name: "Glow Studio Salon", industry: "Hair & beauty salon", city: "Leeds",
      owner: "Priya Shah", monthlyCustomers: 340, askRate: 60, accent: "#be185d",
      link: "https://g.page/r/glow-studio-salon/review",
      services: ["Haircut & finish", "Balayage colour", "Bridal styling", "Gel manicure", "Facial treatment"]
    },
    {
      id: "rapid-flow", name: "RapidFlow Plumbing", industry: "Plumbing & heating", city: "Sheffield",
      owner: "Tom Baker", monthlyCustomers: 120, askRate: 75, accent: "#b45309",
      link: "https://g.page/r/rapidflow-plumbing/review",
      services: ["Boiler repair", "Leak detection", "Bathroom installation", "Blocked drain", "Annual boiler service"]
    }
  ];

  var FIRST = ["Sarah","James","Aisha","Oliver","Emma","Liam","Fatima","Noah","Grace","Harry","Zara","George","Isla","Jack","Maya","Leo","Ruby","Omar","Ella","Ben","Nina","Adam","Lily","Sam","Hana","Max","Ivy","Ryan","Tara","Luke"];
  var LAST = ["Wilson","Taylor","Ahmed","Brown","Davies","Evans","Khan","Thomas","Roberts","Walker","Ali","Wright","Thompson","White","Hughes","Edwards","Green","Hall","Wood","Harris","Martin","Clarke","Lewis","Young","King","Baker","Adams","Nelson","Hill","Campbell"];
  var SOURCES = ["Google","Google","Google","Google","Facebook","Trustpilot"];

  /* Review text templates carry the theme keywords the insights panel counts:
     staff, price, wait, quality, cleanliness, booking. */
  var TEXT = {
    5: [
      "Fantastic quality from start to finish. The staff were friendly, booking was easy and the price was fair. I would recommend them to anyone.",
      "Best experience I have had locally. Clean, professional and the quality of the work was superb. Booking took two minutes.",
      "The staff genuinely care. Everything was spotless, the quality was excellent and there was no waiting around. Worth every penny of the price.",
      "Booked online in the morning and was seen the same day. Friendly staff, brilliant quality and a very reasonable price.",
      "Spotless and welcoming. The team explained everything clearly, the quality was first class and I never felt rushed."
    ],
    4: [
      "Really good quality and friendly staff. Booking was simple, although I had a short wait when I arrived.",
      "Very happy overall. Clean and professional, fair price — just a small wait before we got started.",
      "Great staff and solid quality. The price was a little higher than I expected, but I would still come back.",
      "Easy booking, lovely staff and a clean, calm place. Quality was very good."
    ],
    3: [
      "The quality was fine in the end, but the wait was longer than promised and booking took two phone calls.",
      "Average experience. Staff were polite, but the price felt high for what I received.",
      "Clean enough and the work was okay, though the long wait made it hard to recommend strongly."
    ],
    2: [
      "Disappointing. I waited far too long, the price changed from the quote and the quality was not what I expected.",
      "Booking was confusing and the staff seemed rushed. The quality did not match the price."
    ],
    1: [
      "Poor experience. A very long wait, unclear price and the quality was well below what was promised. I will not return.",
      "Booking was cancelled at short notice and nobody explained why. Staff were unhelpful when I called."
    ]
  };

  var REPLIES = [
    "Thank you so much for the kind words — we will pass them on to the whole team.",
    "We really appreciate you taking the time to share this. See you again soon!",
    "Thank you for choosing us and for the lovely feedback."
  ];

  /* Deterministic seeded random so the demo looks identical on every load. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(rand, arr) { return arr[Math.floor(rand() * arr.length)]; }

  function ratingFrom(rand) {
    var r = rand();
    if (r < 0.62) return 5;
    if (r < 0.84) return 4;
    if (r < 0.92) return 3;
    if (r < 0.96) return 2;
    return 1;
  }

  function seedReviews() {
    var reviews = [];
    BUSINESSES.forEach(function (biz, bi) {
      var rand = rng(20261223 + bi * 977);
      var used = {};
      for (var i = 0; i < 30; i++) {
        var name = pick(rand, FIRST) + " " + pick(rand, LAST);
        var guard = 0;
        while (used[name] && guard < 20) { name = pick(rand, FIRST) + " " + pick(rand, LAST); guard++; }
        used[name] = true;
        var rating = ratingFrom(rand);
        /* Spread reviews over ~6 months, weighted towards recent weeks. */
        var daysAgo = Math.floor(Math.pow(rand(), 1.35) * 175);
        var replied = rand() < (rating >= 4 ? 0.72 : 0.45);
        reviews.push({
          id: biz.id + "-r" + (i + 1),
          businessId: biz.id,
          name: name,
          rating: rating,
          source: pick(rand, SOURCES),
          service: pick(rand, biz.services),
          daysAgo: daysAgo,
          text: pick(rand, TEXT[rating]),
          replied: replied,
          reply: replied ? pick(rand, REPLIES) : ""
        });
      }
    });
    return reviews;
  }

  function seedQueue() {
    return [
      { id: "q1", businessId: "bright-smile", name: "Sarah Wilson", service: "Check-up & clean", channel: "WhatsApp", status: "Ready", daysAgo: 0 },
      { id: "q2", businessId: "bright-smile", name: "James Taylor", service: "Teeth whitening", channel: "SMS", status: "Sent", daysAgo: 3 },
      { id: "q3", businessId: "sparkle-home", name: "Emma Davies", service: "Deep clean", channel: "WhatsApp", status: "Ready", daysAgo: 1 },
      { id: "q4", businessId: "sparkle-home", name: "Oliver Brown", service: "End-of-tenancy clean", channel: "Email", status: "Reviewed", daysAgo: 6 },
      { id: "q5", businessId: "glow-studio", name: "Isla Thompson", service: "Balayage colour", channel: "WhatsApp", status: "Ready", daysAgo: 0 },
      { id: "q6", businessId: "glow-studio", name: "Maya Hughes", service: "Haircut & finish", channel: "SMS", status: "Sent", daysAgo: 4 },
      { id: "q7", businessId: "rapid-flow", name: "George Wright", service: "Boiler repair", channel: "WhatsApp", status: "Ready", daysAgo: 0 },
      { id: "q8", businessId: "rapid-flow", name: "Grace Roberts", service: "Annual boiler service", channel: "Email", status: "Sent", daysAgo: 2 }
    ];
  }

  var THEMES = [
    { key: "staff", label: "Staff & service", words: ["staff", "team", "friendly", "polite", "unhelpful", "rushed"] },
    { key: "price", label: "Price & value", words: ["price", "penny", "quote", "value"] },
    { key: "wait", label: "Waiting time", words: ["wait was", "waited", "long wait", "short wait", "waiting around"] },
    { key: "quality", label: "Quality of work", words: ["quality", "superb", "excellent", "first class", "brilliant"] },
    { key: "clean", label: "Cleanliness", words: ["clean", "spotless"] },
    { key: "booking", label: "Booking ease", words: ["booking", "booked", "online"] }
  ];

  var HIGHLIGHTS = ["Friendly staff", "Great quality", "Fair price", "Easy booking", "Spotlessly clean", "No waiting", "Explained everything", "Would recommend"];

  window.ReviewFlowData = {
    BUSINESSES: BUSINESSES,
    THEMES: THEMES,
    HIGHLIGHTS: HIGHLIGHTS,
    seedReviews: seedReviews,
    seedQueue: seedQueue
  };
})();
