// Tiny synchronous pub/sub. Every gameplay system talks through this,
// so quests, achievements, audio and the director never import each other.
export class EventBus {
  constructor() {
    this.handlers = new Map();
  }

  on(type, fn) {
    let list = this.handlers.get(type);
    if (!list) this.handlers.set(type, (list = []));
    list.push(fn);
    return () => this.off(type, fn);
  }

  once(type, fn) {
    const off = this.on(type, (data) => { off(); fn(data); });
    return off;
  }

  off(type, fn) {
    const list = this.handlers.get(type);
    if (!list) return;
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  }

  emit(type, data) {
    const list = this.handlers.get(type);
    if (list) for (const fn of list.slice()) fn(data);
    const any = this.handlers.get('*');
    if (any) for (const fn of any.slice()) fn({ type, data });
  }
}
