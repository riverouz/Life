/**
 * Listens to one of the Android app's own plugins. The bridge hands back a promise once Capacitor's
 * library is loaded and the handle itself before that, so waiting on it directly breaks on some opens.
 */
export async function listen<T = unknown>(plugin: { addListener(ev: never, fn: never): unknown }, ev: string, fn: (x: T) => void): Promise<{ remove(): void }> {
  const add = plugin.addListener as unknown as (ev: string, fn: (x: T) => void) => unknown;
  return (await add.call(plugin, ev, fn)) as { remove(): void };
}
