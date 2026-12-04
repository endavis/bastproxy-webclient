<script lang="ts">
  import type { ConnectionState } from "../protocol";

  let {
    state,
    helloSeen,
    loginHref = undefined,
  }: { state: ConnectionState; helloSeen: boolean; loginHref?: string | undefined } = $props();

  const text = $derived.by((): string => {
    switch (state.status) {
      case "connecting":
        return "Connecting";
      case "open":
        return state.proxy === null ? "Connected" : `Connected to proxy ${state.proxy}`;
      case "reconnecting":
        return state.retryInMs === null
          ? "Reconnecting"
          : `Reconnecting in ${Math.ceil(state.retryInMs / 1000)} s`;
      case "update-client":
        return "Update the web client";
      case "session-ended":
        return "Session ended";
      case "login-expired":
        return "Login expired";
      case "closed":
        return "Disconnected";
    }
  });

  const closeTitle = $derived.by((): string | undefined => {
    const last = state.lastClose;
    if (last === null) return undefined;
    const when = new Date(last.at).toLocaleTimeString();
    const why = last.reason !== "" ? last.reason : (last.description ?? "no description");
    return `Last close at ${when}: code ${last.code}, ${why}`;
  });

  const needsLogin = $derived(
    state.status === "session-ended" || (state.status === "reconnecting" && !helloSeen),
  );
</script>

<div class="status" role="status" title={closeTitle}>
  <span class="state">{text}</span>
  {#if state.message !== null}
    <span class="message">{state.message}</span>
  {/if}
  {#if state.status === "login-expired" && loginHref !== undefined}
    <a class="login" href={loginHref}>Log in</a>
  {/if}
  {#if needsLogin}
    <span class="login">
      Not logged in?
      {#if loginHref !== undefined}
        <a href={loginHref}>Log in</a>
      {/if}
    </span>
  {/if}
</div>

<style>
  .status {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    padding: 0.25rem 0.5rem;
    font-size: 0.85rem;
  }
  a {
    color: #8ab4ff;
  }
</style>
