/** The first page's facts and answers. The page shows them and scripts/prerender.mjs writes the same answers into its markup for
 * search engines, so the two cannot differ. Every line must be literally true of the builder as it is. */
export const BUILDER_URL = "https://www.atshack.com/builder/";

export const benefits = [
  { title: "PDF and Word", text: "Both files for one price, named after you." },
  { title: "One column, real text", text: "Your jobs, dates and skills stay in the order a person reads them." },
  {
    title: "No account needed",
    text: "Your resume saves in this browser while you write. Sign in if you want it on your other devices.",
  },
  { title: "No subscription", text: "You pay once, when you download. Downloading the same resume again costs nothing." },
];

export const questions = [
  {
    q: "Is the resume builder free?",
    a: "Building is free: every look, every section and the live page. Downloading costs $1 per resume and gives you the PDF and the Word file. There is no subscription.",
  },
  {
    q: "Do I need an account?",
    a: "No. You can write, pay and download without signing in. The resume is kept in your browser, so come back in the same one. If you sign in, it is saved to your account too.",
  },
  {
    q: "Are these resumes ATS-friendly?",
    a: "Each look is one column of real text with plain section headings, and we check it by reading the finished PDF and Word file back as plain text. Employers use many different systems, so nobody can promise how every one of them reads a file.",
  },
  {
    q: "Can I start from the resume I already have?",
    a: "Yes. Upload a PDF or Word file and the builder sorts your own words into sections for you to check and edit.",
  },
];

/** What the page tells search engines: the tool, its true price, and the questions above. */
export const landingMarkup = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${BUILDER_URL}#app`,
      name: "ATSHack Resume Builder",
      url: BUILDER_URL,
      description: "Resume builder with four one-column looks. Free to build, $1 to download the PDF and Word file.",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Any, in a web browser",
      browserRequirements: "Requires JavaScript",
      offers: {
        "@type": "Offer",
        price: "1.00",
        priceCurrency: "USD",
        description: "Free to build. $1 per resume to download the PDF and Word file, one time.",
      },
      publisher: { "@type": "Organization", name: "ATSHack", url: "https://www.atshack.com/" },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://www.atshack.com/" },
        { "@type": "ListItem", position: 2, name: "Resume builder", item: BUILDER_URL },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: questions.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ],
};
