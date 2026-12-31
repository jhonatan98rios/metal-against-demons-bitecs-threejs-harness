/** Paths for a 24x24 icon. */
export const SPEAKER_PATH = 'M4 9v6h4l5 4V5L8 9H4Z'

const WAVES = 'M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11'
const CROSS = 'm17 10 4 4m0-4-4 4'

/** What comes out of the speaker: waves, or a cross when it is silent. */
export const speakerWavesPath = (percent: number) =>
  percent === 0 ? CROSS : WAVES
