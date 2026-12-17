import type { KeyMappings } from 'apparatus/client/input/KeyMapper';

export interface GameConfig {
    debug : boolean;
    sound : boolean;
    skipMenu : boolean;
    keyMappings : KeyMappings<string>;
    gamepadKeyMappings : KeyMappings<string>;
}

export const Config : GameConfig = {
    debug: import.meta.env.DEV,
    sound: false,
    skipMenu: false,

    keyMappings: {
        KeyW: 'UP',
        KeyD: 'RIGHT',
        KeyA: 'LEFT',
        KeyS: 'DOWN',
        ArrowUp: 'UP',
        ArrowDown: 'DOWN',
        ArrowLeft: 'LEFT',
        ArrowRight: 'RIGHT',
        Space: 'ACTION_1',
        Mouse0: 'ACTION_1',
        KeyE: 'INTERACT',
        Mouse2: 'INTERACT',
        Escape: 'MENU',
        Equal: 'ZOOM_IN',
        Minus: 'ZOOM_OUT',
        Backquote: 'TOGGLE_DEBUG',
    },

    gamepadKeyMappings: {
        Button0: 'INTERACT',
        Button7: 'ACTION_1',
        Button8: 'TOGGLE_DEBUG',
    },
};
