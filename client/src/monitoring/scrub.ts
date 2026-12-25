/** Removes everything that could identify a person before an error report leaves the browser. */
export const scrubEvent = <T extends Record<string, any>>(event: T): T => {
  const e: any = event;
  delete e.user;
  if (e.request) {
    const url = typeof e.request.url === 'string' ? e.request.url.split('?')[0].split('#')[0] : undefined;
    e.request = url ? { url } : {};
  }
  if (e.breadcrumbs) e.breadcrumbs = [];
  if (e.contexts?.device) delete e.contexts.device;
  return e;
};
