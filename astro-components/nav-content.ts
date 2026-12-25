/**
 * The default content of TopNav's flyout panels — every label, read off the DS
 * Figma set `Top nav flyout` (`1852:1173`, variants `Menu=`), which was built on
 * 2026-12-04 from the page-experiments nav-menus trial (Learning file
 * `2981:8394`–`8905`). Copy is the frame's, word for word, except the frame's
 * typos, which Ball rules are fixed on sight (2026-12-02): "Fine a Reseller" is
 * "Find a Reseller", "Scrape Web Pages fot Data" is "for Data".
 *
 * DATA ONLY — no class strings. A panel takes its own slice as a prop, defaulting
 * to the export below, so a consumer can change any label or href without
 * forking the component. Every href defaults to `#`: the frame names no URLs.
 */

export interface NavLink {
  label: string;
  href?: string;
}

/** A headed, railed list of links. */
export interface NavLinkGroup {
  heading: string;
  links: NavLink[];
}

const links = (...labels: string[]): NavLink[] => labels.map((label) => ({ label }));

/* ── PRODUCTS — `1852:1167` ──────────────────────────────────────────────── */

export type ProductAccent = 'primary' | 'accent-1' | 'accent-2' | 'accent-3';
export type ProductElement =
  | 'pdf' | 'word' | 'xl' | 'ppt' | 'ocr' | 'barcode' | 'qr' | 'zip' | 'print' | 'webscraper';

/* ── PRODUCT ACCENTS — the ONE table ────────────────────────────────────────
   The colour of a product name's coloured half: the PDF in IRONPDF. Read off
   the Products flyout 1852:1167 and confirmed by Ball 2026-12-07 ("Iron > PDF
   (สีชมพู), Word (สีฟ้า), Barcode (สีเขียว)"). Every component that draws a
   product name takes its colour from here, never from its own default:
   ProductFooterMenu painted IRONOCR pink for a day because it did.

   `satisfies Record<ProductElement, …>` makes a product added to the union
   without a colour a type error, not a silent pink. */
export const productAccents = {
  pdf: 'primary',
  ppt: 'primary',
  word: 'accent-3',
  ocr: 'accent-3',
  xl: 'accent-2',
  barcode: 'accent-2',
  qr: 'accent-2',
  print: 'accent-1',
  zip: 'accent-1',
  webscraper: 'accent-1',
} as const satisfies Record<ProductElement, ProductAccent>;

/* Logo's short mark keys and the names a page writes, onto the element keys. */
const PRODUCT_ALIASES: Record<string, ProductElement> = {
  wd: 'word', bc: 'barcode', prt: 'print', ws: 'webscraper', excel: 'xl', powerpoint: 'ppt', scraper: 'webscraper',
};

/** A product's accent by any name it goes by — an element key (`word`), a
 *  mark key (`wd`), or the displayed suffix (`WORD`, `IronWord`). Undefined
 *  for anything that is not one of the ten products (the suite, the brand). */
export function productAccent(name: string | undefined): ProductAccent | undefined {
  if (!name) return undefined;
  const k = name.toLowerCase().replace(/^iron/, '').replace(/[^a-z]/g, '');
  const el = (k in productAccents ? k : PRODUCT_ALIASES[k]) as ProductElement | undefined;
  return el ? productAccents[el] : undefined;
}

/** The CSS colour for an accent: `var(--color-primary)` or `var(--color-accent-n)`. */
export const accentColor = (a: ProductAccent): string => (a === 'primary' ? 'var(--color-primary)' : `var(--color-${a})`);

export interface ProductsContent {
  suite: { desc: string; cta: NavLink };
  columns: {
    heading: string;
    /** `accent` overrides the colour; leave it out and `productAccents[el]` decides. */
    products: { el: ProductElement; suffix: string; accent?: ProductAccent; desc: string; href?: string }[];
  }[];
  donate: string;
  freeTools: { heading: string; links: NavLink[] };
}

export const productsContent: ProductsContent = {
  suite: { desc: 'All 10 .NET Libraries', cta: { label: 'Save 70% with Iron Suite' } },
  columns: [
    {
      heading: 'Document Editing',
      products: [
        { el: 'pdf', suffix: 'PDF', desc: 'Create, Edit, & Convert PDFs' },
        { el: 'word', suffix: 'WORD', desc: 'Create & Edit DOCX Word Files' },
        { el: 'xl', suffix: 'XL', desc: 'Read & Write Excel Spreadsheets' },
        { el: 'ppt', suffix: 'PPT', desc: 'Create & Edit PPT Presentations' },
      ],
    },
    {
      heading: 'Imaging & Recognition',
      products: [
        { el: 'ocr', suffix: 'OCR', desc: 'OCR Image Text in 125 Languages' },
        { el: 'barcode', suffix: 'BARCODE', desc: 'Read & Write Barcode Formats' },
        { el: 'qr', suffix: 'QR', desc: 'Read & Write QR Codes' },
      ],
    },
    {
      heading: 'Utilities',
      products: [
        { el: 'print', suffix: 'PRINT', desc: 'Print Document' },
        { el: 'zip', suffix: 'ZIP', desc: 'Zip & Unzip Archives' },
        { el: 'webscraper', suffix: 'WEBSCRAPER', desc: 'Scrape Web Pages for Data' },
      ],
    },
  ],
  donate: 'Every Iron Suite Donates',
  freeTools: { heading: 'Free Tools:', links: links('IronDrawing', 'IronFreetools') },
};

/* ── ENTERPRISE — `1852:1168` ────────────────────────────────────────────── */

export interface EnterpriseContent {
  heading: string;
  suiteCta: NavLink;
  secureDoc: { desc: string; href?: string };
  procurement: NavLinkGroup;
  sales: { heading: string; title: string; sub: string; cta: NavLink; teamLabel: string };
  strip: { prompt: string; link: NavLink };
}

export const enterpriseContent: EnterpriseContent = {
  heading: 'Iron For Enterprise',
  suiteCta: { label: 'View Enterprise Licensing' },
  secureDoc: { desc: 'PDF Security & Compliance' },
  procurement: {
    heading: 'Procurement Resources',
    links: links('Licensing Options', 'Purchasing Guide', 'Trust Center', 'Privacy Info'),
  },
  sales: {
    heading: 'Contact Sales',
    title: 'Talk to our experts',
    sub: 'Online 24/5',
    cta: { label: 'Contact Sales' },
    teamLabel: 'Our sales team',
  },
  strip: { prompt: 'Building for Enterprise?', link: { label: 'Start Enterprise Trial' } },
};

/** The four sales faces, `nav-sales-face-<n>.png`, each as `1852:1167`'s Contact
 *  Sales column crops it inside a 48 circle: the node's own offsets and sizes,
 *  and the first face's −4.22° rotation. Read by NavEnterprisePanel and by
 *  ProductSiteMenu's Enterprise card (#23), so the two crop the same photograph
 *  the same way. Inline styles, not classes: each crop is one face's alone. */
export const salesFaces: readonly string[] = [
  'left:-18.37px; top:-12.65px; width:75.83px; height:75.83px; rotate:-4.22deg',
  'left:-12.9px; top:-4px; width:89.1px; height:127.8px',
  'left:-9px; top:-9px; width:66px; height:65.4px',
  'left:-19px; top:-10px; width:88px; height:84px',
];

/* ── LICENSING — `1852:1169` ─────────────────────────────────────────────── */

/** The 20px product marks, `mark-<file>.svg` in `docs/assets/`. */
export type ProductMark = 'pdf' | 'wd' | 'xl' | 'ppt' | 'ocr' | 'bc' | 'qr' | 'zip' | 'prt' | 'ws';

export interface LicensingContent {
  heading: string;
  suite: NavLink;
  enterprise: NavLink;
  pricing: NavLink;
  /** Filled ACROSS the rows of a two-column grid, in this order. */
  products: (NavLink & { mark: ProductMark })[];
  help: { prompt: string; link: NavLink };
  columns: NavLinkGroup[][];
}

export const licensingContent: LicensingContent = {
  heading: 'Licenses',
  suite: { label: 'Iron Suite' },
  enterprise: { label: 'Enterprise' },
  pricing: { label: 'Pricing by Product' },
  products: [
    { label: 'IronPDF', mark: 'pdf' },
    { label: 'IronWord', mark: 'wd' },
    { label: 'IronXL', mark: 'xl' },
    { label: 'IronPPT', mark: 'ppt' },
    { label: 'IronOCR', mark: 'ocr' },
    { label: 'IronBarcode', mark: 'bc' },
    { label: 'IronQR', mark: 'qr' },
    { label: 'IronZIP', mark: 'zip' },
    { label: 'IronPrint', mark: 'prt' },
    { label: 'IronWebScraper', mark: 'ws' },
  ],
  help: { prompt: 'Need help choosing a license?', link: { label: 'Contact Sales' } },
  columns: [
    [
      { heading: 'Buying From US', links: links('Purchasing Guide', 'Secure Payments', 'Find a Reseller', 'Contact Sales') },
      { heading: 'Migration to us', links: links('Migration Hub', 'Competitor Trade-In', 'Open-Source Trade-In') },
    ],
    [
      { heading: 'Why Choose US', links: links('Sell It to Your Boss', 'ROI Calculator', 'Trust Center', 'Case Studies') },
      { heading: 'Programs', links: links('Startup Impact Grant', 'Eco Grant') },
    ],
  ],
};

/* ── ABOUT US — `1852:1172` ──────────────────────────────────────────────── */

/** Four columns, each a stack of groups; the last column is the wide one. */
export const aboutContent: NavLinkGroup[][] = [
  [{ heading: 'Who We Are', links: links('Our Company', 'Company News', '1% for the Planet', 'Beta Program', 'Award & Recognition', 'Careers') }],
  [
    { heading: 'Our Customers', links: links('Customer', 'Case Studies') },
    { heading: 'Learn', links: links('Iron Academy', 'White Papers', 'Webinars') },
  ],
  [
    { heading: 'Partner With Us', links: links('Consulting Partners', 'Technology Partners', 'Reseller Partners') },
    { heading: 'Join Our Expert Network', links: links('Microsoft MVPs', 'Content Creators', 'Affiliates') },
  ],
  [
    {
      heading: 'Industries',
      links: links(
        'Government & Public Services', 'Healthcare & Pharmaceuticals', 'Financial Services & Insurance',
        'Legal & Professional Services', 'Construction & Agriculture', 'Logistics & Transportation',
        'Manufacturing & Automotive', 'Education & Charity', 'Retail',
      ),
    },
  ],
];

/* ── CONTACT US — `1852:1170` ────────────────────────────────────────────── */

export type ContactChannelIcon = 'phone' | 'envelope' | 'whatsapp' | 'messageLines';
/** Each channel's glyph colour is the frame's own primitive, one per channel. */
export type ContactChannelTint = 'iron-orange-700' | 'iron-blue-600' | 'iron-green-600' | 'primary';

export interface ContactContent {
  heading: string;
  links: NavLink[];
  channels: (NavLink & { icon: ContactChannelIcon; tint: ContactChannelTint; hot?: boolean })[];
  address: string;
}

export const contactContent: ContactContent = {
  heading: 'Contact Us',
  links: links('Sales', 'Support', 'Partnerships', 'Corporate'),
  channels: [
    { label: '+1 (312) 500-3060', href: 'tel:+13125003060', icon: 'phone', tint: 'iron-orange-700' },
    { label: 'Send an Email', icon: 'envelope', tint: 'iron-blue-600' },
    { label: 'WhatsApp', icon: 'whatsapp', tint: 'iron-green-600' },
    /* Pink at rest, label and glyph — Ball, 2026-12-02. */
    { label: 'Live Chat 24/5', icon: 'messageLines', tint: 'primary', hot: true },
  ],
  address: '205 N. Michigan Ave. Chicago, IL 60611, USA',
};

/* ── LANGUAGE — `1852:1171` ──────────────────────────────────────────────── */

/** Filled ACROSS a 2-column grid. Each name in its own language, so each carries `lang`. */
export interface LanguageOption extends NavLink {
  lang: string;
  current?: boolean;
}

export const languageContent: { heading: string; languages: LanguageOption[] } = {
  heading: 'Language',
  languages: [
    { label: 'English', lang: 'en', current: true },
    { label: 'Español', lang: 'es' },
    { label: 'Deutsch', lang: 'de' },
    { label: 'Français', lang: 'fr' },
    { label: '日本語', lang: 'ja' },
    { label: '한국어', lang: 'ko' },
    { label: 'Polski', lang: 'pl' },
    { label: 'Português', lang: 'pt' },
    { label: 'Türkçe', lang: 'tr' },
    { label: '中文', lang: 'zh-Hans' },
    { label: '繁體中文', lang: 'zh-Hant' },
  ],
};

/* ── ProductMenu dropdowns — `Product menu dropdown` `1852:1179` ─────────────
   Each `Menu=` variant (Pricing 1852:1174, Features 1852:1175, Resources
   1852:1176, Docs 1852:1177, Start for Free 1852:1178). The Resources glyphs are
   the final frame's (2026-12-02): scale-balanced, arrow-right-arrow-left and
   book-open-cover. The labels are IronPDF's; a consumer passes its own product's. */

/** A key of `icons` in `icons.ts`, or one of the two marks FA does not draw. */
export type MenuRowIcon = import('./icons').IconName | 'nuget' | 'windows';

export interface MenuRow extends NavLink {
  icon: MenuRowIcon;
  /** Opens elsewhere: draws the ↗ square at the row's end (Docs › API Reference). */
  external?: boolean;
}

export interface MenuContent {
  /** A tinted row ABOVE the list (the CTA's Start Free Trial). */
  lead?: MenuRow;
  rows: MenuRow[];
  /** Rows nested on a rail under the FIRST row (Features › Overview). */
  nested?: MenuRow[];
  /** A tinted row BELOW the list (Pricing, Docs). */
  foot?: MenuRow;
  /** The sheet's width off its node: 280 Pricing / Resources, 250 Docs, 220 Features, 210 the CTA. */
  width: number;
}

export const productMenuContent = {
  pricing: {
    width: 280,
    rows: [
      { label: 'License Pricing', icon: 'awardSimple' },
      { label: 'Enterprise', icon: 'buildingsRegular' },
      { label: 'Renewals & Upgrades', icon: 'arrowsRotateReverse' },
      { label: 'EULA', icon: 'scroll' },
      { label: 'How to Use License Keys', icon: 'circleQuestion' },
    ],
    foot: { label: 'Start Free Trial', icon: 'keyRegular' },
  },
  features: {
    width: 220,
    rows: [{ label: 'Overview', icon: 'grid2' }],
    nested: [
      { label: 'Create', icon: 'filePlus' },
      { label: 'Convert', icon: 'arrowsRetweet' },
      { label: 'Edit', icon: 'penToSquareRegular' },
      { label: 'Organize', icon: 'sitemap' },
      { label: 'Secure', icon: 'shieldCheck' },
      { label: 'Others', icon: 'circleEllipsis' },
    ],
  },
  resources: {
    width: 280,
    rows: [
      { label: 'Why IronPDF', icon: 'circleQuestion' },
      { label: 'Competitor Comparisons', icon: 'scaleBalanced' },
      { label: 'Performance Benchmarks', icon: 'chartLineUp' },
      { label: 'Migration Guides', icon: 'arrowRightArrowLeft' },
      { label: 'Case Studies', icon: 'bookOpenCover' },
      { label: 'Blog', icon: 'newspaper' },
    ],
  },
  docs: {
    width: 250,
    rows: [
      { label: 'Get Started', icon: 'rocketLaunch' },
      { label: 'AI Agents', icon: 'robot' },
      { label: 'Tutorials', icon: 'graduationCapRegular' },
      { label: 'How-Tos', icon: 'circleQuestion' },
      { label: 'Code Examples', icon: 'code' },
      { label: 'Online Demo', icon: 'displayCode' },
      { label: 'Troubleshooting', icon: 'wrenchRegular' },
      { label: 'API Reference', icon: 'plug', external: true },
    ],
    foot: { label: 'Product Changelog', icon: 'arrowsRotateRegular' },
  },
  cta: {
    width: 210,
    lead: { label: 'Start Free Trial', icon: 'keySolid' },
    rows: [
      { label: 'NuGet Download', icon: 'nuget' },
      { label: 'DLL Download', icon: 'download' },
      { label: 'Windows Installer', icon: 'windows' },
    ],
  },
} satisfies Record<string, MenuContent>;

/** A row of ProductMenu's platform switcher (Figma `Platform dropdown`, 2115:985). */
export interface PlatformLink extends NavLink {
  /** Which mark: `platform-<icon>.svg` on hover and `platform-<icon>-fade.svg` at rest, in `docs/assets/`. */
  icon: 'dotnet' | 'java' | 'python' | 'nodejs';
  /** The platform this page is about: the switcher's own label. The first row when none is. */
  active?: boolean;
}

/** The four platforms, in the frame's order. Spread one to add `href` or `active`. */
export const productPlatforms: PlatformLink[] = [
  { label: '.NET', icon: 'dotnet' },
  { label: 'Java', icon: 'java' },
  { label: 'Python', icon: 'python' },
  { label: 'Node.js', icon: 'nodejs' },
];

/* ── Phone menus (ProductMenu `drawer` / `site` / `search`) ──────────────────
   Below 769 the product bar's burger opens a drawer, its # tab a site menu and
   its glass a search sheet. Moved in 2026-12-04 from the stakeholder-approved
   page-experiments trial. No Figma frame: Ball's mobile-menu canvas (claude.ai
   "Iron Mobile Menu Wireframes") and the bar node mesMlipWEsPONvRRRHtVQP
   13:2687 are the sources, and every label here comes from the desktop data
   above, so a label renamed there is renamed on the phone too. */

/** A drawer group's mask glyph, `nav-phone-<name>.svg` in `docs/assets/`; `null` uses `icons.bookOpenCover`. */
export type PhoneGroupIcon = 'pricing' | 'features' | 'docs' | null;

export interface PhoneGroup {
  id: string;
  label: string;
  icon: PhoneGroupIcon;
  rows: MenuRow[];
  /** Docs fills two columns, DOWN the columns. */
  cols: 1 | 2;
}

/** The drawer's four groups: the desktop dropdowns, flattened. Search reads the same list. */
export const phoneGroups: PhoneGroup[] = [
  { id: 'pricing', label: 'Pricing', icon: 'pricing', rows: productMenuContent.pricing.rows, cols: 1 },
  { id: 'features', label: 'Features', icon: 'features', rows: [...productMenuContent.features.rows, ...productMenuContent.features.nested], cols: 1 },
  { id: 'resources', label: 'Resources', icon: null, rows: productMenuContent.resources.rows, cols: 1 },
  { id: 'docs', label: 'Docs', icon: 'docs', rows: [...productMenuContent.docs.rows, productMenuContent.docs.foot], cols: 2 },
];

/** The site menu's last level, the phone's Customer HUB Login (desktop: LoginFlyout). */
export const hubContent: NavLinkGroup = {
  heading: 'Customer HUB',
  links: links('View your Ticket', 'View your License'),
};

/* ── PRODUCT FOOTER MENU — `Product footer menu` 1823:1085 ─────────────────
   The IronPDF footer menu, as the frame draws it. Every label is the frame's
   own; the hrefs are not drawn, so they are left out (rendered as `#`). */

/** A footer-menu link's leading glyph, from `icons.ts` (exported off 1823:1085). */
export type FooterMenuIcon = 'nuget' | 'download' | 'windows' | 'sparkles' | 'key';

export interface FooterMenuLink extends NavLink {
  /** A 14px glyph before the label. */
  icon?: FooterMenuIcon;
  /** `primary` paints the row in brand pink, as the frame does the NuGet download. */
  tone?: 'primary';
  /** A solid caret after the label, as the frame draws on Download DLL. */
  caret?: boolean;
}

export interface FooterMenuColumn {
  heading: string;
  links: FooterMenuLink[];
  /** The slot that may replace this column's links; `col-<n>` (1-based) when unset. */
  slot?: string;
}

/** The frame's five columns — ProductFooterMenu's default `columns`. The
 *  lockup and tagline defaults are literal props on the component itself. */
export const productFooterMenuColumns: FooterMenuColumn[] = [
    { heading: 'Documentation', links: links('Features', 'Get Started', 'AI Agents', 'Code Examples', 'How-Tos', 'API Reference', 'Demos', 'Blog', 'Product Brochure', 'AI-Friendly Product Fact Sheet') },
    { heading: 'Tutorials', links: links('HTML to PDF', 'Creating PDFs', 'Converting PDFs', 'Editing PDFs', 'Organize PDFs', 'Sign and Secure PDFs') },
    { heading: 'VS Alternatives', links: links('IronPDF vs Aspose', 'IronPDF vs Syncfusion', 'IronPDF vs iText', 'IronPDF vs Apryse', 'IronPDF vs QuestPDF', 'IronPDF vs Nutrient', 'IronPDF vs PuppeteerSharp') },
    { heading: 'Licensing', links: links('Buy a License', 'Enterprise', 'Renewals & Upgrades', 'EULA', 'Using License Keys', 'Find a Reseller') },
    {
      heading: 'Try IronPDF Free',
      links: [
        { label: 'Download on NuGet', icon: 'nuget', tone: 'primary' },
        { label: 'Download DLL', icon: 'download', caret: true },
        { label: 'Download Windows Installer', icon: 'windows' },
        { label: 'AI Agent Skill.md', icon: 'sparkles' },
        { label: 'Start Free Trial', icon: 'key' },
      ],
    },
];
