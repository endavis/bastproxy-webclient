<script lang="ts">
  import type { Attachment } from "svelte/attachments";

  import type { PackageInfo } from "../protocol/types";
  import { clientVersion, isDevVersion } from "../version";

  let {
    proxy,
    packages = [],
    onclose,
  }: { proxy: string | null; packages?: readonly PackageInfo[]; onclose: () => void } = $props();

  // showModal() puts the dialog in the top layer, makes the rest of the page inert and gives
  // Escape its native close; a click on the backdrop lands on the dialog itself.
  const modal: Attachment<HTMLDialogElement> = (dialog) => {
    dialog.showModal();
    const onclick = (event: MouseEvent): void => {
      if (event.target === dialog) dialog.close();
    };
    dialog.addEventListener("click", onclick);
    return () => {
      dialog.removeEventListener("click", onclick);
    };
  };
</script>

<dialog data-owns-focus aria-labelledby="about-title" {@attach modal} {onclose}>
  <div class="body">
    <div class="head">
      <h2 id="about-title">About</h2>
      <button
        type="button"
        aria-label="Close"
        onclick={(event) => {
          event.currentTarget.closest("dialog")?.close();
        }}
      >
        ×
      </button>
    </div>
    <dl>
      <dt>Web client</dt>
      <dd>{clientVersion}</dd>
      <dt>Proxy</dt>
      <dd>
        {proxy ?? "not connected"}
        {#if proxy !== null && isDevVersion(proxy)}<span class="dev">dev</span>{/if}
      </dd>
      {#each packages as pkg, index (index)}
        <dt>{pkg.name}</dt>
        <dd>
          {pkg.version}
          {#if isDevVersion(pkg.version)}<span class="dev">dev</span>{/if}
        </dd>
      {/each}
    </dl>
    <ul>
      {#each packages as pkg, index (index)}
        {#if pkg.url !== undefined}
          <li>
            <a href={pkg.url} target="_blank" rel="noopener noreferrer">{pkg.name} home page</a>
          </li>
        {/if}
      {/each}
      <li>
        <a
          href="https://github.com/endavis/bastproxy-webclient"
          target="_blank"
          rel="noopener noreferrer"
        >
          bastproxy-webclient on GitHub
        </a>
      </li>
      <li>
        <a href="https://github.com/endavis/bastproxy" target="_blank" rel="noopener noreferrer">
          bastproxy on GitHub
        </a>
      </li>
    </ul>
  </div>
</dialog>

<style>
  dialog {
    padding: 0;
    color: #e5e5e5;
    background: #1a1a1a;
    border: 1px solid #888;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 60%);
  }
  .body {
    padding: 0.5rem 1rem 1rem;
    min-width: 16rem;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    margin: 0;
    font-size: 1.1rem;
  }
  .head button {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid #888;
    cursor: pointer;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.25rem 1rem;
  }
  dt {
    font-weight: bold;
  }
  dd {
    margin: 0;
  }
  ul {
    margin: 0;
    padding-left: 1.25rem;
  }
  a {
    color: #8ab4ff;
  }
  .dev {
    margin-left: 0.25rem;
    padding: 0 0.3rem;
    font-size: 0.75rem;
    color: #ffd479;
    border: 1px solid #ffd479;
    border-radius: 3px;
  }
</style>
