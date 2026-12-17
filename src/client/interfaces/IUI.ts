import type { IUpdate } from '../../lib/IUpdate';

export interface IUI extends IUpdate {
    present(isDebugViewOn : boolean) : void;
}
