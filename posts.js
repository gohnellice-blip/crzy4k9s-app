// Crzy4k9s & Cats 2 - posts for the feed (blog / education)
// Newest first. Ellice sends the text in chat, Claude formats it here,
// and nothing shows until she approves the wording.
//
// Each post: title, date (year-month-day), tags, image (optional) and body.
// image: a photo file in the images folder, e.g. "images/cat-blog.jpg". Leave "" until photos are ready.
// In the body, { h: "..." } is a small heading and { p: "..." } is a paragraph.
// A paragraph can have one link: linkText (the words to click) and linkUrl.

const POSTS = [
  {
    title: "Is Professional Grooming Worth it for Cats?",
    date: "2024-02-03",
    tags: ["Cat Grooming", "Holistic Pet Grooming", "Informative"],
    image: "",
    body: [
      { p: "Yes!" },
      { p: "Non hairless cats have a lot of hair, and a lot of grease (sebum), and their skin sheds its top layer every 21 days (3 weeks). Hairless cats require very frequent bathing to maintain healthy skin." },
      { p: "It is commonly thought cats groom themselves, and while they do lick themselves, it is not effective at removing excess hair and grease build up and allowing cats to ingest this build up can lead to constipation and even complications and blockages." },
      { p: "Removing excess hair and grease build up before your cat has a chance to consume it can help prevent hairballs and blockages." },
      { p: "Maintaining your cats grooming at home is certainly doable! If you're combing your cat often, they don't have any matting (clumping), their nails are cared for, and there are no visible concerns - it may not be necessary. However, all cats can benefit immensely from a routine bathing and grooming schedule." },
      { h: "What do professional groomers do that's different?" },
      { p: "There's really no well kept secret, we're practiced and experienced and therefore thorough and efficient. We use high quality grooming products, tools, and equipment to produce amazing results and allow us to perform the best possible grooming." },
      { h: "Is grooming necessary for my indoor cat?" },
      { p: "Yes! Even indoor cats shed their skin and hair continuously which can build up over time if not managed. Removing excess hair, grease, and dandruff before your cat has a chance to attempt to \"self groom\" and ingest this build up helps to prevent hairballs and blockages as well as prevent matting, excess shedding and more. Learn more about our full service cat grooming here.",
        linkText: "here", linkUrl: "https://crzy4k9s.ca" },
    ],
  },
];
