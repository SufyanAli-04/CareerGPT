import React from 'react';
import LegalLayout from '../../components/Light/LegalLayout';

const sections = [
  { id: 'accept', label: '1. Acceptance of Terms' },
  { id: 'security', label: '2. User Account Security' },
  { id: 'nature', label: '3. Nature of AI Services' },
  { id: 'usage', label: '4. Permissible Use' },
  { id: 'billing', label: '5. Subscriptions & Billing' },
  { id: 'changes', label: '6. Changes to Terms' },
];

const TermsOfService: React.FC = () => (
  <LegalLayout
    eyebrow={"Usage terms · Last updated: May 24, 2026"}
    title={"Terms of Service"}
    intro={"Please read these terms carefully before accessing or using the CareerGPT career enhancement platform."}
    sections={sections}
    current="/terms"
    footerLabel={"CareerGPT Compliance"}
  >
      <section id="accept">
                    <h2>1. Acceptance of Terms</h2>
                    <p>
                      By creating an account, registering, or using any feature inside CareerGPT (including the Resume Analyzer, Job Matcher, AI Career Mentor, or Interview Simulator), you agree to be bound by these Terms of Service. If you do not agree to all of these terms, please do not access or use our services.
                    </p>
                  </section>

      <section id="security">
                    <h2>2. User Account Security</h2>
                    <p>
                      You must provide accurate and complete registration info when creating a free or premium account. You are solely responsible for maintaining the confidentiality of your credentials. You agree to immediately notify CareerGPT of any unauthorized breach of your login credentials.
                    </p>
                  </section>

      <section id="nature">
                    <h2>3. Nature of AI Services & Limitation of Liability</h2>
                    <p>
                      CareerGPT leverages complex large language models (LLMs) to perform automated ATS scans, formulate roadmaps, and host simulated HR dialogues. You explicitly understand and agree that:
                    </p>
                    <ul>
                      <li><strong>AI Interpretations:</strong> The scores, feedback metrics, and structural suggestions provided are diagnostic mock estimates. We do not guarantee employment, recruiter callbacks, or job offers.</li>
                      <li><strong>No Professional Career/Legal Counsel:</strong> You hold the ultimate responsibility to verify the accuracy of resume edits and application strategies prior to submitting them to employers.</li>
                      <li><strong>LLM Hallucinations:</strong> As with all generative AI models, responses may occasionally contain discrepancies. We hold no liability for errors or automated feedback ratings.</li>
                    </ul>
                  </section>

      <section id="usage">
                    <h2>4. Permissible Use & Resource Fair-Usage</h2>
                    <p>
                      To guarantee optimal speed, security, and equal resource availability across our MERN stack platform:
                    </p>
                    <ul>
                      <li>You may not run scraping algorithms, security probes, or batch loaders against our Express API endpoints.</li>
                      <li>You may not use account access to build competitive tools or bypass active rate limits on resume processing or interview sessions.</li>
                      <li>Abuse of pricing quota limits may result in temporary suspension or cancellation of account privileges.</li>
                    </ul>
                  </section>

      <section id="billing">
                    <h2>5. Subscriptions, Payments & Billing</h2>
                    <p>
                      Premium features (like advanced HR simulations, deep ATS scoring lists, and prioritised AI responses) are subject to billing packages outlined on the landing page. Payment packages are non-refundable, and subscription plans renew automatically unless cancelled in settings.
                    </p>
                  </section>

      <section id="changes">
                    <h2>6. Changes to Terms</h2>
                    <p>
                      CareerGPT reserves the right to modify these Terms of Service at any time. We will post notification updates within your dashboard settings or alert you via email when critical changes are rolled out.
                    </p>
                  </section>
  </LegalLayout>
);

export default TermsOfService;
