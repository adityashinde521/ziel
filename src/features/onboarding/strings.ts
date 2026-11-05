/** Onboarding copy. EN only for the demo; DE goes in a sibling object with the same keys. */
export const ONBOARDING_EN = {
  back: 'Back',
  next: 'Continue',
  skip: 'Skip',
  stepOf: (n: number, total: number) => `${n} of ${total}`,

  welcomeTitle: 'Your coach for one goal',
  welcomeLead: 'From your first question to the finish line.',
  promises: [
    { title: 'Tell the coach about you and your goal', body: 'About two minutes. Skip anything.' },
    { title: 'Get a plan that adapts', body: 'Training, recovery and food, rebuilt when life changes.' },
    { title: 'Train with a coach that knows you', body: 'Runs on your phone. Your data stays here.' },
  ],
  privacy: 'Your answers stay on this phone. Nothing leaves it without your say-so, and you can see everything the coach knows in You.',
  start: "Let's start",
  demoLena: 'Demo: Lena',

  ageTitle: 'What year were you born?',
  ageHelp: 'Age changes how fast the plan builds and how much rest you get.',
  under16Title: 'Ziel is for athletes 16 and older',
  under16Body: 'Training plans for children need a coach or a sports club who can see you train. Ask your PE teacher or a local club.',
  under16Exit: 'Close',
  youthNote: 'Under 18: the plan builds more slowly and keeps two rest days a week.',

  eventTitle: 'What are you training for?',
  events: {
    marathon: 'Marathon',
    half_marathon: 'Half marathon',
    '10k': '10K',
    '5k': '5K',
    hyrox: 'HYROX',
    sprint_triathlon: 'Sprint triathlon',
    olympic_triathlon: 'Olympic triathlon',
    cycling: 'Cycling event',
  },

  dateTitle: 'When is race day?',
  dateHelp: 'Type the date as YYYY-MM-DD, or move it a week at a time.',
  weeksToGo: (w: number) => `${w} week${w === 1 ? '' : 's'} to go`,
  minusWeek: '− 1 week',
  plusWeek: '+ 1 week',
  dateInvalid: 'Pick a date after today.',

  fitnessTitle: 'How much do you train now?',
  training: { none: 'Not at the moment', '1-2': '1–2 times a week', '3-4': '3–4 times a week', '5+': '5 or more times a week' },
  longestRun: 'Longest run in the last 30 days',
  longestRide: 'Longest ride in the last 30 days',
  km: 'km',

  daysTitle: 'Which days can you train?',
  daysHelp: 'Pick at least two. The plan keeps at least one rest day.',
  dayShort: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  dayLong: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  timeOfDay: 'Best time of day',
  times: { morning: 'Morning', midday: 'Midday', evening: 'Evening', flexible: 'Flexible' },

  healthTitle: 'Three health questions',
  healthHelp: 'A screening, never a clearance.',
  healthQ: {
    heartLungMetabolicCondition: 'Has a doctor ever said you have a heart, lung or metabolic condition?',
    chestPainFaintingPalpitations: 'Do you get chest pain, fainting or a racing heart when you exercise?',
    heartOrBloodPressureMedicine: 'Do you take medicine for your heart or blood pressure?',
  },
  yes: 'Yes',
  no: 'No',
  doctorTitle: 'Please talk to a doctor first',
  doctorBody: 'Until a doctor has cleared you, your plan keeps every session easy and under 90 minutes.',

  needsTitle: 'Anything the plan should know?',
  needs: {
    prosthesis: 'Prosthesis or limb difference',
    wheelchair: 'Wheelchair user',
    low_vision: 'Blind or low vision',
    deaf: 'Deaf or hard of hearing',
    pregnant_postpartum: 'Pregnant or had a baby in the last year',
    injury: 'An injury that still bothers me',
    diabetes: 'Diabetes',
  },
  none: 'None of these',
  postpartumMonths: 'Months since the birth',

  adaptiveCaption: 'A few questions for your plan',

  foodTitle: 'Food',
  allergensLabel: 'Allergies (hard rules: never in a recipe)',
  allergens: { gluten: 'Gluten', dairy: 'Dairy', egg: 'Egg', nuts: 'Nuts', peanuts: 'Peanuts', soy: 'Soy', fish: 'Fish', shellfish: 'Shellfish' },
  dietLabel: 'How do you eat?',
  diets: { omnivore: 'Everything', vegetarian: 'Vegetarian', vegan: 'Vegan', pescatarian: 'Pescatarian' },
  weightLabel: 'Weight (optional, for grams of fuel per kg)',

  motiveTitle: 'Why this goal?',
  motiveHelp: 'In your own words, or tap one.',
  motiveChips: ['Finish healthy', 'Prove it to myself', 'Get faster', 'Do it with friends', 'Feel better day to day'],
  motivePlaceholder: 'I want to…',

  summaryTitle: (n: number) => `Your coach knows ${n} things`,
  summaryHelp: 'Everything your plan is built on. You can change any of it later in You.',
  build: 'Build my plan',
} as const;

export type OnboardingStrings = typeof ONBOARDING_EN;
