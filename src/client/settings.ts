import { StoredFlag } from 'apparatus/client/platform/storedFlag';

const LIGHTING_KEY = 'zombie-shootdown-lighting';

export function isLightingOn() {
    try {
        return window.localStorage.getItem(LIGHTING_KEY) !== StoredFlag.OFF;
    } catch {
        return true;
    }
}

export function rememberLighting(isOn : boolean) {
    try {
        window.localStorage.setItem(LIGHTING_KEY, isOn ? StoredFlag.ON : StoredFlag.OFF);
    } catch {
        console.warn('The lighting setting could not be remembered');
    }
}
