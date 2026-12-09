import {AsyncLocalStorage} from "node:async_hooks";

/**
 * Recipient of the `session/load` whose async context is running.
 *
 * A live prompt on the same session also emits `session/update`. Stamping every update for the
 * session would hide that prompt from the tab that started it. The store is set only around the
 * load, so a notification callback outside that call does not see it.
 */
const replaySlots = new AsyncLocalStorage<string>();

/** Tails of `session/load` per session. Overlapping loads would share one Codex thread. */
const loadTails = new Map<string, Promise<void>>();

export function vibeReplayConn(): string | null {
    const current = replaySlots.getStore();
    return typeof current === "string" && current ? current : null;
}

/** `_meta.conn_id` on the load request. An empty string is not a recipient. */
export function vibeLoadConnId(meta: unknown): string | null {
    if (!meta || typeof meta !== "object") return null;
    const conn = (meta as Record<string, unknown>)["conn_id"];
    return typeof conn === "string" && conn ? conn : null;
}

export function vibeReplayExclusive<T>(sessionId: string, run: () => Promise<T>): Promise<T> {
    const previous = loadTails.get(sessionId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>(resolve => {
        release = resolve;
    });
    const tail = previous.catch(() => {}).then(() => gate);
    loadTails.set(sessionId, tail);
    return previous.catch(() => {}).then(run).finally(() => {
        release();
        if (loadTails.get(sessionId) === tail) loadTails.delete(sessionId);
    });
}

export function vibeReplayRun<T>(sessionId: string, conn: string, run: () => Promise<T>): Promise<T> {
    return vibeReplayExclusive(sessionId, () => replaySlots.run(conn, run));
}

/** Copies `update` and sets `_meta.vibe.replay_to`. Existing vibe keys on the update stay. */
export function withReplayRecipient<T extends {_meta?: unknown}>(update: T, conn: string): T {
    const meta = update._meta && typeof update._meta === "object" ? {...update._meta as Record<string, unknown>} : {};
    const vibe = meta["vibe"] && typeof meta["vibe"] === "object" ? {...meta["vibe"] as Record<string, unknown>} : {};
    vibe["replay_to"] = conn;
    meta["vibe"] = vibe;
    return {...update, _meta: meta};
}
