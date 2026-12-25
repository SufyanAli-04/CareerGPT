// Kept in its own tiny file so the login and sign-up pages can warm the dashboard without pulling the route table into their chunk.

/** Start downloading the dashboard (and its charts) in the background; called where signing in is imminent. */
export const preloadDashboard = (): void => {
  void import('../pages/Dashboard');
};
