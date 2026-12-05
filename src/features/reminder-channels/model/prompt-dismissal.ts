const storageKey = 'mental:reminders-prompt-dismissed';

export function isPromptDismissed(): boolean {
  try {
    return localStorage.getItem(storageKey) === '1';
  } catch {
    return false;
  }
}

export function dismissPrompt(): void {
  try {
    localStorage.setItem(storageKey, '1');
  } catch {
    /* без хранилища плашка вернётся при следующем заходе */
  }
}
