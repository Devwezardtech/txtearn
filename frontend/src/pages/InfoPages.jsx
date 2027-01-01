import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const DEFAULT_CONTACT_EMAIL = "support@txtearn.app";
const DEFAULT_WEBSITE = "https://txtearn.vercel.app";

const PageShell = ({ title, subtitle, children }) => (
  <div className="min-h-screen bg-txt-bg py-10 px-4">
    <div className="max-w-3xl mx-auto txt-card p-8">
      <h1 className="text-3xl font-bold text-txt-black mb-1">{title}</h1>
      {subtitle && <p className="text-sm text-txt-gray mb-6">{subtitle}</p>}
      <div className="space-y-5 text-sm text-txt-dark leading-relaxed">{children}</div>
      <div className="mt-8 pt-4 border-t border-txt-light">
        <Link to="/" className="text-txt-gray hover:text-txt-black text-sm" aria-label="Back to Home">&larr;</Link>
      </div>
    </div>
  </div>
);

const SectionTitle = ({ children }) => <h2 className="text-lg font-semibold text-txt-black mt-2">{children}</h2>;
const P = ({ children }) => <p>{children}</p>;
const Ul = ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>;
const Li = ({ children }) => <li>{children}</li>;

const useSiteSettings = () => {
  const [settings, setSettings] = useState({
    siteWebsite: DEFAULT_WEBSITE,
    siteContactEmail: DEFAULT_CONTACT_EMAIL,
  });

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await api.get("/settings");
        const s = res.data?.settings || {};
        if (!mounted) return;
        setSettings({
          siteWebsite: String(s.siteWebsite || "").trim() || DEFAULT_WEBSITE,
          siteContactEmail: String(s.siteContactEmail || s.contactEmail || "").trim() || DEFAULT_CONTACT_EMAIL,
        });
      } catch {
        // Keep defaults
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  return settings;
};

const WebsiteLink = () => {
  const { siteWebsite } = useSiteSettings();
  return <a href={siteWebsite} className="text-blue-600 underline" target="_blank" rel="noreferrer">{siteWebsite}</a>;
};
const EmailLink = () => {
  const { siteContactEmail } = useSiteSettings();
  return <a href={`mailto:${siteContactEmail}`} className="text-blue-600 underline">{siteContactEmail}</a>;
};

export const AboutPage = () => (
  <PageShell title="About Us" subtitle="TxtEarn - Share. Connect. Earn.">
    <P>Welcome to TxtEarn, a social platform built to give everyone an opportunity to express themselves, connect with others, and participate in a community where content creators and everyday users can grow together.</P>
    <P>We believe that sharing ideas should be simple and accessible. You don't need to be a celebrity, influencer, or well-known personality to have a voice online.</P>

    <SectionTitle>What You Can Do on TxtEarn</SectionTitle>
    <Ul>
      <Li>Share short text posts and ideas.</Li>
      <Li>Discover and interact with content from other users.</Li>
      <Li>Connect with a growing online community.</Li>
      <Li>Participate in eligible content monetization opportunities, subject to platform rules, eligibility requirements, and availability.</Li>
    </Ul>

    <SectionTitle>Our Mission</SectionTitle>
    <P>Our mission is to create an accessible social platform where ordinary people and small creators have an opportunity to share their voices and potentially earn through eligible content monetization.</P>

    <SectionTitle>Our Vision</SectionTitle>
    <P>We aim to build a fair, engaging, and sustainable online community where people can share, connect, and grow together.</P>

    <SectionTitle>Our Commitment</SectionTitle>
    <P>We are committed to continuously improving the platform, encouraging a respectful community, protecting user information, and providing clear and transparent information about our features, policies, and monetization opportunities.</P>
    <P>TxtEarn is continuously evolving. Features, services, and monetization programs may change as the platform grows. Any significant changes will be communicated through the appropriate platform channels or updated policies.</P>

    <P><strong>Website:</strong> <WebsiteLink /></P>
    <P><strong>Contact:</strong> <EmailLink /></P>
  </PageShell>
);

export const PrivacyPolicyPage = () => (
  <PageShell title="Privacy Policy" subtitle="Effective Date: January 1, 2027">
    <P>TxtEarn ("we," "our," or "us") respects your privacy. This Privacy Policy explains how we collect, use, store, disclose, and protect personal information when you access or use our website and services.</P>
    <P>This policy applies to information collected through the TxtEarn website, accounts, and platform features.</P>

    <SectionTitle>1. Information We Collect</SectionTitle>
    <P>Depending on how you use TxtEarn and which features are available, we may collect the following information:</P>
    <P><strong>Account Information</strong></P>
    <Ul>
      <Li>Username</Li>
      <Li>Email address</Li>
      <Li>Password, stored using appropriate password-hashing methods</Li>
      <Li>Profile information you choose to provide</Li>
      <Li>Information received from third-party sign-in services when you choose to use them, such as Google Sign-In</Li>
    </Ul>
    <P><strong>User-Generated Content</strong></P>
    <Ul>
      <Li>Text posts</Li>
      <Li>Comments and replies</Li>
      <Li>Likes and other interactions</Li>
      <Li>Profile details and uploaded content, where supported</Li>
    </Ul>
    <P><strong>Usage and Technical Information</strong></P>
    <Ul>
      <Li>IP address</Li>
      <Li>Browser and device information</Li>
      <Li>Pages visited and platform activity</Li>
      <Li>Login activity and session information</Li>
      <Li>Interaction and usage records</Li>
    </Ul>
    <P><strong>Monetization and Payment Information</strong></P>
    <P>If monetization and withdrawal features are available, we may collect information needed to manage eligible earnings and payout requests, such as:</P>
    <Ul>
      <Li>Earnings and transaction records</Li>
      <Li>Withdrawal request details</Li>
      <Li>Payment account name</Li>
      <Li>Payment information submitted by the user</Li>
    </Ul>
    <P>Please do not submit passwords, one-time passwords (OTPs), PINs, or confidential banking login credentials to TxtEarn.</P>

    <SectionTitle>2. How We Use Your Information</SectionTitle>
    <P>We may use collected information to:</P>
    <Ul>
      <Li>Create, verify, and manage user accounts.</Li>
      <Li>Operate and maintain TxtEarn.</Li>
      <Li>Display posts and social interactions.</Li>
      <Li>Provide platform features and user support.</Li>
      <Li>Prevent spam, fraud, abuse, and unauthorized access.</Li>
      <Li>Monitor platform security and performance.</Li>
      <Li>Calculate and manage eligible monetization earnings.</Li>
      <Li>Process and record withdrawal requests when available.</Li>
      <Li>Respond to inquiries and support requests.</Li>
      <Li>Improve our website, services, and user experience.</Li>
      <Li>Comply with applicable laws and legal obligations.</Li>
    </Ul>
    <P>We process personal information only for legitimate and disclosed purposes and in accordance with applicable privacy laws.</P>

    <SectionTitle>3. Cookies and Advertising Technologies</SectionTitle>
    <P>TxtEarn may use cookies and similar technologies to:</P>
    <Ul>
      <Li>Maintain login sessions and account security.</Li>
      <Li>Remember user preferences.</Li>
      <Li>Improve website functionality.</Li>
      <Li>Understand website traffic and usage.</Li>
      <Li>Support advertising services, where enabled.</Li>
    </Ul>
    <P>Third-party advertising providers, including Google where applicable, may use cookies, web beacons, IP addresses, or similar technologies to serve, measure, and personalize advertisements.</P>
    <P>Third-party vendors, including Google, may use cookies to serve advertisements based on a user's previous visits to TxtEarn or other websites.</P>
    <P>You can learn more about how Google uses data when you use partner websites here:</P>
    <P><a href="https://policies.google.com/technologies/partner-sites" className="text-blue-600 underline" target="_blank" rel="noreferrer">https://policies.google.com/technologies/partner-sites</a></P>
    <P>You may manage Google's personalized advertising settings here:</P>
    <P><a href="https://adssettings.google.com/" className="text-blue-600 underline" target="_blank" rel="noreferrer">https://adssettings.google.com/</a></P>
    <P>You can also manage cookies through your browser settings. Disabling certain cookies may affect some website features.</P>

    <SectionTitle>4. How We Share Information</SectionTitle>
    <P>We do not sell users' personal information as part of our ordinary platform operations.</P>
    <P>We may share or allow access to information when necessary with:</P>
    <Ul>
      <Li><strong>Hosting and infrastructure providers</strong> that help operate and maintain TxtEarn.</Li>
      <Li><strong>Authentication and security providers</strong> that help protect accounts and prevent unauthorized access.</Li>
      <Li><strong>Analytics and advertising providers</strong> that help measure website usage or deliver advertisements, where enabled.</Li>
      <Li><strong>Payment providers</strong> that help process eligible payments and withdrawals, where available.</Li>
      <Li><strong>Legal authorities or other parties</strong> when disclosure is required by law or necessary to protect rights, safety, and platform security.</Li>
    </Ul>
    <P>These providers may process information under their own applicable privacy policies and agreements.</P>

    <SectionTitle>5. Third-Party Services and External Links</SectionTitle>
    <P>TxtEarn may integrate third-party services for hosting, authentication, analytics, security, advertising, and payment processing.</P>
    <P>When you use these services, certain information may be processed by the relevant provider as necessary to provide its service.</P>
    <P>TxtEarn does not control the independent privacy practices of third-party websites and services. We encourage users to review the privacy policies of those providers.</P>
    <P>Some providers may process information in countries outside your location. Where applicable, we take reasonable steps to ensure that personal information remains protected in accordance with applicable privacy requirements.</P>

    <SectionTitle>6. Data Protection and Security</SectionTitle>
    <P>We implement reasonable technical, organizational, and administrative measures designed to protect personal information against unauthorized access, disclosure, alteration, loss, or misuse.</P>
    <P>However, no website, online service, or electronic storage system can guarantee absolute security.</P>
    <P>Users are responsible for keeping their account credentials confidential and notifying us if they suspect unauthorized access to their accounts.</P>

    <SectionTitle>7. Data Retention</SectionTitle>
    <P>We retain personal information only for as long as reasonably necessary to fulfill the purposes described in this Privacy Policy, including:</P>
    <Ul>
      <Li>Maintaining user accounts and providing platform services.</Li>
      <Li>Keeping relevant security and activity records.</Li>
      <Li>Maintaining earnings, payment, and transaction records.</Li>
      <Li>Resolving disputes and investigating suspicious activity.</Li>
      <Li>Complying with applicable legal and regulatory requirements.</Li>
    </Ul>
    <P>When information is no longer necessary, we will take reasonable steps to delete, anonymize, or securely dispose of it, subject to applicable legal and operational requirements.</P>
    <P>Some records may need to be retained after an account is closed when required for legitimate purposes or by law.</P>

    <SectionTitle>8. Your Privacy Rights</SectionTitle>
    <P>Subject to applicable laws, including the Philippine Data Privacy Act of 2012, you may have the right to:</P>
    <Ul>
      <Li>Be informed about how your personal information is processed.</Li>
      <Li>Request access to your personal information.</Li>
      <Li>Request correction of inaccurate or incomplete information.</Li>
      <Li>Request the blocking, removal, or destruction of personal information where legally applicable.</Li>
      <Li>Object to certain types of processing.</Li>
      <Li>Withdraw consent when processing is based on consent.</Li>
      <Li>Request data portability where applicable.</Li>
      <Li>Lodge a complaint with the National Privacy Commission if you believe your privacy rights have been violated.</Li>
    </Ul>
    <P>To exercise your privacy rights or ask questions about how your information is handled, contact us through the contact information provided below. We may need to verify your identity before processing certain requests.</P>

    <SectionTitle>9. Children's Privacy</SectionTitle>
    <P>TxtEarn is not intended for children under the age of 13. Users must meet the minimum age requirements applicable in their location.</P>
    <P>We do not knowingly intend to collect personal information from children under 13. If we become aware that such information has been collected in violation of applicable requirements, we will take appropriate steps to address it.</P>

    <SectionTitle>10. Changes to This Privacy Policy</SectionTitle>
    <P>We may update this Privacy Policy when our services, features, or legal requirements change.</P>
    <P>Updated versions will be published on this page with a revised effective date. We encourage users to review this page periodically.</P>

    <SectionTitle>11. Contact Us</SectionTitle>
    <P>For questions, privacy-related requests, or concerns about this Privacy Policy, you may contact TxtEarn through the following:</P>
    <P><strong>Website:</strong> <WebsiteLink /></P>
    <P><strong>Contact Email:</strong> <EmailLink /></P>
    <P>We will review privacy-related inquiries and respond as appropriate.</P>
  </PageShell>
);

export const TermsPage = () => (
  <PageShell title="Terms and Conditions" subtitle="Effective Date: January 1, 2027">
    <P>Welcome to TxtEarn. These Terms and Conditions govern your access to and use of the TxtEarn website, accounts, and services.</P>
    <P>By creating an account or using TxtEarn, you agree to these Terms and Conditions. If you do not agree, please discontinue using the platform.</P>

    <SectionTitle>1. Eligibility</SectionTitle>
    <P>You must meet the minimum age requirements applicable in your location to use TxtEarn.</P>
    <P>By creating an account, you agree to:</P>
    <Ul>
      <Li>Provide accurate and complete registration information.</Li>
      <Li>Keep your account information updated.</Li>
      <Li>Use the platform in compliance with applicable laws and these Terms.</Li>
    </Ul>
    <P>You must not impersonate another person or create accounts for fraudulent or deceptive purposes.</P>

    <SectionTitle>2. User Accounts and Security</SectionTitle>
    <P>You are responsible for:</P>
    <Ul>
      <Li>Maintaining the security of your account.</Li>
      <Li>Keeping your login credentials confidential.</Li>
      <Li>All activities performed through your account.</Li>
      <Li>Notifying us if you suspect unauthorized access.</Li>
    </Ul>
    <P>You must not access another user's account without permission or use another person's identity.</P>

    <SectionTitle>3. User Content and Posting</SectionTitle>
    <P>TxtEarn allows users to publish short text-based posts and interact with other users.</P>
    <P>You are responsible for the content you publish and must ensure that you have the necessary rights and permissions to share it.</P>
    <P>You agree not to publish content that:</P>
    <Ul>
      <Li>Violates applicable laws.</Li>
      <Li>Promotes violence or illegal activities.</Li>
      <Li>Contains harassment, threats, bullying, or targeted abuse.</Li>
      <Li>Infringes copyrights, trademarks, or other intellectual property rights.</Li>
      <Li>Contains scams, spam, or deceptive promotions.</Li>
      <Li>Contains malicious links or harmful material.</Li>
      <Li>Violates our Community Guidelines.</Li>
    </Ul>
    <P>TxtEarn may remove content or restrict accounts that violate these Terms or applicable policies.</P>

    <SectionTitle>4. Monetization and Creator Earnings</SectionTitle>
    <P>TxtEarn may provide eligible users with opportunities to earn through content monetization programs.</P>
    <P>Participation in monetization is subject to eligibility requirements, platform rules, advertising-provider policies, and program availability.</P>
    <P>Important conditions:</P>
    <Ul>
      <Li>Monetization is not guaranteed for every user or every post.</Li>
      <Li>Earnings depend on eligible advertising activity and finalized revenue.</Li>
      <Li>Post views alone do not guarantee earnings.</Li>
      <Li>Invalid, fraudulent, or artificially generated traffic may be excluded.</Li>
      <Li>Users must comply with applicable advertising policies and monetization requirements.</Li>
    </Ul>
    <P>Where an approved monetization program permits revenue sharing, the intended creator revenue share may be 60% of eligible revenue attributed to qualifying content, while TxtEarn may retain 40%.</P>
    <P>This revenue-sharing arrangement is subject to applicable advertising-provider approval, agreements, and program rules. It does not apply automatically where a third-party provider does not authorize such distribution.</P>
    <P>Revenue from other advertising placements on the platform may be treated separately and may belong entirely to TxtEarn.</P>
    <P>TxtEarn may adjust monetization eligibility, calculations, or program conditions when necessary, subject to applicable laws and updated platform policies.</P>

    <SectionTitle>5. Withdrawals and Payments</SectionTitle>
    <P>If withdrawal services are available, eligible users may submit withdrawal requests through the platform.</P>
    <P>Withdrawals are subject to:</P>
    <Ul>
      <Li>Minimum withdrawal requirements displayed by TxtEarn.</Li>
      <Li>Account or identity verification where required.</Li>
      <Li>Availability and finalization of funds.</Li>
      <Li>Fraud prevention and transaction checks.</Li>
      <Li>Applicable payment-provider requirements.</Li>
    </Ul>
    <P>Submitting a withdrawal request does not guarantee automatic approval or immediate payment.</P>
    <P>Payout schedules may depend on the receipt and finalization of advertising revenue, payment-provider processing, and the availability of funds.</P>
    <P>TxtEarn may delay, reject, or investigate suspicious or invalid earnings and transactions, subject to applicable laws and program rules.</P>
    <P>Users are responsible for ensuring that their submitted payment information is accurate and belongs to them or is otherwise authorized for their use.</P>

    <SectionTitle>6. Advertising Rules</SectionTitle>
    <P>TxtEarn may display advertisements through third-party advertising providers.</P>
    <P>Users must not:</P>
    <Ul>
      <Li>Click their own advertisements to generate earnings.</Li>
      <Li>Ask, encourage, or pressure others to click advertisements.</Li>
      <Li>Use bots or automated traffic to generate impressions or clicks.</Li>
      <Li>Participate in artificial impression or click schemes.</Li>
      <Li>Manipulate advertising systems or measurement results.</Li>
    </Ul>
    <P>Violations may result in withheld or adjusted earnings, account restrictions, suspension, or termination, subject to applicable policies and laws.</P>

    <SectionTitle>7. Prohibited Activities</SectionTitle>
    <P>You may not:</P>
    <Ul>
      <Li>Attempt to hack, disrupt, or compromise TxtEarn.</Li>
      <Li>Use automated systems to manipulate engagement or earnings.</Li>
      <Li>Exploit platform bugs for financial gain.</Li>
      <Li>Access another user's account without permission.</Li>
      <Li>Distribute malicious software or harmful links.</Li>
      <Li>Engage in fraudulent, deceptive, or unlawful activity.</Li>
      <Li>Interfere with the normal operation of the platform.</Li>
    </Ul>

    <SectionTitle>8. Account Suspension and Termination</SectionTitle>
    <P>TxtEarn may remove content, restrict features, suspend, or terminate accounts that violate these Terms or threaten the safety, integrity, or operation of the platform.</P>
    <P>Where appropriate, we may investigate suspicious activity before making decisions regarding related earnings or transactions.</P>
    <P>Users may discontinue using TxtEarn and request account-related assistance through our contact information.</P>

    <SectionTitle>9. Intellectual Property and User Content</SectionTitle>
    <P>Users retain ownership of the content they create and publish, subject to the rights granted under these Terms.</P>
    <P>By posting content on TxtEarn, you grant TxtEarn a non-exclusive, worldwide, royalty-free license to host, store, display, reproduce, and distribute that content as reasonably necessary to operate, maintain, and promote the platform.</P>
    <P>This license does not transfer ownership of your content to TxtEarn.</P>
    <P>You must have the necessary rights and permissions to publish any content you submit.</P>

    <SectionTitle>10. Third-Party Services and Advertisements</SectionTitle>
    <P>TxtEarn may integrate third-party services, including authentication, hosting, analytics, advertising, and payment providers.</P>
    <P>These services may be governed by their own terms, policies, and agreements.</P>
    <P>TxtEarn is not responsible for the independent terms or practices of third-party services. Users should review the relevant third-party policies when using those services.</P>

    <SectionTitle>11. Service Availability and Changes</SectionTitle>
    <P>TxtEarn may modify, suspend, or discontinue features or services when necessary for maintenance, security, legal compliance, or business reasons.</P>
    <P>We do not guarantee uninterrupted or error-free availability of the platform.</P>
    <P>Features, services, and monetization programs may change as TxtEarn evolves. Significant changes will be communicated through appropriate platform channels or updated policies.</P>

    <SectionTitle>12. Limitation of Liability</SectionTitle>
    <P>To the extent permitted by applicable law, TxtEarn is not liable for indirect, incidental, special, or consequential losses arising from the use of, or inability to use, the platform.</P>
    <P>TxtEarn does not guarantee uninterrupted service, specific earnings, monetization approval, or the availability of third-party services.</P>
    <P>Nothing in these Terms excludes or limits liability that cannot legally be excluded under applicable law.</P>

    <SectionTitle>13. Changes to These Terms</SectionTitle>
    <P>We may revise these Terms and Conditions from time to time.</P>
    <P>Updated versions will be published on this page with a revised effective date.</P>
    <P>Continued use of TxtEarn after updated Terms take effect constitutes acceptance of the revised Terms where permitted by applicable law.</P>

    <SectionTitle>14. Contact Information</SectionTitle>
    <P>For questions or concerns about these Terms and Conditions, contact TxtEarn through:</P>
    <P><strong>Website:</strong> <WebsiteLink /></P>
    <P><strong>Contact Email:</strong> <EmailLink /></P>
  </PageShell>
);

export const CommunityGuidelinesPage = () => (
  <PageShell title="Community Guidelines" subtitle="Effective Date: January 1, 2027">
    <P>TxtEarn aims to provide a safe, respectful, and welcoming environment where everyone can share ideas, connect, and participate in a growing online community.</P>
    <P>Every user plays an important role in maintaining a healthy and trustworthy platform. By using TxtEarn, you agree to follow these Community Guidelines.</P>

    <SectionTitle>1. Be Respectful</SectionTitle>
    <P>Treat other users with respect and courtesy.</P>
    <P>Disagreements and different opinions are welcome, but the following are not allowed:</P>
    <Ul>
      <Li>Harassment, bullying, or targeted abuse.</Li>
      <Li>Threats or encouragement of violence.</Li>
      <Li>Hate-based attacks or discriminatory abuse.</Li>
      <Li>Repeated unwanted or abusive behavior.</Li>
    </Ul>

    <SectionTitle>2. Share Original and Meaningful Content</SectionTitle>
    <P>We encourage users to share:</P>
    <Ul>
      <Li>Personal thoughts and experiences.</Li>
      <Li>Useful information and knowledge.</Li>
      <Li>Questions and constructive discussions.</Li>
      <Li>Creative ideas and original content.</Li>
      <Li>Positive and informative contributions.</Li>
    </Ul>
    <P>Respect other people's intellectual property. Do not copy, publish, or distribute content without the necessary rights or permission.</P>

    <SectionTitle>3. No Spam or Manipulation</SectionTitle>
    <P>Do not use TxtEarn to:</P>
    <Ul>
      <Li>Publish repetitive or misleading spam.</Li>
      <Li>Create fake accounts to manipulate engagement.</Li>
      <Li>Buy or sell fake likes, comments, or interactions.</Li>
      <Li>Use bots or automated systems to generate activity.</Li>
      <Li>Manipulate post views, monetization, or advertising activity.</Li>
      <Li>Repeatedly post irrelevant promotional content.</Li>
    </Ul>

    <SectionTitle>4. No Fraud or Scams</SectionTitle>
    <P>Do not use TxtEarn to deceive, exploit, or defraud other users.</P>
    <P>Prohibited activities include:</P>
    <Ul>
      <Li>Fake giveaways or misleading promotions.</Li>
      <Li>Fraudulent requests for money.</Li>
      <Li>Impersonation and identity deception.</Li>
      <Li>False financial or earning opportunities.</Li>
      <Li>Phishing links and attempts to steal personal information.</Li>
    </Ul>

    <SectionTitle>5. No Harmful or Illegal Content</SectionTitle>
    <P>Content involving illegal activities, exploitation, threats, or other prohibited material is not allowed.</P>
    <P>Users must not use TxtEarn to promote or facilitate activities that violate applicable laws or put others at risk.</P>

    <SectionTitle>6. Respect Privacy</SectionTitle>
    <P>Respect the privacy and personal information of others.</P>
    <P>Do not publish or share another person's private information without proper authorization, including:</P>
    <Ul>
      <Li>Private contact details.</Li>
      <Li>Account credentials and passwords.</Li>
      <Li>Confidential personal information.</Li>
      <Li>Private communications or records without appropriate permission.</Li>
    </Ul>
    <P>Never use TxtEarn to threaten, expose, or harass someone using their personal information.</P>

    <SectionTitle>7. Advertising Integrity</SectionTitle>
    <P>All advertising activity must comply with the applicable advertising provider's policies.</P>
    <P>Users must never:</P>
    <Ul>
      <Li>Click their own advertisements to generate earnings.</Li>
      <Li>Ask or encourage others to click advertisements.</Li>
      <Li>Generate artificial ad impressions or clicks.</Li>
      <Li>Use bots or automated traffic to manipulate advertising activity.</Li>
      <Li>Participate in fraudulent advertising or monetization schemes.</Li>
    </Ul>
    <P>Violations may affect monetization eligibility and may result in account restrictions or other enforcement actions.</P>

    <SectionTitle>8. Reporting Violations</SectionTitle>
    <P>If you encounter content or behavior that violates these Guidelines, report it using the available reporting feature or contact TxtEarn through the contact information on our website.</P>
    <P>When reporting an issue, provide enough information to help us review the concern.</P>

    <SectionTitle>9. Enforcement</SectionTitle>
    <P>TxtEarn may review reported content and investigate potential violations.</P>
    <P>Depending on the severity, frequency, and circumstances of a violation, we may:</P>
    <Ul>
      <Li>Remove content.</Li>
      <Li>Issue warnings.</Li>
      <Li>Restrict certain account features.</Li>
      <Li>Temporarily suspend accounts.</Li>
      <Li>Permanently terminate accounts.</Li>
      <Li>Withhold or investigate earnings associated with fraudulent activity, subject to applicable laws and program rules.</Li>
    </Ul>
    <P>We may take appropriate action even when a violation is not explicitly listed if it threatens the safety, integrity, or proper operation of TxtEarn.</P>

    <SectionTitle>10. Our Goal</SectionTitle>
    <P>We want TxtEarn to be a place where everyone has the opportunity to share, connect, and grow.</P>
    <P>Let's build a community that values respect, honesty, creativity, and fairness.</P>
  </PageShell>
);

export const ContactPage = () => (
  <PageShell title="Contact Us" subtitle="We're Here to Help!">
    <P>Have questions, suggestions, or concerns about TxtEarn? We'd love to hear from you.</P>
    <P>Whether you need assistance with your account, have questions about monetization, or want to share feedback, you can reach out to us using the contact information below.</P>

    <SectionTitle>1. Account Support</SectionTitle>
    <P>Contact us for assistance with:</P>
    <Ul>
      <Li>Registration and login problems.</Li>
      <Li>Account access and recovery issues.</Li>
      <Li>Profile and account settings.</Li>
      <Li>General account-related concerns.</Li>
    </Ul>

    <SectionTitle>2. Content and Community</SectionTitle>
    <P>You can contact us regarding:</P>
    <Ul>
      <Li>Reporting inappropriate content.</Li>
      <Li>Reporting spam, harassment, or abusive behavior.</Li>
      <Li>Community Guidelines concerns.</Li>
      <Li>Content-related questions.</Li>
    </Ul>

    <SectionTitle>3. Earnings and Withdrawals</SectionTitle>
    <P>For questions or concerns about:</P>
    <Ul>
      <Li>Monetization eligibility.</Li>
      <Li>Earnings records and calculations.</Li>
      <Li>Withdrawal requests.</Li>
      <Li>Payment and transaction concerns.</Li>
    </Ul>
    <P>Please note that earnings and withdrawals are subject to platform rules, eligibility requirements, and applicable payment-provider conditions.</P>

    <SectionTitle>4. Technical Support</SectionTitle>
    <P>Let us know if you experience:</P>
    <Ul>
      <Li>Website errors or loading problems.</Li>
      <Li>Bugs and unexpected behavior.</Li>
      <Li>Login or feature-related technical issues.</Li>
      <Li>Suggestions for improving TxtEarn.</Li>
    </Ul>

    <SectionTitle>5. General Inquiries</SectionTitle>
    <P>For:</P>
    <Ul>
      <Li>Partnerships and collaborations.</Li>
      <Li>Business inquiries.</Li>
      <Li>Platform feedback and suggestions.</Li>
      <Li>Other general questions about TxtEarn.</Li>
    </Ul>

    <SectionTitle>6. Contact Information</SectionTitle>
    <P><strong>Website:</strong> <WebsiteLink /></P>
    <P><strong>Email:</strong> <EmailLink /></P>
    <P>For faster assistance, please include a clear description of your concern. Do not include passwords, OTPs, or confidential banking credentials in your message.</P>
    <P>We appreciate your feedback and support as TxtEarn continues to grow.</P>
  </PageShell>
);

export const CookiePolicyPage = () => (
  <PageShell title="Cookie Policy" subtitle="Effective Date: January 1, 2027">
    <P>This Cookie Policy explains how TxtEarn uses cookies and similar technologies when you visit or use our website.</P>

    <SectionTitle>1. What Are Cookies?</SectionTitle>
    <P>Cookies are small text files stored on your device when you visit a website. They help websites remember information, maintain sessions, and provide certain functions.</P>
    <P>Similar technologies may also be used to store or access information on your device.</P>

    <SectionTitle>2. How TxtEarn Uses Cookies</SectionTitle>
    <P>Depending on the features and services enabled on TxtEarn, we may use cookies for the following purposes:</P>
    <P><strong>Essential Cookies</strong></P>
    <P>These cookies help the website function properly, including:</P>
    <Ul>
      <Li>Account authentication and login sessions.</Li>
      <Li>Account security.</Li>
      <Li>Basic website functionality.</Li>
    </Ul>
    <P>These cookies are necessary for certain platform features to work correctly.</P>
    <P><strong>Preference Cookies</strong></P>
    <P>These cookies may remember user settings and preferences to provide a more convenient experience.</P>
    <P><strong>Analytics Cookies</strong></P>
    <P>Where analytics services are enabled, these cookies may help us understand how visitors use TxtEarn, identify performance issues, and improve the website.</P>
    <P><strong>Advertising Cookies</strong></P>
    <P>When Google AdSense or other third-party advertising services are enabled, advertising providers may use cookies, web beacons, IP addresses, or similar technologies to serve, measure, and personalize advertisements according to their policies and applicable consent requirements.</P>
    <P>Third-party advertising providers, including Google, may use cookies to display advertisements based on users' previous visits to TxtEarn or other websites.</P>

    <SectionTitle>3. Third-Party Cookies</SectionTitle>
    <P>Third-party services integrated into TxtEarn may use their own cookies and similar technologies.</P>
    <P>For example, Google advertising services may use cookies to serve, measure, and personalize advertisements.</P>
    <P>You can learn more about how Google uses information from websites and apps that use its services here:</P>
    <P><a href="https://policies.google.com/technologies/partner-sites" className="text-blue-600 underline" target="_blank" rel="noreferrer">https://policies.google.com/technologies/partner-sites</a></P>
    <P>Third-party services operate under their own privacy policies and applicable terms.</P>

    <SectionTitle>4. Managing Cookies and Advertising Preferences</SectionTitle>
    <P>You can manage or disable cookies through your browser settings.</P>
    <P>Please understand that disabling essential cookies may affect login sessions, account authentication, and other website functionality.</P>
    <P>You can also manage Google's personalized advertising settings here:</P>
    <P><a href="https://adssettings.google.com/" className="text-blue-600 underline" target="_blank" rel="noreferrer">https://adssettings.google.com/</a></P>
    <P>Where required by applicable law, TxtEarn will request consent before using non-essential cookies or similar technologies.</P>

    <SectionTitle>5. Changes to This Cookie Policy</SectionTitle>
    <P>We may update this Cookie Policy when our website features, technologies, or advertising services change.</P>
    <P>Updated versions will be published on this page with a revised effective date.</P>
    <P>We encourage users to review this policy periodically.</P>

    <SectionTitle>6. Contact Us</SectionTitle>
    <P>For questions or concerns about cookies and privacy, contact TxtEarn through:</P>
    <P><strong>Website:</strong> <WebsiteLink /></P>
    <P><strong>Contact Email:</strong> <EmailLink /></P>
  </PageShell>
);
