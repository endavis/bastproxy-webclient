import { derived, get, writable, type Readable } from "svelte/store";

import { parseTopicHints, type ProviderHints } from "./hints";
import type { SessionCheck } from "./session";
import {
  createLineStore,
  createTopicStore,
  PENDING,
  type LineStore,
  type TopicState,
} from "./stores";
import { parseWindowAction, type WindowAction } from "./windowActions";
import {
  PROTOCOL_VERSION,
  parsePackages,
  parseServerMessage,
  type CallId,
  type CallReason,
  type ClientMessage,
  type ErrorCode,
  type ErrorMessage,
  type PackageInfo,
  type Reply,
  type ResponseMessage,
  type ResultMessage,
  type ServerMessage,
} from "./types";

/** The part of a WebSocket the client uses; tests supply their own. */
export interface SocketLike {
  onmessage: ((event: MessageEvent) => void) | null;
  onclose: ((event: CloseEvent) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

type ConnectionStatus =
  | "connecting"
  | "open"
  | "reconnecting"
  | "update-client"
  | "session-ended"
  | "login-expired"
  | "closed";

/** The most recent socket close the proxy or network caused. */
interface LastClose {
  /** When the socket closed, as epoch milliseconds. */
  at: number;
  code: number;
  reason: string;
  wasClean: boolean;
  /** What the code means, or null for a code with no description. */
  description: string | null;
}

export interface ConnectionState {
  status: ConnectionStatus;
  /** What to tell the user about the last close or error, else null. */
  message: string | null;
  /** The proxy version from the last hello. */
  proxy: string | null;
  /** The topics the proxy lists: the last hello's, replaced by each later `topics` message. */
  topics: readonly string[];
  /** The display hints of the last hello or `topics` message, by topic; a topic without hints is absent. */
  topicHints: Readonly<Record<string, ProviderHints>>;
  /** The plugin packages the proxy has loaded, from the last hello or `topics` message. */
  packages: readonly PackageInfo[];
  /** The wait before the next attempt while status is reconnecting, else null. */
  retryInMs: number | null;
  /** True when this client may watch but not send: the hello says so, and any view_only error sets it. */
  viewOnly: boolean;
  /** The last close of the socket, kept across a reconnect; null before the first. */
  lastClose: LastClose | null;
}

export interface ConnectionOptions {
  url: string;
  createSocket?: (url: string) => SocketLike;
  callTimeoutMs?: number;
  initialBackoffMs?: number;
  maxBackoffMs?: number;
  maxLines?: number;
  /**
   * How long the socket may be silent before the client pings the proxy, in milliseconds.
   * Default 15000; 0 or less turns the heartbeat off.
   */
  heartbeatIntervalMs?: number;
  /** How long after a ping any frame may take to arrive before the link is dropped. Default 5000. */
  heartbeatTimeoutMs?: number;
  /**
   * How long nothing may have been heard before a command is held for a probe: the client pings
   * first and sends the command when any frame comes back, or refuses it when none does.
   * Default 3000; a negative value turns it off. Has no effect when the heartbeat is off.
   */
  probeAfterMs?: number;
  /**
   * Asked when a socket closes before any hello, to tell an expired login from a network drop.
   * An "expired" answer stops the reconnects. Without it no check is made.
   */
  checkSession?: () => Promise<SessionCheck>;
}

export type CallFailure = CallReason | ErrorCode | "disconnected";

/** A call that did not succeed: the reason says why, and a refused command's reply is kept. */
/** What the page says when a command, link or request was refused because the socket is not open. */
export const NOT_SENT_TEXT = "Not sent: the connection is not open.";

export class CallError extends Error {
  readonly reason: CallFailure;
  readonly reply: Reply | null;

  constructor(reason: CallFailure, message: string, reply: Reply | null = null) {
    super(message);
    this.name = "CallError";
    this.reason = reason;
    this.reply = reply;
  }
}

/**
 * A request that did not succeed. The code is the handler's own code, a core code (error,
 * timeout), an error message code (unknown_request, view_only, bad_message) or "disconnected".
 */
export class RequestError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "RequestError";
    this.code = code;
  }
}

export interface Connection {
  readonly state: Readable<ConnectionState>;
  readonly lines: LineStore;
  connect(): void;
  close(): void;
  /**
   * Send a line as typed. Returns true or false at once when the socket is open and was heard
   * from recently, or is not open. When nothing was heard for a while it pings first and returns
   * a promise: true once the line was sent, false when the proxy did not answer in time (the
   * line was not sent and nothing was kept).
   */
  sendInput(text: string): boolean | Promise<boolean>;
  sendCols(cols: number, rows?: number): boolean;
  call(command: string, args?: string | string[] | null): Promise<Reply>;
  /**
   * Make a request a plugin added on the proxy and resolve with the data of its response.
   * Rejects with a RequestError when the handler refuses, the proxy refuses the request, the
   * connection closes or no answer comes in time.
   */
  request(name: string, data?: Record<string, unknown>): Promise<unknown>;
  subscribe(topic: string): Readable<TopicState>;
  unsubscribe(topic: string): void;
  /**
   * Tell the proxy a view window shows a tab. Sends once per topic and tab until the report is
   * forgotten: nothing goes when the tab is already reported, the topic was refused as not a
   * view, or the socket is not open (the strip reports again when it renders after a reconnect).
   * Returns true when a message went.
   */
  reportTab(topic: string, tab: string): boolean;
  /**
   * Run `listener` for each window action a plugin sends for its window. Frames reach it in any
   * session, view-only included; nothing is sent back. The returned function stops it.
   */
  onWindowAction(listener: (topic: string, action: WindowAction) => void): () => void;
  /** Forget a reported tab, so a later report of it sends again (a strip left it, or came back). */
  forgetTab(topic: string, tab: string): void;
  /**
   * Follow a topic without showing it: onupdate runs on each update that carries data (not on
   * the snapshot), with that data; onsnapshot, when given, runs on each snapshot with its data.
   * Neither runs for an unavailable message. The returned function stops following. Keeps the
   * topic subscribed on the proxy, alongside any subscribe of the same topic.
   */
  watch(
    topic: string,
    onupdate: (data: unknown) => void,
    onsnapshot?: (data: unknown) => void,
  ): () => void;
}

/** The socket URL for the page that serves the client: same host, ws or wss. */
export function socketUrl(location: Pick<Location, "protocol" | "host">): string {
  const scheme = location.protocol === "https:" ? "wss:" : "ws:";
  return `${scheme}//${location.host}/ws`;
}

const CLOSE_SESSION_ENDED = 4001;
const CLOSE_NORMAL = 1000;
const RESUME_RECORD = /^[0-9a-f]{32}$/;

const CLOSE_MESSAGES: Readonly<Record<number, string>> = {
  1001: "The proxy is shutting down or reloading the web plugin.",
  1003: "The proxy refused a binary frame.",
  1007: "The proxy refused a message that is not UTF-8.",
  1008: "The proxy closed the connection because this client fell behind.",
  1009: "The proxy closed the connection because a message was too large.",
  1011: "The proxy stopped hearing from this client.",
};

/** CLOSE_MESSAGES plus the codes with no user message; used for the log and lastClose only. */
const CLOSE_DESCRIPTIONS: Readonly<Record<number, string>> = {
  ...CLOSE_MESSAGES,
  1000: "The connection closed normally.",
  1005: "The connection closed without a status code.",
  1006: "The connection dropped without a close from the proxy, usually the network or the browser sleeping.",
  4001: "The session ended (logout or an invalid session).",
};

const HEARTBEAT_MESSAGE = "The proxy stopped answering; reconnecting.";
const HEARTBEAT_DESCRIPTION =
  "The client heard nothing from the proxy after a heartbeat ping and dropped the connection.";

const QUIET_CLOSE_CODES: ReadonlySet<number> = new Set([1000, 1001, CLOSE_SESSION_ENDED]);

interface PendingCall {
  resolve: (reply: Reply) => void;
  reject: (error: CallError) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface PendingRequest {
  resolve: (data: unknown) => void;
  reject: (error: RequestError) => void;
  timer: ReturnType<typeof setTimeout>;
}

function defaultCreateSocket(url: string): SocketLike {
  return new WebSocket(url);
}

export function createConnection(options: ConnectionOptions): Connection {
  const createSocket = options.createSocket ?? defaultCreateSocket;
  const callTimeoutMs = options.callTimeoutMs ?? 30000;
  const initialBackoffMs = options.initialBackoffMs ?? 500;
  const maxBackoffMs = options.maxBackoffMs ?? 30000;
  const heartbeatIntervalMs = options.heartbeatIntervalMs ?? 15000;
  const heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? 5000;
  const probeAfterMs = options.probeAfterMs ?? 3000;

  const state = writable<ConnectionState>({
    status: "closed",
    message: null,
    proxy: null,
    topics: [],
    topicHints: {},
    packages: [],
    retryInMs: null,
    viewOnly: false,
    lastClose: null,
  });
  const lines = createLineStore(options.maxLines ?? 5000);
  const topicStates = createTopicStore();
  const wanted = new Set<string>();
  const watchers = new Map<
    string,
    Set<{ update: (data: unknown) => void; snapshot: ((data: unknown) => void) | undefined }>
  >();
  const windowActionListeners = new Set<(topic: string, action: WindowAction) => void>();
  const pending = new Map<CallId, PendingCall>();
  const pendingRequests = new Map<CallId, PendingRequest>();
  // The tabs reported to the proxy on this socket, by topic. The proxy keeps no more than the
  // last report, so what is sent stands until the socket, the topic or the proxy's view changes.
  const reportedTabs = new Map<string, Set<string>>();
  // Topics the proxy refused a tab report for as not a followed view topic.
  const refusedTabTopics = new Set<string>();

  let socket: SocketLike | null = null;
  let isOpen = false;
  let replayed = false;
  // The record of the newest output line received, to resume from after a dropped socket.
  let lastRecord: string | null = null;
  let attempt = 0;
  let openedAt: number | null = null;
  let nextId = 1;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  // Bumped whenever a session check result would no longer apply; checkRunning holds the token
  // of the check in flight, so one check runs at a time per token.
  let checkToken = 0;
  let checkRunning: number | null = null;
  // The heartbeat: one timer at a time, for the idle wait or the wait for an answer to a ping.
  let heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  // When the last frame of any kind arrived on the current socket.
  let lastHeard = 0;
  // Whether a frame arrived since the last ping went out.
  let heardSincePing = false;
  // A ping is out and nothing has been heard since, and the commands held until it is answered.
  let awaitingPong = false;
  const held: ((live: boolean) => void)[] = [];
  let pingCount = 0;
  // Whether the refused-ping note was logged for the current socket.
  let pingRefusedLogged = false;

  function isWatched(topic: string): boolean {
    return (watchers.get(topic)?.size ?? 0) > 0;
  }

  function patch(change: Partial<ConnectionState>): void {
    state.update((current) => ({ ...current, ...change }));
  }

  function send(message: ClientMessage): boolean {
    if (socket === null || !isOpen) return false;
    socket.send(JSON.stringify(message));
    return true;
  }

  function failAll(): void {
    for (const [id, call] of pending) {
      clearTimeout(call.timer);
      pending.delete(id);
      call.reject(new CallError("disconnected", "The connection closed before the call finished."));
    }
    for (const [id, request] of pendingRequests) {
      clearTimeout(request.timer);
      pendingRequests.delete(id);
      request.reject(
        new RequestError("disconnected", "The connection closed before the request finished."),
      );
    }
  }

  function stopHeartbeat(): void {
    if (heartbeatTimer !== null) clearTimeout(heartbeatTimer);
    heartbeatTimer = null;
  }

  function armIdle(waitMs: number): void {
    heartbeatTimer = setTimeout(idleCheck, waitMs);
  }

  function startHeartbeat(): void {
    stopHeartbeat();
    if (heartbeatIntervalMs <= 0) return;
    armIdle(Math.max(0, heartbeatIntervalMs - (Date.now() - lastHeard)));
  }

  function idleCheck(): void {
    heartbeatTimer = null;
    if (!isOpen) return;
    const quietMs = Date.now() - lastHeard;
    if (quietMs < heartbeatIntervalMs) {
      armIdle(heartbeatIntervalMs - quietMs);
      return;
    }
    sendPing();
  }

  function sendPing(): void {
    heardSincePing = false;
    awaitingPong = true;
    pingCount += 1;
    send({ v: PROTOCOL_VERSION, type: "ping", id: `hb-${pingCount}` });
    if (heartbeatTimer !== null) clearTimeout(heartbeatTimer);
    heartbeatTimer = setTimeout(pingDeadline, heartbeatTimeoutMs);
  }

  function releaseHeld(live: boolean): void {
    for (const resume of held.splice(0)) resume(live);
  }

  /** True when a command must wait for a probe: silent for a while, or others are waiting. */
  function mustProbe(): boolean {
    if (!isOpen || heartbeatIntervalMs <= 0 || probeAfterMs < 0) return false;
    return held.length > 0 || Date.now() - lastHeard >= probeAfterMs;
  }

  /** Wait for the proxy to be heard from: true when it was, false when the link was dropped. */
  function probe(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      held.push(resolve);
      // One ping serves every command held; a ping already out is waited on.
      if (!awaitingPong) sendPing();
    });
  }

  function pingDeadline(): void {
    heartbeatTimer = null;
    if (!isOpen) return;
    if (heardSincePing) {
      armIdle(Math.max(0, heartbeatIntervalMs - (Date.now() - lastHeard)));
      return;
    }
    declareDead();
  }

  function declareDead(): void {
    const old = socket;
    dropSocket();
    old?.close(CLOSE_NORMAL);
    const delay = Math.min(initialBackoffMs * 2 ** attempt, maxBackoffMs);
    scheduleReconnect(
      HEARTBEAT_MESSAGE,
      recordClose({ code: 1006, reason: "", wasClean: false }, delay, HEARTBEAT_DESCRIPTION),
      delay,
    );
  }

  function dropSocket(): void {
    const old = socket;
    socket = null;
    isOpen = false;
    stopHeartbeat();
    reportedTabs.clear();
    refusedTabTopics.clear();
    if (old !== null) {
      old.onmessage = null;
      old.onclose = null;
    }
    awaitingPong = false;
    failAll();
    releaseHeld(false);
  }

  function stop(status: ConnectionStatus, message: string | null, code: number): void {
    const old = socket;
    checkToken += 1;
    dropSocket();
    if (retryTimer !== null) clearTimeout(retryTimer);
    retryTimer = null;
    old?.close(code);
    patch({ status, message, retryInMs: null });
  }

  function recordClose(
    event: Pick<CloseEvent, "code" | "reason" | "wasClean">,
    reconnectInMs: number | null,
    description?: string,
  ): LastClose {
    const now = Date.now();
    const openMs = openedAt === null ? null : now - openedAt;
    openedAt = null;
    const closed: LastClose = {
      at: now,
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean,
      description: description ?? CLOSE_DESCRIPTIONS[event.code] ?? null,
    };
    const log = QUIET_CLOSE_CODES.has(event.code) ? console.info : console.warn;
    log("web socket closed", {
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean,
      description: closed.description,
      openMs,
      reconnectInMs,
    });
    return closed;
  }

  function scheduleReconnect(message: string | null, lastClose: LastClose, delay: number): void {
    attempt += 1;
    patch({ status: "reconnecting", message, retryInMs: delay, lastClose });
    retryTimer = setTimeout(() => {
      retryTimer = null;
      open(true);
    }, delay);
  }

  function verifySession(): void {
    const check = options.checkSession;
    if (check === undefined || checkRunning === checkToken) return;
    const mine = checkToken;
    checkRunning = mine;
    const finish = (result: SessionCheck): void => {
      if (checkRunning === mine) checkRunning = null;
      if (mine !== checkToken || result !== "expired") return;
      stop("login-expired", "Your login has expired.", CLOSE_NORMAL);
    };
    check().then(finish, () => {
      finish("unknown");
    });
  }

  function handleClose(event: CloseEvent): void {
    const hadHello = isOpen;
    dropSocket();
    if (event.code === CLOSE_SESSION_ENDED) {
      const lastClose = recordClose(event, null);
      patch({
        lastClose,
        status: "session-ended",
        message: "The session ended. Log in again on the proxy's login page.",
        retryInMs: null,
      });
      return;
    }
    const delay = Math.min(initialBackoffMs * 2 ** attempt, maxBackoffMs);
    scheduleReconnect(CLOSE_MESSAGES[event.code] ?? null, recordClose(event, delay), delay);
    if (!hadHello) verifySession();
  }

  function handleResult(message: ResultMessage): void {
    const call = pending.get(message.id);
    if (call === undefined) return;
    clearTimeout(call.timer);
    pending.delete(message.id);
    if (message.ok) {
      call.resolve(message.reply);
    } else {
      call.reject(
        new CallError(message.reason, `The command failed: ${message.reason}.`, message.reply),
      );
    }
  }

  function handleResponse(message: ResponseMessage): void {
    const request = pendingRequests.get(message.id);
    if (request === undefined) return;
    clearTimeout(request.timer);
    pendingRequests.delete(message.id);
    if (message.ok) request.resolve(message.data);
    else request.reject(new RequestError(message.code, message.message));
  }

  function handleError(message: ErrorMessage): void {
    if (message.for === "ping") {
      // An older proxy does not know ping. Its answer still proves the link is alive, and is not
      // an error to show.
      if (!pingRefusedLogged) {
        pingRefusedLogged = true;
        console.info("the proxy does not answer heartbeat pings", {
          code: message.code,
          message: message.message,
        });
      }
      return;
    }
    if (message.for === "tab_selected") {
      // A refused tab report is not a topic or connection error: it must not show a message or
      // change a topic's state. unknown_tab names no tab, so the whole topic is forgotten.
      if (message.topic !== undefined) {
        reportedTabs.delete(message.topic);
        if (message.code === "unknown_topic") refusedTabTopics.add(message.topic);
      } else {
        reportedTabs.clear();
      }
      console.info("tab report refused", {
        code: message.code,
        message: message.message,
        topic: message.topic,
      });
      return;
    }
    if (message.code === "view_only") patch({ viewOnly: true });
    if (message.id !== undefined) {
      const request = pendingRequests.get(message.id);
      if (request !== undefined) {
        clearTimeout(request.timer);
        pendingRequests.delete(message.id);
        request.reject(new RequestError(message.code, message.message));
        return;
      }
      const call = pending.get(message.id);
      if (call !== undefined) {
        clearTimeout(call.timer);
        pending.delete(message.id);
        call.reject(new CallError(message.code, message.message));
        return;
      }
    }
    if (message.topic !== undefined) {
      if (message.code === "topic_removed") {
        reportedTabs.delete(message.topic);
        wanted.delete(message.topic);
        topicStates.set(message.topic, { status: "removed" });
        if (get(state).topics.includes(message.topic)) {
          patch({ topics: get(state).topics.filter((topic) => topic !== message.topic) });
        }
      } else {
        if (message.code === "unknown_topic") wanted.delete(message.topic);
        topicStates.set(message.topic, {
          status: "error",
          code: message.code,
          message: message.message,
        });
      }
      return;
    }
    patch({ message: `${message.code}: ${message.message}` });
  }

  function handleMessage(message: ServerMessage): void {
    switch (message.type) {
      case "hello":
        if (message.protocol !== PROTOCOL_VERSION) {
          stop(
            "update-client",
            `The proxy speaks protocol ${message.protocol}; this client speaks ${PROTOCOL_VERSION}. Update the web client.`,
            CLOSE_NORMAL,
          );
          return;
        }
        attempt = 0;
        checkToken += 1;
        isOpen = true;
        startHeartbeat();
        patch({
          status: "open",
          message: null,
          proxy: message.proxy,
          topics: message.topics,
          topicHints: parseTopicHints(message.topic_hints),
          packages: parsePackages(message.packages),
          retryInMs: null,
          viewOnly: message.view_only,
        });
        for (const topic of wanted) send({ v: PROTOCOL_VERSION, type: "subscribe", topic });
        for (const topic of watchers.keys()) {
          if (!wanted.has(topic) && message.topics.includes(topic)) {
            send({ v: PROTOCOL_VERSION, type: "subscribe", topic });
          }
        }
        return;
      case "topics": {
        // A left-out topic_hints or packages means none, as in hello.
        const listed = new Set(get(state).topics);
        patch({
          topics: message.topics,
          topicHints: parseTopicHints(message.topic_hints),
          packages: parsePackages(message.packages),
        });
        for (const topic of watchers.keys()) {
          if (!wanted.has(topic) && !listed.has(topic) && message.topics.includes(topic)) {
            send({ v: PROTOCOL_VERSION, type: "subscribe", topic });
          }
        }
        for (const topic of wanted) {
          if (!listed.has(topic) && message.topics.includes(topic)) {
            send({ v: PROTOCOL_VERSION, type: "subscribe", topic });
          }
        }
        return;
      }
      case "output":
        lastRecord = message.record;
        lines.push({ spans: message.spans, prompt: message.prompt, record: message.record });
        return;
      case "replay": {
        if (message.lines.length === 0) {
          if (message.resumed === true) replayed = true;
          return;
        }
        const replay = message.lines.map((line) => ({
          spans: line.spans,
          prompt: line.prompt,
          record: line.record,
        }));
        lastRecord = replay[replay.length - 1]?.record ?? lastRecord;
        if (message.resumed === true) {
          // Only the lines missed since the resume record: keep the panel and add the new ones.
          replayed = true;
          const held = new Set(get(lines).map((line) => line.record));
          lines.append(replay.filter((line) => !held.has(line.record)));
          return;
        }
        // The first replay of a connection replaces what a lost connection left, so a
        // reconnect does not show lines twice; later ones continue the same history.
        if (replayed) lines.append(replay);
        else lines.replace(replay);
        replayed = true;
        return;
      }
      case "snapshot":
      case "update":
        if (wanted.has(message.topic) || isWatched(message.topic)) {
          topicStates.set(message.topic, {
            status: "ready",
            data: message.data,
            unavailable: message.unavailable ?? null,
          });
          if (message.unavailable === undefined) {
            for (const listener of [...(watchers.get(message.topic) ?? [])]) {
              if (message.type === "update") listener.update(message.data);
              else listener.snapshot?.(message.data);
            }
          }
        }
        return;
      case "result":
        handleResult(message);
        return;
      case "response":
        handleResponse(message);
        return;
      case "error":
        handleError(message);
        return;
      case "pong":
        return;
      case "window_action": {
        const action = parseWindowAction(message.action, message.value);
        if (action === null) return;
        for (const listener of [...windowActionListeners]) listener(message.topic, action);
        return;
      }
    }
  }

  /** The socket URL; a reconnect asks to resume after the last line this client has. */
  function socketUrlFor(resume: boolean): string {
    if (!resume || lastRecord === null || !RESUME_RECORD.test(lastRecord)) return options.url;
    const url = new URL(options.url);
    url.searchParams.set("resume", lastRecord);
    return url.toString();
  }

  function open(resume: boolean): void {
    const created = createSocket(socketUrlFor(resume));
    socket = created;
    isOpen = false;
    replayed = false;
    openedAt = Date.now();
    lastHeard = openedAt;
    heardSincePing = false;
    pingRefusedLogged = false;
    patch({ status: "connecting", retryInMs: null });
    created.onmessage = (event: MessageEvent): void => {
      lastHeard = Date.now();
      heardSincePing = true;
      awaitingPong = false;
      if (held.length > 0) releaseHeld(true);
      if (typeof event.data !== "string") return;
      const message = parseServerMessage(event.data);
      if (message !== null) handleMessage(message);
    };
    created.onclose = handleClose;
  }

  const api: Connection = {
    state: { subscribe: state.subscribe },
    lines,
    connect(): void {
      if (socket !== null || retryTimer !== null) return;
      checkToken += 1;
      attempt = 0;
      open(false);
    },
    close(): void {
      stop("closed", null, CLOSE_NORMAL);
    },
    sendInput(text: string): boolean | Promise<boolean> {
      const message: ClientMessage = { v: PROTOCOL_VERSION, type: "input", text };
      if (!mustProbe()) return send(message);
      return probe().then((live) => live && send(message));
    },
    sendCols(cols: number, rows?: number): boolean {
      return send(
        rows === undefined
          ? { v: PROTOCOL_VERSION, type: "cols", cols }
          : { v: PROTOCOL_VERSION, type: "cols", cols, rows },
      );
    },
    call(command: string, args?: string | string[] | null): Promise<Reply> {
      if (mustProbe()) {
        return probe().then((live) =>
          live
            ? api.call(command, args)
            : Promise.reject(new CallError("disconnected", NOT_SENT_TEXT)),
        );
      }
      return new Promise<Reply>((resolve, reject) => {
        const id = nextId;
        nextId += 1;
        const message: ClientMessage =
          args === undefined
            ? { v: PROTOCOL_VERSION, type: "call", id, command }
            : { v: PROTOCOL_VERSION, type: "call", id, command, args };
        if (!send(message)) {
          reject(new CallError("disconnected", NOT_SENT_TEXT));
          return;
        }
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new CallError("timeout", `No answer to ${command} in ${callTimeoutMs} ms.`));
        }, callTimeoutMs);
        pending.set(id, { resolve, reject, timer });
      });
    },
    request(name: string, data?: Record<string, unknown>): Promise<unknown> {
      if (mustProbe()) {
        return probe().then((live) =>
          live
            ? api.request(name, data)
            : Promise.reject(new RequestError("disconnected", NOT_SENT_TEXT)),
        );
      }
      return new Promise<unknown>((resolve, reject) => {
        // One id counter for calls and requests, so an id never answers the wrong kind.
        const id = nextId;
        nextId += 1;
        const message: ClientMessage =
          data === undefined
            ? { v: PROTOCOL_VERSION, type: "request", id, name }
            : { v: PROTOCOL_VERSION, type: "request", id, name, data };
        if (!send(message)) {
          reject(new RequestError("disconnected", NOT_SENT_TEXT));
          return;
        }
        const timer = setTimeout(() => {
          pendingRequests.delete(id);
          reject(new RequestError("timeout", `No answer to ${name} in ${callTimeoutMs} ms.`));
        }, callTimeoutMs);
        pendingRequests.set(id, { resolve, reject, timer });
      });
    },
    subscribe(topic: string): Readable<TopicState> {
      wanted.add(topic);
      refusedTabTopics.delete(topic);
      const current = get(topicStates).get(topic);
      if (current === undefined || current.status === "removed" || current.status === "error") {
        topicStates.set(topic, PENDING);
      }
      send({ v: PROTOCOL_VERSION, type: "subscribe", topic });
      return derived(topicStates, (topics) => topics.get(topic) ?? PENDING);
    },
    unsubscribe(topic: string): void {
      wanted.delete(topic);
      if (isWatched(topic)) return;
      topicStates.drop(topic);
      reportedTabs.delete(topic);
      send({ v: PROTOCOL_VERSION, type: "unsubscribe", topic });
    },
    reportTab(topic: string, tab: string): boolean {
      if (refusedTabTopics.has(topic) || reportedTabs.get(topic)?.has(tab) === true) return false;
      if (!send({ v: PROTOCOL_VERSION, type: "tab_selected", topic, tab })) return false;
      const reported = reportedTabs.get(topic);
      if (reported === undefined) reportedTabs.set(topic, new Set([tab]));
      else reported.add(tab);
      return true;
    },
    onWindowAction(listener: (topic: string, action: WindowAction) => void): () => void {
      // A fresh wrapper per call, so two subscriptions of one function stay apart in the set.
      const entry = (topic: string, action: WindowAction): void => {
        listener(topic, action);
      };
      windowActionListeners.add(entry);
      return () => {
        windowActionListeners.delete(entry);
      };
    },
    forgetTab(topic: string, tab: string): void {
      const reported = reportedTabs.get(topic);
      if (reported === undefined) return;
      reported.delete(tab);
      if (reported.size === 0) reportedTabs.delete(topic);
    },
    watch(
      topic: string,
      onupdate: (data: unknown) => void,
      onsnapshot?: (data: unknown) => void,
    ): () => void {
      // A fresh object per call, so two watches of one topic stay apart in the set.
      const listener = {
        update: (data: unknown): void => {
          onupdate(data);
        },
        snapshot:
          onsnapshot === undefined
            ? undefined
            : (data: unknown): void => {
                onsnapshot(data);
              },
      };
      let listeners = watchers.get(topic);
      if (listeners === undefined) {
        listeners = new Set();
        watchers.set(topic, listeners);
      }
      listeners.add(listener);
      send({ v: PROTOCOL_VERSION, type: "subscribe", topic });
      return (): void => {
        const current = watchers.get(topic);
        if (current === undefined || !current.delete(listener)) return;
        if (current.size > 0) return;
        watchers.delete(topic);
        if (wanted.has(topic)) return;
        topicStates.drop(topic);
        reportedTabs.delete(topic);
        send({ v: PROTOCOL_VERSION, type: "unsubscribe", topic });
      };
    },
  };
  return api;
}
