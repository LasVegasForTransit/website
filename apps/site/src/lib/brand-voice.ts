/** Writing guidance and examples for /brand/voice/. */

/** The same message, written for three audiences. */
export const voiceAudiences = [
  {
    audience: 'Residents at an event',
    need: 'A warm, concrete invitation.',
    example: 'Come talk about better buses, safer stops, and what Clark County can do next.',
  },
  {
    audience: 'A public official',
    need: 'The ask first, and what it prevents.',
    example:
      'Please support a 2027 transit funding bill so RTC can avoid service cuts and improve bus frequency.',
  },
  {
    audience: 'Students and young riders',
    need: 'Their daily trips, in direct language.',
    example: 'Want better buses to school, work, and events? Come tell us what needs to change.',
  },
];

/** Writing rules, each with a weak line and a rewrite. */
export const voiceRules = [
  {
    rule: 'Use everyday words.',
    weak: 'We are committed to empowering community stakeholders through multimodal mobility solutions.',
    strong:
      'We help riders, neighbors, and local partners organize for buses and trains that actually work.',
  },
  {
    rule: 'Name the thing instead of writing “this” or “them.”',
    weak: 'This will help them get there faster.',
    strong: 'More frequent buses help riders get to work and school with less waiting.',
  },
  {
    rule: 'Tie urgency to a real decision.',
    weak: 'The time is now to transform transportation.',
    strong: 'The 2027 Legislature is the next real chance to fix RTC funding.',
  },
  {
    rule: 'Give the number, the date, and who can act.',
    weak: 'Transit funding is a major issue and leaders need to do better.',
    strong:
      'RTC says it needs new revenue by 2027 to avoid deeper service cuts. The County Commission can ask the Legislature for that authority.',
  },
  {
    rule: 'Lead with one point.',
    weak: 'RTC sales tax authority, farebox recovery, capital grants, operating deficits, and service-hour projections all intersect with the 2027 session.',
    strong:
      'RTC needs new operating money by 2027. Without it, the agency says bus service could get worse.',
  },
  {
    rule: 'Say what a link opens.',
    weak: 'Learn more about our initiatives.',
    strong: 'Read the project brief.',
  },
  {
    rule: 'Use the verb for the action.',
    weak: 'Submit your information to express interest in participating.',
    strong: 'Join the volunteer list.',
  },
  {
    rule: 'Cut warm-up lines.',
    weak: 'In these unprecedented times, it is more important than ever to come together.',
    strong: 'Join us Thursday to plan testimony for the RTC board meeting.',
  },
];

/** How the tone shifts with the moment. */
export const voiceTones = [
  {
    moment: 'Background explainer',
    tone: 'Calm. Explain how it works.',
    example: 'Here is how RTC is funded, why the gap matters, and what could change in 2027.',
  },
  {
    moment: 'Deadline',
    tone: 'Urgent. One action, one time.',
    example: 'RTC is voting Thursday. Email the board before 5 PM.',
  },
  {
    moment: 'A win',
    tone: 'Glad. Credit the people who did it.',
    example: 'You packed the room, and the board delayed the fare vote. That matters.',
  },
];

/** In-page sections of the Voice page, in order. */
export const voiceSections = [
  { id: 'voice-audience', label: 'Audience' },
  { id: 'voice-rules', label: 'Writing rules' },
  { id: 'voice-tone', label: 'Tone' },
  { id: 'voice-words-to-use', label: 'Words to use' },
];
