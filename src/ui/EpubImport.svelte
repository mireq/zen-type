<script lang="ts">
	import { routeHash } from './router.ts';
	import { addBook } from './upload.ts';

	const BOOK_TYPES = '.epub,application/epub+zip,.pdf,application/pdf,.txt,text/plain,.md,.markdown,text/markdown';
	let { status = $bindable(), dropzone = false }: { status: string; dropzone?: boolean } = $props();
	let dragging = $state(false);
	let pasteDialog: HTMLDialogElement | undefined = $state();
	let pastedTitle = $state('');
	let pastedText = $state('');

	async function upload(file: File | undefined, startTyping = false): Promise<void> {
		if (!file) return;
		try {
			const id = await addBook(file, (text) => { status = text; });
			// The book page lets the user pick where to start; pasted text is short, so typing starts at once.
			if (id) location.hash = routeHash(startTyping ? { screen: 'typing', bookId: id, chapter: 0 } : { screen: 'book', bookId: id });
		}
		catch (error) {
			status = `Could not open ${file.name}: ${error instanceof Error ? error.message : String(error)}`;
		}
	}
	function chosen(event: Event): void {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		// Cleared, so choosing the same file again fires `change`.
		input.value = '';
		void upload(file);
	}
	function dropped(event: DragEvent): void {
		event.preventDefault();
		dragging = false;
		void upload(event.dataTransfer?.files[0]);
	}
	function pasted(): void {
		if (pasteDialog?.returnValue !== 'start' || !pastedText.trim()) return;
		// A text file runs the same cleaner, review and storage as an uploaded TXT.
		const title = pastedTitle.trim() || 'Pasted text';
		void upload(new File([pastedText], `${title}.txt`, { type: 'text/plain' }), true);
		pastedTitle = pastedText = '';
	}
</script>

{#if dropzone}
	<label class="dropzone" class:dropzone--active={dragging} ondragover={(event) => { event.preventDefault(); dragging = true; }} ondragleave={() => (dragging = false)} ondrop={dropped}>
		<span class="dropzone__plus" aria-hidden="true">+</span><span>Drop an EPUB, PDF, TXT or Markdown file here<br>or choose a file</span>
		<input class="visually-hidden" type="file" accept={BOOK_TYPES} onchange={chosen}>
	</label>
{:else}
	<label class="button button--quiet file-button">Import book<input class="visually-hidden" type="file" accept={BOOK_TYPES} onchange={chosen}></label>
	<button class="button button--quiet" type="button" onclick={() => { pasteDialog!.returnValue = ''; pasteDialog!.showModal(); }}>Paste text</button>
	<dialog class="paste" bind:this={pasteDialog} aria-labelledby="paste-title" onclose={pasted}>
		<h2 id="paste-title">Paste text</h2>
		<form method="dialog">
			<label class="paste__field"><span class="field__label">Title</span><input class="paste__input" type="text" placeholder="Pasted text" bind:value={pastedTitle}></label>
			<label class="paste__field"><span class="field__label">Text</span><textarea class="paste__input" rows="12" required bind:value={pastedText}></textarea></label>
			<div class="paste__buttons">
				<button value="cancel" class="button button--ghost" formnovalidate>Cancel</button>
				<button value="start" class="button">Start typing</button>
			</div>
		</form>
	</dialog>
{/if}

<style>
	/* The fields sit inside the form, so the global dialog form row moves to the button row. */
	.paste form { display: block; margin: 0; padding: 0; border: none; }
	.paste__field { display: grid; gap: var(--space-2); margin-bottom: var(--space-4); }
	.paste__input { width: 100%; padding: var(--space-2) var(--space-3); border: var(--rule-strong); border-radius: var(--radius-sm); background: var(--color-surface); color: var(--color-ink); font: inherit; font-size: var(--text-sm); }
	.paste__input:focus-visible { border-color: var(--color-primary); }
	textarea.paste__input { resize: vertical; }
	.paste__buttons { display: flex; justify-content: flex-end; gap: var(--space-3); margin-top: var(--space-6); padding-top: var(--space-4); border-top: var(--rule); }
</style>
