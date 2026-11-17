export abstract class Poolable {
    available: bool = false;
    abstract reset(): void;
}

export abstract class PoolFactory<T extends Poolable> {
    abstract create(): T;
}

export class Pool<T extends Poolable> {
    private factory: PoolFactory<T>;
    private objects: T[] = [];
    private availableObjects: T[] = [];

    constructor(factory: PoolFactory<T>) {
        this.factory = factory;
    }

    get size(): i32 {
        return this.objects.length;
    }

    acquire(): T {
        if (this.availableObjects.length === 0) {
            this.collectAvailable();
        }
        let object: T;
        if (this.availableObjects.length === 0) {
            object = this.factory.create();
            this.objects.push(object);
        } else {
            object = this.availableObjects.pop();
        }
        object.reset();
        object.available = false;
        return object;
    }

    private collectAvailable(): void {
        const objects = this.objects;
        for (let i = 0; i < objects.length; i++) {
            if (unchecked(objects[i]).available) this.availableObjects.push(unchecked(objects[i]));
        }
    }
}
