// Crzy4k9s & Cats 2 - posts for the feed (blog / education)
// Newest first. Ellice sends the text in chat, Claude formats it here,
// and nothing shows until she approves the wording.
//
// Each post: title, date (year-month-day), tags, image (optional), imageAlt and body.
// image: the photo across the top of the post, e.g. "images/cat-blog.webp". Leave "" for the paw banner.
// imageFull: true shows the whole banner photo instead of a cropped strip (good for before-and-afters).
// In the body:
//   { h: "..." }                      a small heading
//   { p: "..." }                      a paragraph (can have one link: linkText + linkUrl)
//   { list: ["...", "..."] }          a bullet list
//   { img: "images/...", alt: "..." } a photo inside the post

const POSTS = [
  // 1 ──────────────────────────────────────────────
  {
    title: "How it all started: Scruffy's story",
    date: "2026-11-28",
    tags: ["Dog Grooming", "Holistic Pet Grooming", "Informative"],
    image: "images/scruffyhowitallstarted.webp",
    imageFull: true, // show the whole before-and-after, not a cropped strip
    imageAlt: "Scruffy before and after: hunched and nearly hairless on top, standing tall with a full coat below",
    body: [
      { p: "Scruffy is the reason I went looking for answers. As a young groomer, it became clear that chronic skin issues affect the lives of so many pets and their families, causing pain, worry, grief and ongoing, expensive care." },
      { p: "Scruffy was a senior lady whose dad loved her very much and was doing everything right for her. She was seen routinely at Holland Landing Animal Hospital, where Shauntra and I were working at the time, and was actively receiving care. Still, her ears were badly infected, she was practically hairless, and she was miserable. She chewed herself so much that I used hemostats to remove the hair wrapped around her bottom teeth." },
      { p: "Shauntra has always encouraged ongoing learning, and she seeks out new solutions before problems arise. She sent us to the Atlanta Pet Fair (now GROOM'D), where I met Dr. Cliff Faver and was introduced to Iv San Bernard. That seminar changed my grooming career. About seven years later, I feel I have a comprehensive understanding of how skin and coat function." },
      { p: "It took the better part of a year, but with Iv San Bernard's teachings, products and hydro-ozone therapy machine, I grew Scruffy's hair back completely. The learning curve was steep: many specialized products, hours of lectures from Dr. Faver, workbooks and practicals. It took a long time to convince Shauntra the hassle was worth it. Today we understand the process well enough to make it far simpler." },
      { p: "I doubted myself often. Was I wasting my time? Would it ever get better? Was I putting her through more suffering than good? The ozone bath bubbles like a jacuzzi, and like most pets, Scruffy found it scary at first. I've since learned much gentler ways to introduce it. Over time she settled in and even seemed to enjoy it, but months later there was still no real progress. It turned out I hadn't been using the ozone function at all. It was just a bath, without the targeted benefits ozone brings. No wonder I wasn't seeing progress!" },
      { p: "What stands out most in her before-and-after photo is her posture. Before: hunched, curled into herself, head hung low. After: back straight, standing tall, head high. A proud dog." },
      { p: "Today, we focus on prevention over correction. Avoiding problems like Scruffy's is often as simple as avoiding very short haircuts, using products suited to your pet's individual needs, and keeping up with regular bathing and brushing." },
    ],
  },

  // 2 ──────────────────────────────────────────────
  {
    title: "Our love for grooming is skin deep",
    date: "2026-11-28",
    tags: ["Dog Grooming", "Cat Grooming", "Holistic Pet Grooming", "Informative"],
    image: "images/perleinredbow.webp",
    imageTall: true,
    imagePosition: "center 55%",
    imageAlt: "A fluffy black dog with a red bow, lying on a patterned rug with her paws up",
    body: [
      { p: "We care deeply for the pets we see, and that care starts with their skin, the body's largest organ." },
      { p: "We often see your pet more often than your vet does. We handle them longer, and we literally go through them with a fine-toothed comb. That means we're often the first to notice something new, and we'll always point it out so you can check with your vet." },
      { p: "Years of working in an animal hospital showed us what chronic skin issues do to a pet. It's more than scratching, hair loss or a bad smell. It wears down their whole quality of life. Recovery can be a long, hard and expensive road, and it isn't guaranteed, especially as pets get older." },
      { p: "That's why we focus on prevention. With the right products and techniques, we now rarely see painful, chronic skin problems. And when we do, we know how to help, alongside your vet." },

      { h: "Care that goes straight to the skin" },
      { p: "Healthy skin is cared for from the outside in. When there's no underlying medical condition (like thyroid disease, Cushing's or Addison's), caring for the skin directly, with the right products and techniques, is the most effective approach we've seen. And even when a medical condition is behind it, treating that condition isn't the same as caring for the skin itself." },
      { p: "Everything we do at the grooming table touches the skin directly: every product, every bath, every haircut, for better or for worse. That's exactly why we take it so seriously. For any medical concern, always work with your vet." },

      { h: "Our products" },
      { p: "We use a lot of Iv San Bernard, along with other products we've chosen for specific coats and needs. Here's what we look for:" },
      { list: [
        "pH balanced: skin works best at its natural pH, and bacteria and yeast thrive when it's off balance",
        "Supports natural oils: skin makes an oil called sebum that feeds and protects it. Harsh products strip it away; good products help keep it healthy",
        "Gentle and well made: Iv San Bernard describes its products as Safe Pet Cosmetic certified and certified cruelty free",
      ] },

      { h: "Vet-led education" },
      { p: "Iv San Bernard USA is owned by Dr. Cliff Faver, a veterinarian who has spent decades focused on pet skin and coat. In his experience, caring for the skin directly with the right products often resolved stubborn, chronic skin issues more effectively than the medicated approaches he was taught, without relying on antibiotics, steroids or medicated shampoos. We've seen the same in our salon, and many veterinarians have also brought his teachings into their own practices." },

      { h: "Did you know?" },
      { p: "In Canada, pet shampoos are generally treated as everyday consumer products, not medicines. They're expected to be safe, but no one checks whether the promises on the label actually work, unless the product claims to treat a medical condition. That's why we're picky about what we use, and why we trust brands that back their products with real education and results." },
    ],
  },

  // 3 ──────────────────────────────────────────────
  {
    title: "Why your pet's hair matters",
    date: "2026-11-28",
    tags: ["Dog Grooming", "Cat Grooming", "Holistic Pet Grooming", "Informative"],
    image: "images/beforeandaftergroompic-cropped.webp",
    imageFull: true,
    imageAlt: "Before and after: a scruffy grey dog, then the same dog neatly groomed wearing a red Crzy4k9s & Cats 2 bandana",
    body: [
      { p: "Hair is more than looks. It's your pet's first line of defence: a whole system built to protect their skin, help control their temperature and shield them from the sun." },
      { p: "Coats vary a lot: short, long, curly, double-coated, shedding, hand-strippable, and more. Each one needs different care." },
      { h: "Does my pet need a haircut?" },
      { p: "Some pets do. Without trimming, their coat mats and becomes uncomfortable. But many pets are better off without one, especially double coats and coats that grow to a set length." },
      { p: "In our experience, pets who get frequent short shave-downs tend to have more skin problems, hair loss and ongoing irritation, and that affects their quality of life. It may sound extreme to talk about quality of life and haircuts together, but we've seen the connection again and again." },
      { h: "Prevention over correction" },
      { p: "Keeping skin healthy takes far less time, money and stress than fixing it later. Often it's as simple as clipping only when needed and using the right products for your pet's coat. And if something looks concerning or has changed, we'll always let you know." },
    ],
  },

  // 4 ──────────────────────────────────────────────
  {
    title: "\"If you're not cutting the hair, what am I paying for?\"",
    date: "2026-11-28",
    tags: ["Dog Grooming", "Cat Grooming", "Informative"],
    image: "images/daisyhair.webp",
    imageTall: true,
    imagePosition: "center 78%",
    imageAlt: "Daisy, a golden dog, smiling on the grooming table beside a big pile of brushed-out undercoat",
    body: [
      { p: "Great question! Every full groom is nose-to-tail care:" },
      { list: [
        "Cleansing and conditioning the skin and coat",
        "Checking the skin as we dry. We find things like ticks, fleas, lumps and bumps, and we'll let you know so you can follow up with your vet",
        "Brushing, combing, detangling, removing loose undercoat, hand stripping or oiling, depending on the coat",
        "Nail trims, plus eye and ear cleaning",
        "Telling you anything we noticed along the way",
      ] },
      { p: "All the bells and whistles, every visit." },
      { img: "images/dognails.webp", alt: "Four close-ups of neatly trimmed dog nails" },
    ],
  },

  // 5 ──────────────────────────────────────────────
  {
    title: "Why we book every 6 weeks or less",
    date: "2026-11-28",
    tags: ["Dog Grooming", "Cat Grooming", "Informative"],
    image: "images/cathair2.webp",
    imageAlt: "A dark long-haired cat sitting beside a large pile of brushed-out fur",
    body: [
      { p: "Pets are creatures of habit. Long gaps between grooms usually mean matting, long nails and more stress at the next visit. A steady schedule keeps grooming calm and familiar, so it's never something your pet dreads." },
      { h: "Skin needs it too" },
      { p: "Skin renews its top layer about every 3 weeks. When old skin and oil build up, it can lead to dandruff, odour, itching and skin imbalances. Imagine skipping a shower for a month!" },
      { h: "The bottom line" },
      { p: "Full service grooming needs a regular schedule. If every 6 weeks isn't doable, please talk to us, and we'll look for a solution together." },
    ],
  },

  // 6 ──────────────────────────────────────────────
  {
    title: "Skin changes we watch for",
    date: "2026-11-28",
    tags: ["Dog Grooming", "Cat Grooming", "Informative"],
    image: "images/hyperpigmentation.webp",
    imageFull: true,
    imageAlt: "Darkened skin in a dog's groin",
    body: [
      { h: "Always check with your vet" },
      { p: "We can't diagnose or give medical advice. We'll always point out what we see, and we recommend checking with your vet." },
      { list: [
        "Ears: redness, smell, discharge or head shaking",
        "Red or irritated spots: crusts, bumps, hair loss or odour",
        "Nail beds: orange or brown build-up, swelling, and lots of paw licking or chewing",
        "Darker skin: often in the groin, armpits and ears, and can be a sign of a long-term skin issue",
        "Hive-like bumps: sudden raised patches",
        "Lick sores: sore spots from constant licking",
        "Thick, wrinkled \"elephant skin\": the skin's way of trying to protect itself, a bit like a callus, usually linked to long-term skin problems",
      ] },
      { img: "images/hives.webp", alt: "Raised pink patches on a dark-coated dog's hind legs" },
      { img: "images/granuloma.webp", alt: "A lick sore on a dog's front leg" },
      { h: "Why early matters" },
      { p: "Skin problems tend to spread and get worse with age if left alone. Our hydro-ozone bath can deeply cleanse skin folds and soothe the skin as part of their care, alongside your vet's treatment." },
      { p: "The photo below shows an extreme case of thick, wrinkled \"elephant skin,\" before and after." },
      { img: "images/beforeandafterozone.webp", alt: "Before and after of a white dog's belly and groin: thick, red, stained skin on the left, calm pink skin on the right" },
    ],
  },

  // 7 ──────────────────────────────────────────────
  {
    title: "Triple oil, a.k.a. \"Liquid gold\"",
    date: "2026-11-28",
    tags: ["Dog Grooming", "Cat Grooming", "Informative"],
    image: "images/tripleoilakaliquidgold.webp",
    imageAlt: "A small spray bottle of triple oil with a Crzy4k9s & Cats 2 label",
    body: [
      { p: "Triple oil is a combination of equal parts" },
      { list: ["Gingko biloba oil", "Ozonized olive oil", "Oligo elements (trace minerals)"] },
      { h: "Properties" },
      { p: "Triple oil mimics sebum, the oil produced in the skin and is;" },
      { list: ["PH balanced", "anti-inflammatory", "anti-fungal", "anti-microbial", "fast absorbing", "deeply penetrating", "lick safe"] },
      { h: "Restores Balance" },
      { p: "Regular application of triple oil helps to restore balance in the skin by reducing inflammation and soothing skin, balancing PH, and balancing fungus and bacteria" },
      { p: "Fungus and bacteria are always in competition, when one is wiped out the other will thrive!" },
      { h: "PH Balance" },
      { p: "We talk often of PH balance, but why is it important? Bacteria and fungus are only able to thrive under certain conditions, Maintaining healthy PH balances helps avoid imbalances from happening in the first place" },
      { h: "IT'S SAFE!" },
      { p: "We have yet to see or hear of a negative reaction to triple oil." },
      { p: "It is safe if licked in small amounts, made with simple ingredients and is incredibly effective." },
      { p: "Iv San Bernard describes its products as Safe Pet Cosmetic certified." },
      { h: "THIS STUFF WORKS!" },
      { p: "We are continually blown away by the results of triple oil." },
      { p: "When used regularly this mixture is capable of restoring severely, chronically imbalanced skin with no known side effects or risks." },
      { h: "Triple Oil" },
      { list: ["Single application $10", "1oz Take home $29.99"] },
    ],
  },

  // 8 ──────────────────────────────────────────────
  {
    title: "Hydration spray",
    date: "2026-11-28",
    tags: ["Dog Grooming", "Cat Grooming", "Informative"],
    image: "images/doginshowercap.webp",
    imageTall: true,
    imagePosition: "center 40%",
    imageAlt: "A grey dog wearing a pink shower cap in the tub",
    body: [
      { p: "Hydration spray is a great way to keep their skin hydrated, balanced and cared for, without the commitment of a full bath." },
      { p: "Custom-made for your pet. We blend conditioners, oils and moisturizers, choosing from ingredients like natural silicone, silk protein, argan oil, vitamin F and anti-itch lotion, to keep skin and coat hydrated between grooms." },
      { list: [
        "Helps keep skin comfortable and hydrated",
        "Reduces knots and tangles",
        "Helps control dander and dandruff",
        "pH balanced",
      ] },
      { list: ["Starting at $19.99", "Discounted refills when you bring back your bottle"] },
    ],
  },

  // 9 ──────────────────────────────────────────────
  {
    title: "Worried about your pet at the groomer?",
    date: "2024-02-03",
    tags: ["Cat Grooming", "Dog Grooming", "Informative"],
    image: "images/shauntrakittenfacetoface.webp",
    imageAlt: "Shauntra face to face with a silver tabby kitten at its first groom",
    body: [
      { p: "That's completely understandable! You're trusting someone with a member of your family, to keep them safe while doing things they may not love, like nail trims or combing." },
      { p: "We firmly believe grooming doesn't have to be scary. Sadly, some pets have had poor experiences before. If that's happened to yours, we're sorry, and we promise we'll do everything we can to make sure they're in good hands with us." },
      { img: "images/catbath1.webp", alt: "A calm ragdoll cat being gently bathed" },
      { p: "We want you to know:" },
      { list: [
        "We're pet parents first. Riot and Bruiser (Boston Terrier littermates) are our babies <3",
        "We're pet CPR certified",
        "We never force your pet, and we'll always tell you about any changes, concerns or signs of stress we notice",
        "We keep a clean, comfortable space with well-maintained, up-to-date tools",
        "We're always learning and growing our knowledge. Ellice is certified in Iv San Bernard skin and coat science and continues her advanced training",
        "We have a combined 35 years of experience as animal professionals",
        "We're long-time Holland Landing locals. We worked at Holland Landing Animal Hospital from 2014 to 2019, and we still partner with them for sedated grooms",
        "We've been at our current location for over 7 years",
        "We will NEVER give any sedatives or medications without your knowledge, permission and request",
        "We see ourselves as advocates and allies for the furry family members we care for",
      ] },
      { p: "We often hear \"It's just hair, it's not a big deal.\" We disagree. It is a big deal." },
      { img: "images/kittyoncarpet.webp", alt: "A silver tabby cat relaxing on a red patterned rug at home" },
      { p: "Your pet isn't \"just a pet.\" They're family." },
      { p: "Shauntra Gohn and Ellice Gohn, Crzy4k9s & Cats 2" },
    ],
  },

  // 10 ─────────────────────────────────────────────
  {
    title: "Is professional grooming worth it for cats?",
    date: "2024-02-03",
    tags: ["Cat Grooming", "Holistic Pet Grooming", "Informative"],
    image: "images/cathairrr.webp",
    imageAlt: "A cream long-haired cat sitting next to a big pile of brushed-out fur",
    body: [
      { p: "Yes! Cats have a lot of hair and natural oil, and their skin renews about every 3 weeks. Licking doesn't remove that build-up, and swallowing it can lead to hairballs, constipation and, in some cases, blockages. Hairless cats need especially frequent baths." },
      { img: "images/catnails.webp", alt: "Close-ups of a cat's nails being trimmed" },
      { h: "Can I do it at home?" },
      { p: "Absolutely, if you comb often, there's no matting, and nails are cared for. But every cat benefits from a regular bath-and-groom schedule." },
      { h: "What do groomers do differently?" },
      { p: "No secrets here. Practice and experience make us thorough and efficient, and we use high quality products, tools and equipment for the best results." },
      { h: "Indoor cats too?" },
      { p: "Yes! Indoor cats shed skin and hair all year. Regular grooming helps prevent hairballs, matting and heavy shedding. Learn more about our full service cat grooming here.",
        linkText: "here", linkUrl: "https://crzy4k9s.ca" },
    ],
  },
];
