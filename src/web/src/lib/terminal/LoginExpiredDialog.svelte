<script lang="ts">
  import type { Attachment } from "svelte/attachments";

  let { href, onclose }: { href: string; onclose: () => void } = $props();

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

<dialog data-owns-focus aria-labelledby="login-expired-title" {@attach modal} {onclose}>
  <div class="body">
    <div class="head">
      <h2 id="login-expired-title">Login expired</h2>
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
    <p>Your web session has expired. Log in again to keep using the client.</p>
    <p><!-- svelte-ignore a11y_autofocus --><a {href} autofocus>Log in</a></p>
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
  a {
    color: #8ab4ff;
  }
</style>
