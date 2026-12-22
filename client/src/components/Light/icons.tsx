const S = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none' } as const;
const stroke = { stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const ICONS = {
  dashboard: <svg {...S}><rect x="3" y="3" width="8" height="8" rx="2" {...stroke} /><rect x="13" y="3" width="8" height="8" rx="2" {...stroke} /><rect x="3" y="13" width="8" height="8" rx="2" {...stroke} /><rect x="13" y="13" width="8" height="8" rx="2" {...stroke} /></svg>,
  chat: <svg {...S}><path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V5Z" {...stroke} /></svg>,
  resume: <svg {...S}><path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" {...stroke} /><path d="M14 3v5h5M9.5 13h5M9.5 17h5" {...stroke} /></svg>,
  jobs: <svg {...S}><circle cx="11" cy="11" r="7" {...stroke} /><path d="m20 20-3.8-3.8" {...stroke} /></svg>,
  roadmap: <svg {...S}><path d="M5 20V9a3 3 0 0 1 3-3h8M19 4v11a3 3 0 0 1-3 3H8" {...stroke} /><circle cx="5" cy="20" r="1.6" fill="currentColor" /><circle cx="19" cy="4" r="1.6" fill="currentColor" /></svg>,
  interview: <svg {...S}><rect x="9" y="3" width="6" height="11" rx="3" {...stroke} /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" {...stroke} /></svg>,
  notes: <svg {...S}><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5v-13Z" {...stroke} /></svg>,
  profile: <svg {...S}><circle cx="12" cy="8" r="4" {...stroke} /><path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" {...stroke} /></svg>,
  settings: <svg {...S}><circle cx="12" cy="12" r="3.2" {...stroke} /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" {...stroke} /></svg>,
  users: <svg {...S}><circle cx="9" cy="8" r="3.5" {...stroke} /><path d="M2.5 20c.8-3.3 3.3-5 6.5-5s5.7 1.7 6.5 5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 15.2c1.8.7 3 2.3 3.5 4.8" {...stroke} /></svg>,
  calendar: <svg {...S}><rect x="3.5" y="5" width="17" height="15" rx="2" {...stroke} /><path d="M3.5 10h17M8 3v4M16 3v4" {...stroke} /></svg>,
  upload: <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 16V4m0 0L7 9m5-5 5 5" {...stroke} /><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" {...stroke} /></svg>,
  logout: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" {...stroke} /></svg>,
};

