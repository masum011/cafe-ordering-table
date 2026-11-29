export function blockRefreshShortcuts() {
  const handleKeyDown = (event) => {
    const key = event.key.toLowerCase();
    const isRefreshShortcut =
      key === 'f5' || ((event.ctrlKey || event.metaKey) && key === 'r');

    if (isRefreshShortcut) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  window.addEventListener('keydown', handleKeyDown, true);
  return () => window.removeEventListener('keydown', handleKeyDown, true);
}
