/**
 * Content for the brand guidelines pages under /brand/. Each page renders one
 * or more section components from src/components/brand/sections/, and those
 * read their copy and specimens from here so the topic pages and the
 * combined print guide stay in step.
 *
 * scripts/audit/brand-tokens.ts checks every hex in this file against the
 * palette in global.css.
 */

export const quickColors = [
  {
    name: 'Ember',
    hex: '#E5471A',
    use: 'Brand orange for buttons and highlights. Put Ink text on it.',
  },
  { name: 'Ink', hex: '#0F1115', use: 'Text, and backgrounds for dark sections.' },
  { name: 'Paper', hex: '#F7F4EC', use: 'Default background.' },
  {
    name: 'Ember text',
    hex: '#BF3A10',
    use: 'Orange text and links on Paper or white (the Primary ink token).',
  },
];

export const boilerplate = [
  {
    label: 'Short',
    text: 'Las Vegans for Better Transit (LVBT) is a Las Vegas nonprofit that advocates for world-class public transportation and the land use that makes it work.',
  },
  {
    label: 'Standard',
    text: 'Las Vegans for Better Transit (LVBT) is a 501(c)(3) nonprofit that advocates for world-class public transportation and supportive land use policies in the Las Vegas metropolitan area through public education, community outreach, and coalition building. Learn more at lasvegasfortransit.org.',
  },
];

export const principles = [
  {
    title: 'Bold',
    body: 'State the position and the ask clearly. Do not hedge on positions LVBT has already taken.',
  },
  {
    title: 'Trustworthy',
    body: 'Cite sources, use plain labels, and keep the structure consistent so readers know where each claim comes from and what to do next.',
  },
  {
    title: 'Approachable',
    body: 'Write for riders, neighbors, students, workers, and first-time volunteers. Do not assume the reader already follows transit policy.',
  },
  {
    title: 'Fun',
    body: 'Humor, color, and energy are welcome when they help people pay attention. Keep the facts and the ask accurate.',
  },
];

export const inspirations = [
  {
    handle: '@so.informed',
    role: 'Clean and structured',
    body: 'A national news account built mostly from well-organized text. A good reference for restraint and clear hierarchy.',
  },
  {
    handle: '@moreperfectunion',
    role: 'Bold and vibrant',
    body: 'A labor-focused publication with loud, graphic-driven design. A good reference for using color and scale on serious topics.',
  },
];

export const colors = [
  {
    id: 'primary',
    name: 'Primary / On primary',
    token: '--color-primary',
    hex: '#E5471A',
    pairedToken: '--color-on-primary',
    pairedName: 'On primary',
    text: '#0F1115',
    role: 'Primary action color paired with the required text and icon color.',
    use: 'Use this pair for selected states, live badges, orange buttons, and any primary surface with words or icons on it.',
  },
  {
    id: 'primary-container',
    name: 'Primary container / On primary container',
    token: '--color-primary-container',
    hex: '#FFE9D6',
    pairedToken: '--color-on-primary-container',
    pairedName: 'On primary container',
    text: '#0F1115',
    role: 'Warm supporting surface paired with its readable foreground.',
    use: 'Use this pair for notes, chips, specimens, and quiet support areas that still need to feel tied to Ember.',
  },
  {
    id: 'primary-ink',
    name: 'Primary ink on Surface',
    token: '--color-primary-ink',
    hex: '#BF3A10',
    pairedToken: '--color-surface',
    pairedName: 'On surface',
    text: '#F7F4EC',
    sampleBackground: '#F7F4EC',
    sampleText: '#BF3A10',
    role: 'Accessible orange for links, inline emphasis, and small text on the base surface.',
    use: 'Use it when orange itself is the text color. Do not use it as the foreground on Primary.',
  },
  {
    id: 'surface',
    name: 'Surface / On surface',
    token: '--color-surface',
    hex: '#F7F4EC',
    pairedToken: '--color-on-surface',
    pairedName: 'On surface',
    text: '#0F1115',
    role: 'The default reading surface and text color for the site.',
    use: 'Use it for long-form pages, guidance, documents, and most UI.',
  },
  {
    id: 'slab',
    name: 'Slab / On slab',
    token: '--color-slab',
    hex: '#0F1115',
    pairedToken: '--color-on-slab',
    pairedName: 'On slab',
    text: '#F7F4EC',
    role: 'The dark surface pair for major statements and immersive sections.',
    use: 'Use it when the information needs weight or permanence. Full dark bands should mark real transitions.',
  },
];

export interface LogoAsset {
  id: string;
  format: 'SVG' | 'PNG';
  href: string;
  filename: string;
  sizePx?: number;
  descriptor?: string;
  recommended?: boolean;
}

export interface LogoFamily {
  id: string;
  name: string;
  themes: {
    id: string;
    name: string;
    surface: string;
    specimen: string;
    specimenClass: string;
    assets: LogoAsset[];
  }[];
}

export const logoFamilies: LogoFamily[] = [
  {
    id: 'mark',
    name: 'LVBT mark',
    themes: [
      {
        id: 'light',
        name: 'Light',
        surface: 'Use on Paper, white, and soft orange fields.',
        specimen: '/brand/lvbt-logo.svg',
        specimenClass: 'bg-primary-soft text-on-primary-container',
        assets: [
          {
            id: 'svg',
            format: 'SVG',
            href: '/brand/lvbt-logo.svg',
            filename: 'lvbt-logo.svg',
            recommended: true,
          },
          {
            id: 'png-128',
            format: 'PNG',
            sizePx: 128,
            href: '/brand/lvbt-logo-128.png',
            filename: 'lvbt-logo-128.png',
          },
          {
            id: 'png-256',
            format: 'PNG',
            sizePx: 256,
            href: '/brand/lvbt-logo-256.png',
            filename: 'lvbt-logo-256.png',
          },
          {
            id: 'png-512',
            format: 'PNG',
            sizePx: 512,
            href: '/brand/lvbt-logo-512.png',
            filename: 'lvbt-logo-512.png',
          },
        ],
      },
      {
        id: 'dark',
        name: 'Dark',
        surface: 'Use on Ink, dark photos, and night-event graphics.',
        specimen: '/brand/lvbt-logo-dark.svg',
        specimenClass: 'bg-[var(--ink)]',
        assets: [
          {
            id: 'svg',
            format: 'SVG',
            descriptor: 'dark',
            href: '/brand/lvbt-logo-dark.svg',
            filename: 'lvbt-logo-dark.svg',
            recommended: true,
          },
          {
            id: 'png-128',
            format: 'PNG',
            descriptor: 'dark',
            sizePx: 128,
            href: '/brand/lvbt-logo-dark-128.png',
            filename: 'lvbt-logo-dark-128.png',
          },
          {
            id: 'png-256',
            format: 'PNG',
            descriptor: 'dark',
            sizePx: 256,
            href: '/brand/lvbt-logo-dark-256.png',
            filename: 'lvbt-logo-dark-256.png',
          },
          {
            id: 'png-512',
            format: 'PNG',
            descriptor: 'dark',
            sizePx: 512,
            href: '/brand/lvbt-logo-dark-512.png',
            filename: 'lvbt-logo-dark-512.png',
          },
        ],
      },
    ],
  },
  {
    id: 'wordmark',
    name: 'Wordmark',
    themes: [
      {
        id: 'light',
        name: 'Light',
        surface: 'Use on Paper, white, and soft orange fields.',
        specimen: '/brand/lvbt-wordmark.svg',
        specimenClass: 'bg-[var(--paper)]',
        assets: [
          {
            id: 'svg',
            format: 'SVG',
            descriptor: 'wordmark',
            href: '/brand/lvbt-wordmark.svg',
            filename: 'lvbt-wordmark.svg',
            recommended: true,
          },
          {
            id: 'png-512',
            format: 'PNG',
            descriptor: 'wordmark',
            sizePx: 512,
            href: '/brand/lvbt-wordmark-512.png',
            filename: 'lvbt-wordmark-512.png',
          },
          {
            id: 'png-1024',
            format: 'PNG',
            descriptor: 'wordmark',
            sizePx: 1024,
            href: '/brand/lvbt-wordmark-1024.png',
            filename: 'lvbt-wordmark-1024.png',
          },
          {
            id: 'png-2048',
            format: 'PNG',
            descriptor: 'wordmark',
            sizePx: 2048,
            href: '/brand/lvbt-wordmark-2048.png',
            filename: 'lvbt-wordmark-2048.png',
          },
        ],
      },
      {
        id: 'dark',
        name: 'Dark',
        surface: 'Use on Ink, dark photos, and night-event graphics.',
        specimen: '/brand/lvbt-wordmark-dark.svg',
        specimenClass: 'bg-[var(--ink)]',
        assets: [
          {
            id: 'svg',
            format: 'SVG',
            descriptor: 'dark wordmark',
            href: '/brand/lvbt-wordmark-dark.svg',
            filename: 'lvbt-wordmark-dark.svg',
            recommended: true,
          },
          {
            id: 'png-512',
            format: 'PNG',
            descriptor: 'dark wordmark',
            sizePx: 512,
            href: '/brand/lvbt-wordmark-dark-512.png',
            filename: 'lvbt-wordmark-dark-512.png',
          },
          {
            id: 'png-1024',
            format: 'PNG',
            descriptor: 'dark wordmark',
            sizePx: 1024,
            href: '/brand/lvbt-wordmark-dark-1024.png',
            filename: 'lvbt-wordmark-dark-1024.png',
          },
          {
            id: 'png-2048',
            format: 'PNG',
            descriptor: 'dark wordmark',
            sizePx: 2048,
            href: '/brand/lvbt-wordmark-dark-2048.png',
            filename: 'lvbt-wordmark-dark-2048.png',
          },
        ],
      },
    ],
  },
];

export const typeSamples = [
  {
    name: 'Display large',
    className: 'text-display-lg',
    spec: 'text-display-lg · 40–88px · weight 900',
    sample: 'We need you in the room.',
    use: 'Use for the largest home-page or campaign moments only.',
  },
  {
    name: 'Display medium',
    className: 'text-display-md',
    spec: 'text-display-md · 36–72px · weight 800',
    sample: 'Brand',
    use: 'Use for page titles on major reference, contact, project, and utility pages.',
  },
  {
    name: 'Display small',
    className: 'text-display-sm',
    spec: 'text-display-sm · 30–48px · weight 800',
    sample: 'About Las Vegans for Better Transit',
    use: 'Use when a title needs display weight but must fit longer civic or organizational names.',
  },
  {
    name: 'Headline large',
    className: 'text-headline-lg',
    spec: 'text-headline-lg · 28–44px · weight 800',
    sample: 'Show up with facts and neighbors.',
    use: 'Use for top-level sections, feature cards, explainers, and strong page breaks.',
  },
  {
    name: 'Headline medium',
    className: 'text-headline-md',
    spec: 'text-headline-md · 28px · weight 800',
    sample: 'Logos',
    use: 'Use for sticky guide section headers and compact page-level headings.',
  },
  {
    name: 'Headline small',
    className: 'text-headline-sm',
    spec: 'text-headline-sm · 24px · weight 700',
    sample: 'Personality',
    use: 'Use for nested section headings that still need more presence than a title role.',
  },
  {
    name: 'Title',
    className: 'text-title-lg',
    spec: 'text-title-lg · 20–24px · weight 700',
    sample: 'Next organizing meeting',
    use: 'Use for cards, rows, buttons, compact panels, and asset names.',
  },
  {
    name: 'Body large',
    className: 'text-body-lg',
    spec: 'text-body-lg · 18–20px · weight 400',
    sample: 'Transit advocacy works when the stakes are specific and the ask is easy to repeat.',
    use: 'Use for ledes, section intros, prominent summaries, and short explanatory copy that leads a page or section.',
  },
  {
    name: 'Body medium',
    className: 'text-body-md',
    spec: 'text-body-md · 16px · weight 400',
    sample: 'Better transit is easier to support when people can connect it to daily life.',
    use: 'Use for default paragraphs, card descriptions, prose blocks, and standard explanatory copy.',
  },
  {
    name: 'Body small',
    className: 'text-body-sm',
    spec: 'text-body-sm · 14px · weight 400',
    sample: 'Updated July 2026 · Program notes',
    use: 'Use for metadata, captions, helper text, secondary notes, dates, status text, and compact support copy.',
  },
];

// Type roles grouped into MD3 families. Each family opens its own subsection
// with a short guideline, then shows the sizes within it — so Typography reads
// as guidance, not a flat specimen list. `includes` pulls the matching entries
// out of `typeSamples` so specimen copy stays in one place.
export const typeFamilies = [
  {
    name: 'Display',
    includes: ['Display large', 'Display medium', 'Display small'],
    guidance:
      'The largest type. Use it for page titles and the biggest home-page or campaign headlines. Keep it to a few words. If the line needs punctuation to make sense, use a headline size instead.',
  },
  {
    name: 'Headline',
    includes: ['Headline large', 'Headline medium', 'Headline small'],
    guidance:
      'Use for section headings. A headline should tell the reader what the section is about, so prefer a specific statement over a generic label.',
  },
  {
    name: 'Title',
    includes: ['Title'],
    guidance:
      'Use for the names of cards, rows, buttons, and files. Follow a title with body text that explains it.',
  },
  {
    name: 'Body',
    includes: ['Body large', 'Body medium', 'Body small'],
    guidance:
      'Use for running text. Body large is for introductions, body medium for most paragraphs, and body small for captions and metadata.',
  },
];

export const voiceGuidelines = [
  {
    title: 'Know your audience',
    paragraphs: [
      'This is the first rule. A county commissioner, a reporter, a high-school student, and a tired rider at a bus stop may all need the same message delivered in different ways.',
      'Stay professional, but do not confuse professional with formal. Use the language, pace, and amount of context that helps the audience understand the point without feeling talked down to.',
    ],
    examples: [
      {
        context: 'Community event',
        note: 'Residents at a booth or neighborhood meeting. Keep it warm and concrete so people feel invited to talk.',
        vague:
          'Attend our upcoming policy education session regarding regional mobility priorities.',
        specific: 'Come talk about better buses, safer stops, and what Clark County can do next.',
      },
      {
        context: 'Public official',
        note: 'A commissioner or staffer with little time. Lead with the specific ask and what it prevents.',
        vague: 'We urge policymakers to consider the importance of multimodal investment.',
        specific:
          'Please support a 2027 transit funding bill so RTC can avoid service cuts and improve bus frequency.',
      },
      {
        context: 'Youth outreach',
        note: 'Students and young riders. Speak to their daily trips in plain, direct language.',
        vague: 'Participate in a discussion about transportation policy in Southern Nevada.',
        specific:
          'Want better buses to school, work, and events? Come tell us what needs to change.',
      },
    ],
  },
  {
    title: 'Write plainly',
    paragraphs: [
      'Write the way a rider who reads meeting agendas would explain the issue to a neighbor. Use short sentences, and use headings or bullets when there is a lot of detail.',
      'Spell out names before using abbreviations. Repeat the noun when “it,” “this,” or “that” could point to more than one thing.',
    ],
    examples: [
      {
        context: 'Jargon',
        note: 'Advocacy shorthand a newcomer would not follow. Say who does what in everyday words.',
        vague:
          'We are committed to empowering community stakeholders through multimodal mobility solutions.',
        specific:
          'We help riders, neighbors, and local partners organize for buses and trains that actually work.',
      },
      {
        context: 'Ambiguous reference',
        note: 'A pronoun with no clear referent. Name the noun so the sentence stands on its own.',
        vague: 'This will help them get there faster.',
        specific: 'More frequent buses help riders get to work and school with less waiting.',
      },
    ],
  },
  {
    title: 'Be specific',
    paragraphs: [
      'Name the route, meeting, vote, agency, deadline, street, or dollar amount when it matters.',
      'Specifics make the message credible and easier for someone to repeat in a meeting, a group chat, or testimony.',
    ],
    examples: [
      {
        context: 'Generic urgency',
        note: 'A big claim with no anchor. Name the actual political window or decision point.',
        vague: 'The time is now to transform transportation.',
        specific: 'The 2027 Legislature is the next real chance to fix RTC funding.',
      },
    ],
  },
  {
    title: 'Be informative',
    paragraphs: [
      'Give people enough information to understand the issue, not just the mood around it. Facts, dates, names, numbers, and sources make advocacy easier to trust.',
      'Keep posts short. Lead with the point, then add the context someone needs to decide whether to show up, share, donate, email, or keep reading.',
      'Explain local references when the audience may not know them. RTC, the County Commission, Carson City, a bill number, or a route name may need one plain sentence of context.',
    ],
    examples: [
      {
        context: 'Too vague',
        note: 'A mood with no facts. Give the number, the date, and who can act.',
        vague: 'Transit funding is a major issue and leaders need to do better.',
        specific:
          'RTC says it needs new revenue by 2027 to avoid deeper service cuts. The County Commission can ask the Legislature for that authority.',
      },
      {
        context: 'Too much at once',
        note: 'Every detail dumped together. Lead with the one point that matters.',
        vague:
          'RTC sales tax authority, farebox recovery, capital grants, operating deficits, and service-hour projections all intersect with the 2027 session.',
        specific:
          'RTC needs new operating money by 2027. Without it, the agency says bus service could get worse.',
      },
    ],
  },
  {
    title: 'Start with what matters',
    paragraphs: [
      'Lead with the thing people need first: the ask, deadline, decision, result, or reason to care.',
      'Every page, post, and flyer should make the next idea or next action easy to find.',
    ],
    examples: [
      {
        context: 'Link label',
        note: 'A vague destination. Say what someone will open or read.',
        vague: 'Learn more about our initiatives.',
        specific: 'Read the project brief.',
      },
    ],
  },
  {
    title: 'Use active verbs',
    paragraphs: [
      'Use verbs people recognize from real life: join, read, email, donate, RSVP.',
      'Buttons and links should say what opens or happens next.',
    ],
    examples: [
      {
        context: 'Signup action',
        note: 'A form label or button. Use the verb that matches the action.',
        vague: 'Submit your information to express interest in participating.',
        specific: 'Join the volunteer list.',
      },
    ],
  },
  {
    title: 'Match the moment',
    paragraphs: [
      'A voter guide can be calm. A deadline reminder can be urgent. A community win can have some joy. A youth event can sound more casual than a legislative memo.',
      'Adjust the tone to the setting, but keep the same core standard: clear, specific, useful, and human.',
    ],
    examples: [
      {
        context: 'Calm explainer',
        note: 'Background, not breaking news. Explain how it works without sounding an alarm.',
        vague: 'A major crisis is unfolding in our transportation system.',
        specific: 'Here is how RTC is funded, why the gap matters, and what could change in 2027.',
      },
      {
        context: 'Urgent deadline',
        note: 'A decision is hours away. State the moment and the single action to take.',
        vague: 'Important updates regarding our ongoing advocacy efforts.',
        specific: 'RTC is voting Thursday. Email the board before 5 PM.',
      },
      {
        context: 'Community win',
        note: 'A real result worth celebrating. Credit the people who made it happen.',
        vague: 'We are pleased to announce a positive development.',
        specific: 'You packed the room, and the board delayed the fare vote. That matters.',
      },
    ],
  },
  {
    title: 'Cut filler',
    paragraphs: [
      'Delete warm-up sentences, generic urgency, and lines that sound important but give the reader nothing to use.',
      'If a line does not help someone understand, decide, or act, cut it.',
    ],
    examples: [
      {
        context: 'Opening line',
        note: 'A sentence that sounds urgent but says nothing specific. Replace it with the event and action.',
        vague: 'In these unprecedented times, it is more important than ever to come together.',
        specific: 'Join us Thursday to plan testimony for the RTC board meeting.',
      },
    ],
  },
];

/** One entry in the brand guide navigation rail. */
export interface BrandContentsItem {
  id: string;
  label: string;
  /** Another guide page. Items without an href are sections on this page. */
  href?: string | undefined;
  /** The page being viewed; its in-page sections show as children. */
  current?: boolean | undefined;
  children?: BrandContentsItem[] | undefined;
}

export interface BrandPage {
  href: string;
  /** Short name for the guide navigation. */
  label: string;
  /** The page's h1. */
  title: string;
  /** One line for the overview's page directory and the meta description. */
  summary: string;
}

/** The guide's pages, in reading order. The overview comes first. */
export const brandPages: BrandPage[] = [
  {
    href: '/brand/',
    label: 'Overview',
    title: 'Brand Guidelines',
    summary:
      'How to use the Las Vegans for Better Transit name, logo, colors, type, and voice. Written for volunteers, partners, and press.',
  },
  {
    href: '/brand/logos/',
    label: 'Logos',
    title: 'Logos',
    summary: 'Logo versions, clear space, minimum sizes, co-branding, and downloads.',
  },
  {
    href: '/brand/name/',
    label: 'Name and boilerplate',
    title: 'Name and boilerplate',
    summary: 'How to write the name, and descriptions to paste into press releases and bios.',
  },
  {
    href: '/brand/voice/',
    label: 'Voice',
    title: 'Voice',
    summary: 'How LVBT sounds in writing, with examples for each audience.',
  },
  {
    href: '/brand/color/',
    label: 'Color',
    title: 'Color',
    summary: 'The palette, what each color is for, and its hex value.',
  },
  {
    href: '/brand/typography/',
    label: 'Typography',
    title: 'Typography',
    summary: 'Public Sans and the type sizes for headings and body text.',
  },
  {
    href: '/brand/layout/',
    label: 'Layout',
    title: 'Layout and visual style',
    summary: 'Alignment, spacing, buttons, and the overall look of LVBT materials.',
  },
];

/** The combined guide: every section on one page, for printing. */
export const brandPrintPage: BrandPage = {
  href: '/brand/print/',
  label: 'Full guide for printing',
  title: 'Brand Guidelines',
  summary:
    'Every section of the LVBT brand guidelines on one page, for printing or saving as a PDF.',
};

/** In-page sections of each guide page, for the navigation rail. */
export const brandSections = {
  quickStart: {
    id: 'quick-start',
    label: 'Quick start',
    children: [
      { id: 'quick-start-logo', label: 'Logo' },
      { id: 'quick-start-color', label: 'Colors' },
      { id: 'quick-start-font', label: 'Font' },
    ],
  },
  about: {
    id: 'foundations',
    label: 'About this guide',
    children: [{ id: 'principles', label: 'Personality' }],
  },
  name: [
    { id: 'name-usage', label: 'Writing the name' },
    { id: 'name-boilerplate', label: 'Boilerplate' },
  ],
  logos: [
    { id: 'logos-versions', label: 'Logo versions' },
    { id: 'logos-space', label: 'Space around logos' },
    { id: 'logos-size', label: 'Minimum sizes' },
    { id: 'logos-backgrounds', label: 'Backgrounds' },
    { id: 'logos-placement', label: 'Logo placement' },
    { id: 'logos-artwork', label: 'Logo artwork' },
    { id: 'logos-partners', label: 'Partner materials' },
    { id: 'logos-assets', label: 'Logo assets' },
  ],
  color: [{ id: 'color-in-practice', label: 'Color in practice' }],
  layout: [
    { id: 'layout-alignment', label: 'Alignment' },
    { id: 'layout-communications', label: 'Communication layouts' },
    { id: 'layout-spacing', label: 'Spacing and rhythm' },
    { id: 'layout-actions', label: 'Actions' },
  ],
  visualStyle: [{ id: 'visual-style-inspiration', label: 'Inspiration' }],
};
