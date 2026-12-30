/** The first page's facts and answers. The page shows them and scripts/prerender.mjs writes the same answers into its markup for
 * search engines, so the two cannot differ. Every line must be literally true of the builder as it is. */
import { FREE_PDF } from "./offer";

export const BUILDER_URL = "https://www.atshack.com/builder/";

export const priceNote = FREE_PDF.on
  ? ["The PDF is free in the ATSHack look, no watermark.", "Word or another look: $1.", "No subscription."]
  : ["Single-column, text-based PDF and Word. Free to build.", "$1 to download.", "No subscription."];
export const benefitsTitle = FREE_PDF.on ? "What you get" : "What you get for $1";
export const benefits = [
  FREE_PDF.on
    ? { title: "A free PDF", text: "Download the ATSHack look as a PDF for free, with no watermark." }
    : { title: "PDF and Word", text: "Both files for one price, named after you." },
  { title: "One column, real text", text: "Your jobs, dates and skills stay in the order a person reads them." },
  {
    title: "No account needed",
    text: "Your resume saves in this browser while you write. Sign in if you want it on your other devices.",
  },
  FREE_PDF.on
    ? {
        title: "Word and more looks, $1",
        text: "One payment opens the PDF and Word file of that resume in all four looks. No subscription.",
      }
    : { title: "No subscription", text: "You pay once, when you download. Downloading the same resume again costs nothing." },
];

export const questions = [
  {
    q: "Is the resume builder free?",
    a: FREE_PDF.on
      ? "Yes, in the ATSHack look: write your resume and download the PDF with no payment, no account and no watermark. The Word file and the other three looks cost $1 per resume, one time. That $1 covers the PDF and the Word file in every look. There is no subscription."
      : "Building is free: every look, every section and the live page. Downloading costs $1 per resume and gives you the PDF and the Word file. There is no subscription.",
  },
  {
    q: "Do I need an account?",
    a: FREE_PDF.on
      ? "No. You can write and download without signing in. The resume is kept in your browser, so come back in the same one. If you sign in, it is saved to your account too."
      : "No. You can write, pay and download without signing in. The resume is kept in your browser, so come back in the same one. If you sign in, it is saved to your account too.",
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
      description: FREE_PDF.on
        ? "Resume builder with four one-column looks. The PDF is free in the ATSHack look. The Word file and the other looks cost $1 per resume."
        : "Resume builder with four one-column looks. Free to build, $1 to download the PDF and Word file.",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Any, in a web browser",
      browserRequirements: "Requires JavaScript",
      offers: FREE_PDF.on
        ? [
            { "@type": "Offer", price: "0", priceCurrency: "USD", description: "The PDF in the ATSHack look." },
            {
              "@type": "Offer",
              price: "1.00",
              priceCurrency: "USD",
              description: "The PDF and Word file in any of the four looks, per resume, one time.",
            },
          ]
        : {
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
