import React from 'react';
import LegalLayout from '../../components/Light/LegalLayout';

const sections = [
  { id: 'definition', label: '1. What are Cookies?' },
  { id: 'use', label: '2. How We Use Cookies' },
  { id: 'analytics', label: '3. Third-Party Analytics' },
  { id: 'manage', label: '4. Managing Cookie Prefs' },
];

const CookiePolicy: React.FC = () => (
  <LegalLayout
    eyebrow={"Last updated: May 24, 2026"}
    title={"Cookie Policy"}
    intro={"Find out how and why CareerGPT uses cookies and local storage tokens to personalize your career experience."}
    sections={sections}
    current="/cookies"
    footerLabel={"CareerGPT cookies"}
  >
      <section id="definition">
                    <h2>1. What are Cookies and Local Storage?</h2>
                    <p>
                      Cookies are small text data blocks sent to your web browser and stored on your hard drive when you visit a website. CareerGPT also uses browser "Local Storage" (localStorage) to store auth session tokens, notification histories, and user dashboard settings, ensuring a fast and responsive interface.
                    </p>
                  </section>

      <section id="use">
                    <h2>2. How We Use Cookies & Local Storage</h2>
                    <p>
                      We divide our tracking and persistence markers into three essential categories:
                    </p>
                    <ul>
                      <li><strong>Essential & Authentication Tokens:</strong> We store authorization state markers to keep you logged in as you navigate between modules (Resume, Jobs, Interview, Roadmap, Notes, Chatbot). These are critical for system operation.</li>
                      <li><strong>Preference Cache:</strong> We save active configurations, such as your selected dark/light theme setting, menu collapse preferences, and language selection.</li>
                      <li><strong>Notifications Logs:</strong> Persistent user alerts are saved locally in the browser to remember which updates have been read, preventing double alerts.</li>
                    </ul>
                  </section>

      <section id="analytics">
                    <h2>3. Third-Party Analytics</h2>
                    <p>
                      We may utilize third-party dashboard trackers (like Google Analytics) to gather anonymous performance data. This reports on page traffic, feature usage speeds, and loading diagnostics to help us prioritize server optimizations.
                    </p>
                  </section>

      <section id="manage">
                    <h2>4. Managing Your Cookie Preferences</h2>
                    <p>
                      Most web browsers permit cookie customization directly via application settings. You can instruct your browser to block or erase stored session history. Please notice that disabling cookies will prevent the CareerGPT dashboard from identifying your credentials, meaning you will not be able to log in or save CV matching records.
                    </p>
                  </section>
  </LegalLayout>
);

export default CookiePolicy;
