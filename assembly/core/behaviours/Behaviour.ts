export abstract class Behaviour<TData> {
    dominant: bool = false;
    passive: bool = false;

    abstract action(opposing: Behaviour<TData>): void;
    abstract reaction(data: TData): void;
}

export function exchange<TData>(our: Behaviour<TData> | null, their: Behaviour<TData> | null): void {
    if (our === null || their === null) return;
    if (our.dominant && their.passive) our.action(their);
    if (their.dominant && our.passive) their.action(our);
}
