import {describe, expect, it, vi} from "vitest";
import {ACPSessionConnection, type UpdateSessionEvent} from "../ACPSessionConnection";
import {vibeReplayConn, vibeReplayExclusive, vibeReplayRun, withReplayRecipient} from "../vibe/replaySlot";

describe("session/load replay recipient", () => {
    it("does not stamp an update outside the suspended load", async () => {
        let release!: () => void;
        const gate = new Promise<void>(resolve => {
            release = resolve;
        });
        const load = vibeReplayRun("s", "conn-b", async () => {
            await gate;
            return vibeReplayConn();
        });
        await new Promise(resolve => setTimeout(resolve, 20));
        expect(vibeReplayConn()).toBeNull();
        release();
        await expect(load).resolves.toBe("conn-b");
    });

    it("runs loads of one session one after another", async () => {
        const seen: string[] = [];
        let releaseFirst!: () => void;
        const first = vibeReplayRun("s", "conn-a", async () => {
            seen.push("a-start");
            await new Promise<void>(resolve => {
                releaseFirst = resolve;
            });
            seen.push(vibeReplayConn() ?? "");
        });
        const second = vibeReplayRun("s", "conn-b", async () => {
            seen.push("b-start");
            seen.push(vibeReplayConn() ?? "");
        });
        await new Promise(resolve => setTimeout(resolve, 20));
        expect(seen).toEqual(["a-start"]);
        releaseFirst();
        await Promise.all([first, second]);
        expect(seen).toEqual(["a-start", "conn-a", "b-start", "conn-b"]);
    });

    it("lets a later load of another session pass a failed one", async () => {
        const seen: string[] = [];
        const failed = vibeReplayExclusive("s", async () => {
            throw new Error("load failed");
        });
        const next = vibeReplayExclusive("s", async () => {
            seen.push("next");
        });
        await expect(failed).rejects.toThrow("load failed");
        await next;
        expect(seen).toEqual(["next"]);
    });

    it("stamps session updates emitted inside the load and leaves live updates alone", async () => {
        const notify = vi.fn(async () => {});
        const session = new ACPSessionConnection({notify, request: vi.fn()}, "s");
        const live: UpdateSessionEvent = {sessionUpdate: "session_info_update", title: "live"};
        const replay: UpdateSessionEvent = {
            sessionUpdate: "session_info_update",
            title: "replay",
            _meta: {vibe: {background_terminal: {count: 1}}},
        };

        await session.update(live);
        await vibeReplayRun("s", "conn-b", () => session.update(replay));

        expect(notify).toHaveBeenNthCalledWith(1, expect.anything(), {
            sessionId: "s",
            update: live,
        });
        expect(notify).toHaveBeenNthCalledWith(2, expect.anything(), {
            sessionId: "s",
            update: withReplayRecipient(replay, "conn-b"),
        });
    });
});
