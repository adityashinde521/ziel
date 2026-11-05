/** Model picker copy. EN only for the demo; DE goes in a sibling object with the same keys. */
export const MODEL_PICKER_EN = {
  back: 'Back',
  eyebrow: 'On-device coach',
  title: 'Your coach runs on this phone',
  lead: 'Pick a model. It downloads once on Wi-Fi, then works in flight mode. Nothing you say leaves the phone.',
  checking: 'Checking this phone…',

  deviceTitle: 'This phone',
  unknownPhone: 'Unknown phone',
  ram: 'Memory',
  storage: 'Free storage',
  cpu: 'Processor',
  unknown: 'Unknown',
  flightReady: 'Flight-mode ready',

  recommended: 'Recommended',
  fits: 'Fits',
  tight: 'Tight',
  wontFit: "Won't fit",
  noneFits: 'No model fits this phone. The offline template still coaches you.',
  cellular: 'You are on mobile data. Download on Wi-Fi.',
  expoGo: 'This is the Expo Go preview, which cannot run on-device models. Install the Ziel app build to download one. The coach uses the offline template here.',

  download: (gb: string) => `Download ${gb} GB`,
  progress: (done: string, total: string) => `${done} of ${total} GB`,
  pause: 'Pause',
  resume: 'Resume',
  cancel: 'Cancel',
  verifying: 'Checking the file…',
  ready: 'Ready ✓ · runs offline',
  deleteModel: 'Delete model',
  failed: 'The download stopped.',
  retry: 'Retry',
  templateOnly: 'Use the offline template instead',

  reason: {
    ram_low: (gb: string) => `Needs about ${gb} GB RAM`,
    ram_tight: 'Tight on memory: close other apps first',
    ram_unknown: 'Memory could not be read',
    disk_low: (gb: string) => `Needs ${gb} GB free storage`,
    arch_unsupported: 'This processor is not supported',
    emulator: 'Runs on a real phone only',
  },

  status: {
    ready: 'Ready',
    none: 'Not installed',
    templateOnly: 'Offline template',
    downloading: (pct: number) => `Downloading ${pct}%`,
    paused: (pct: number) => `Paused at ${pct}%`,
    verifying: 'Checking the file',
    failed: 'Download failed',
  },
  rowTitle: 'On-device coach',

  hint: 'The coach answers from a template for now.',
  hintLink: 'Choose a model',
} as const;
