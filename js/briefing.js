// The briefing: a dialog with the story, the goal and the rules of the game.
// It opens by itself when a new game starts, and the How to play button opens
// it again. Closing it (Start or Escape) puts the focus back in the editor.

/**
 * @param {HTMLDialogElement} dialog
 * @param {HTMLElement} focusAfter  The element that gets the focus when the briefing closes.
 */
export function createBriefing(dialog, focusAfter) {
  dialog.addEventListener("close", () => focusAfter.focus());

  return {
    open() {
      if (dialog.open) return;
      dialog.showModal();
      // Start reading from the top, at the story.
      dialog.scrollTop = 0;
    },
  };
}
