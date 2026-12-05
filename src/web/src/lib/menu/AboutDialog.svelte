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
    <table>
      <caption>Component versions and links</caption>
      <thead>
        <tr>
          <th scope="col">Component</th>
          <th scope="col">Version</th>
          <th scope="col">Link</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Web client</th>
          <td>
            {clientVersion}
            {#if isDevVersion(clientVersion)}<span class="dev">dev</span>{/if}
          </td>
          <td>
            <a
              href="https://github.com/endavis/bastproxy-webclient"
              target="_blank"
              rel="noopener noreferrer"
            >
              bastproxy-webclient on GitHub
            </a>
          </td>
        </tr>
        <tr>
          <th scope="row">Proxy</th>
          <td>
            {proxy ?? "not connected"}
            {#if proxy !== null && isDevVersion(proxy)}<span class="dev">dev</span>{/if}
          </td>
          <td>
            <a
              href="https://github.com/endavis/bastproxy"
              target="_blank"
              rel="noopener noreferrer"
            >
              bastproxy on GitHub
            </a>
          </td>
        </tr>
        {#each packages as pkg, index (index)}
          <tr>
            <th scope="row">{pkg.name}</th>
            <td>
              {pkg.version}
              {#if isDevVersion(pkg.version)}<span class="dev">dev</span>{/if}
            </td>
            <td>
              {#if pkg.url !== undefined}
                <a href={pkg.url} target="_blank" rel="noopener noreferrer">
                  {pkg.name} home page
                </a>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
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
  table {
    border-collapse: collapse;
  }
  caption {
    margin-bottom: 0.25rem;
    text-align: left;
    color: #bbb;
    font-size: 0.85rem;
  }
  th,
  td {
    padding: 0.25rem 0.75rem 0.25rem 0;
    text-align: left;
    vertical-align: top;
    border-bottom: 1px solid #333;
  }
  th {
    font-weight: bold;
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
