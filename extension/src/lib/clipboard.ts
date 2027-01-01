/**
 * Copies text. The floating panel is a frame inside the job site, and a site can
 * switch the clipboard API off for everything in it: then the older copy command does it.
 */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    const focused = document.activeElement as HTMLElement | null;
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    focused?.focus({ preventScroll: true });
    if (!ok) throw err;
  }
}
