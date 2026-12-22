import React from 'react';
import LegalLayout from '../../components/Light/LegalLayout';

const sections = [
  { id: 'collect', label: '1. Information We Collect' },
  { id: 'use', label: '2. How We Use Information' },
  { id: 'sharing', label: '3. Data Sharing & APIs' },
  { id: 'security', label: '4. Retention & Security' },
  { id: 'rights', label: '5. Your Privacy Rights' },
];

const PrivacyPolicy: React.FC = () => (
  <LegalLayout
    eyebrow={"Last updated: May 24, 2026"}
    title={"Privacy Policy"}
    intro={"Your trust is our priority. Learn how we handle your resume, chats, and personal data with security and confidentiality."}
    sections={sections}
    current="/privacy"
    footerLabel={"CareerGPT Security Team"}
  >
      <section id="collect">
                    <h2>1. Information We Collect</h2>
                    <p>
                      At CareerGPT, we collect and process specific information to provide premium AI career mentorship, resume analysis, and interview simulations. This includes:
                    </p>
                    <ul>
                      <li><strong>Account Credentials:</strong> Name, email address, password, and profile preferences (theme, language, selected subscription plan).</li>
                      <li><strong>Resume Data:</strong> CV files (PDF/Word format) that you upload for ATS score analysis, bullet-point matching, and experience grading.</li>
                      <li><strong>Interview Submissions:</strong> Voice transcripts, ratings, and feedback responses submitted during our mock HR, Technical, and Behavioral simulations.</li>
                      <li><strong>Notes & Roadmap Data:</strong> Structured learning notes, roadmaps, and tasks created inside the notes dashboard.</li>
                      <li><strong>Chat Transcripts:</strong> Conversation histories recorded with the AI Career Mentor.</li>
                    </ul>
                  </section>

      <section id="use">
                    <h2>2. How We Use Your Information</h2>
                    <p>
                      We utilize advanced language learning models (LLMs) and scoring algorithms to process your data for the following core purposes:
                    </p>
                    <ul>
                      <li>To evaluate resume strengths, identify structural flaws, and suggest matching job positions.</li>
                      <li>To dynamically adjust and customize AI Career chatbot interactions according to your skill set.</li>
                      <li>To benchmark mock interview answers against industry standards and provide constructive feedback scores.</li>
                      <li>To track, persist, and store user learning roadmaps and notification logs.</li>
                    </ul>
                  </section>

      <section id="sharing">
                    <h2>3. Data Sharing & Third-Party Services</h2>
                    <p>
                      We never sell or rent your personal information to third parties. In order to provide AI analyses, we securely route relevant text fragments (such as CV text or chatbot prompts) to trusted LLM service provider APIs (like OpenAI and Google Gemini).
                    </p>
                    <p>
                      All transit channels are secured using modern SSL/TLS encryption protocols, and we contractually verify that providers do not utilize your training inputs to build public models.
                    </p>
                  </section>

      <section id="security">
                    <h2>4. Data Retention & Security</h2>
                    <p>
                      Your security is our absolute commitment. We apply industrial-grade encryption standards for storing profile records, roadmaps, and CV analyses. You retain full control over your documents, and you may delete your uploaded resumes or clear your chat transcripts at any time.
                    </p>
                  </section>

      <section id="rights">
                    <h2>5. Your Privacy Rights</h2>
                    <p>
                      Depending on your location, you may have rights under the General Data Protection Regulation (GDPR) or similar regulations. You can export a copy of your stored skill records or request complete deletion of your account directly from your settings dashboard.
                    </p>
                  </section>
  </LegalLayout>
);

export default PrivacyPolicy;
