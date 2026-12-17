import type { AudioMixer, MixerSettings } from 'apparatus/client/audio/AudioMixer';

const AMBIENT = 'horror-ambient';
const WHOLE_FILE = { start: 0, end: Number.MAX_VALUE };
const FULL_VOLUME = 1;
const FADE_SECONDS = 1;
const STEADY_PITCH = 0;
const MUFFLED_HZ = 600;
const MUFFLE_EASE_SECONDS = 0.5;

export const ZS_SOUND : MixerSettings = {
    files: [AMBIENT],
    musicFiles: new Set([AMBIENT]),
    urlOf: (file) => new URL(`assets/audio/${file}.mp3`, document.baseURI).href,
    takes: {},
    loopOf: () => WHOLE_FILE,
    mainTrack: AMBIENT,
    musicVolume: FULL_VOLUME,
    effectsVolume: FULL_VOLUME,
    musicFadeSeconds: FADE_SECONDS,
    crossFadeSeconds: FADE_SECONDS,
    pitchWobble: STEADY_PITCH,
    muffle: { shutHz: MUFFLED_HZ, easeSeconds: MUFFLE_EASE_SECONDS },
    muteKey: 'zombie-shootdown-muted',
};

export interface GameSound {
    start() : void;
    suspend() : void;
    resume() : void;
}

export class MixedSound implements GameSound {
    readonly #mixer : AudioMixer;

    constructor(mixer : AudioMixer) {
        this.#mixer = mixer;
    }

    start() {
        this.#mixer.unlock();
        this.#mixer.resume();
        this.#mixer.startMusic();
    }

    suspend() {
        this.#mixer.suspend();
    }

    resume() {
        this.#mixer.resume();
    }
}

export const SILENCE : GameSound = {
    start() {},
    suspend() {},
    resume() {},
};
