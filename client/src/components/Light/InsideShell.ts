import { createContext } from 'react';

/**
 * True while a page renders inside the persistent AppLayout (so it must not mount its own shell).
 * Kept in its own file so the context object keeps one identity, even while the dev server hot-reloads the shell.
 */
export const InsideShell = createContext(false);
