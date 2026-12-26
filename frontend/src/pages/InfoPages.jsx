import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "../services/api";

const DEFAULT_SITE = { siteWebsite: "https://txtearn.com", siteContactEmail: "textearn@gmail.com" };
let siteCache = null;

const readSiteCache = () => {
  try {
    const raw = localStorage.getItem("siteSettings");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed) return null;
    return {
      siteWebsite: parsed.siteWebsite || DEFAULT_SITE.siteWebsite,
      siteContactEmail: parsed.siteContactEmail || DEFAULT_SITE.siteContactEmail,
    };
  } catch { return null; }
};

const useSiteSettings = () => {
  const [site, setSite] = useState(siteCache || readSiteCache() || DEFAULT_SITE);
  useEffect(() => {
    let mounted = true;
    const apply = (next) => {
      siteCache = next;
      if (mounted) setSite(next);
    };
    const fetchSite = () => {
      api.get("/ads/config")
        .then((res) => {
          const cfg = res.data?.config || {};
          const next = {
            siteWebsite: cfg.siteWebsite || DEFAULT_SITE.siteWebsite,
            siteContactEmail: cfg.siteContactEmail || DEFAULT_SITE.siteContactEmail,
          };
          localStorage.setItem("siteSettings", JSON.stringify(next));
          apply(next);
        })
        .catch(() => {});
    };
    fetchSite();
    const onUpdate = () => {
      const cached = readSiteCache();
      if (cached) apply(cached);
      else fetchSite();
    };
    window.addEventListener("site-settings-updated", onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      mounted = false;
      window.removeEventListener("site-settings-updated", onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, []);
  return site;
};

const SiteContact = () => {
  const { siteWebsite, siteContactEmail } = useSiteSettings();
  return (
    <>
      <P>Website: <a className="text-brand-accent hover:underline" href={siteWebsite} target="_blank" rel="noreferrer">{siteWebsite}</a></P>
      <P>Contact: <a className="text-brand-accent hover:underline" href={`mailto:${siteContactEmail}`}>{siteContactEmail}</a></P>
    </>
  );
};

const ContactEmailLink = () => {
  const { siteContactEmail } = useSiteSettings();
  return <a className="text-brand-accent hover:underline" href={`mailto:${siteContactEmail}`}>{siteContactEmail}</a>;
};

const PageShell = ({ title, subtitle, children }) => {
  const navigate = useNavigate();
  const handleClose = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="card p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider uppercase text-txt-gray mb-2">TxtEarn</p>
            <h1 className="text-3xl font-bold text-txt-black mb-2">{title}</h1>
            {subtitle && <p className="text-sm text-txt-gray mb-6">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-full border border-txt-light text-txt-gray hover:bg-txt-light hover:text-txt-black transition"
            aria-label="Close page"
            title="Close"
          >
            ×
          </button>
        </div>
        <div className={`space-y-5 text-sm text-txt-dark leading-relaxed ${subtitle ? "" : "mt-4"}`}>{children}</div>
      </div>
    </div>
  );
};

const H2 = ({ children }) => <h2 className="text-lg font-semibold text-txt-black mt-2">{children}</h2>;
const P = ({ children }) => <p>{children}</p>;
const Ul = ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>;
const Li = ({ children }) => <li>{children}</li>;

export const AboutPage = () => (
  <PageShell title="About Us" subtitle="TxtEarn – Share. Connect. Earn.">
    <P>Welcome to TxtEarn, a social platform built to give everyone an opportunity to express themselves, connect with others, and participate in a community where content creators and everyday users can grow together.</P>
    <P>We believe that sharing ideas should be simple and accessible. You don't need to be a celebrity, influencer, or well-known personality to have a voice online.</P>
    <H2>What you can do on TxtEarn</H2>
    <Ul>
      <Li>Share short text posts and ideas.</Li>
      <Li>Discover and interact with content from other users.</Li>
      <Li>Connect with a growing online community.</Li>
      <Li>Participate in eligible content monetization opportunities, subject to platform rules and availability.</Li>
    </Ul>
    <H2>Our Mission</H2>
    <P>Our mission is to create an accessible social platform where ordinary people and small creators have an opportunity to share their voices and potentially earn through eligible content monetization.</P>
    <H2>Our Vision</H2>
    <P>We aim to build a fair, engaging, and sustainable online community where people can share, connect, and grow together.</P>
    <H2>Our Commitment</H2>
    <P>We are committed to improving the platform, maintaining a respectful community, protecting user information, and providing transparent information about our features and monetization opportunities.</P>
    <P>TxtEarn is continuously evolving. Features, services, and monetization programs may change as the platform grows.</P>
    <SiteContact />
  </PageShell>
);

export const PrivacyPolicyPage = () => (
  <PageShell title="Privacy Policy" subtitle="Effective Date: Jan 01, 2027">
    <P>TxtEarn ("we," "our," or "us") respects your privacy. This Privacy Policy explains how we collect, use, store, and protect information when you access or use our website and services.</P>
    <P>By using TxtEarn, you acknowledge that you have read this Privacy Policy.</P>

    <H2>1. Information We Collect</H2>
    <P>We may collect the following information:</P>
    <P><strong>Account Information</strong></P>
    <Ul>
      <Li>Username</Li>
      <Li>Email address</Li>
      <Li>Password (stored securely using appropriate password-protection methods)</Li>
      <Li>Profile information you choose to provide</Li>
    </Ul>
    <P><strong>User-Generated Content</strong></P>
    <Ul>
      <Li>Text posts</Li>
      <Li>Comments and replies</Li>
      <Li>Likes and other interactions</Li>
      <Li>Profile details and uploaded content, if supported</Li>
    </Ul>
    <P><strong>Usage Information</strong></P>
    <Ul>
      <Li>IP address</Li>
      <Li>Browser and device information</Li>
      <Li>Pages visited</Li>
      <Li>Login activity</Li>
      <Li>Interaction and usage records</Li>
    </Ul>
    <P><strong>Monetization and Payment Information</strong></P>
    <P>If monetization and withdrawal features are available, we may collect information necessary to manage eligible earnings and payout requests, such as:</P>
    <Ul>
      <Li>Earnings and transaction records</Li>
      <Li>Withdrawal request details</Li>
      <Li>Payment account name and payment information submitted by the user</Li>
    </Ul>
    <P>Please do not submit passwords, OTPs, or other confidential banking credentials.</P>

    <H2>2. How We Use Your Information</H2>
    <P>We use collected information to:</P>
    <Ul>
      <Li>Create and manage user accounts.</Li>
      <Li>Operate and maintain TxtEarn.</Li>
      <Li>Display posts and social interactions.</Li>
      <Li>Prevent spam, fraud, and abusive activities.</Li>
      <Li>Calculate and manage eligible monetization earnings.</Li>
      <Li>Process and record payout requests when available.</Li>
      <Li>Respond to support requests.</Li>
      <Li>Improve website performance and user experience.</Li>
      <Li>Comply with applicable legal requirements.</Li>
    </Ul>

    <H2>3. Advertising and Cookies</H2>
    <P>TxtEarn may use cookies and similar technologies to:</P>
    <Ul>
      <Li>Maintain login sessions.</Li>
      <Li>Remember user preferences.</Li>
      <Li>Improve website functionality.</Li>
      <Li>Understand website traffic and usage.</Li>
      <Li>Support advertising services.</Li>
    </Ul>
    <P>Third-party advertising providers, including Google where applicable, may use cookies or similar technologies to serve or measure advertisements.</P>
    <P>Third-party providers may collect information according to their own privacy policies and settings.</P>
    <P>Users can manage cookies through their browser settings. Disabling certain cookies may affect some website features.</P>

    <H2>4. Third-Party Services</H2>
    <P>TxtEarn may use third-party services for hosting, analytics, security, advertising, and payment processing.</P>
    <P>These providers may process information as necessary to provide their services and under their applicable privacy policies and agreements.</P>
    <P>We do not control the privacy practices of independent third-party websites or services.</P>

    <H2>5. Data Protection</H2>
    <P>We implement reasonable technical and organizational measures to protect user information against unauthorized access, loss, misuse, or disclosure.</P>
    <P>However, no online service can guarantee absolute security.</P>

    <H2>6. Data Retention</H2>
    <P>We retain personal information for as long as reasonably necessary to provide our services, maintain account records, resolve disputes, prevent fraud, and comply with applicable legal obligations.</P>
    <P>Some transaction and security records may need to be retained even after an account is closed.</P>

    <H2>7. Your Privacy Rights</H2>
    <P>Depending on applicable laws, you may have the right to:</P>
    <Ul>
      <Li>Request access to your personal information.</Li>
      <Li>Request correction of inaccurate information.</Li>
      <Li>Request deletion of eligible personal information.</Li>
      <Li>Ask questions about how your information is processed.</Li>
      <Li>Withdraw consent where processing is based on consent.</Li>
    </Ul>
    <P>To make a privacy-related request, contact us at <ContactEmailLink />.</P>

    <H2>8. Children's Privacy</H2>
    <P>TxtEarn is not intended for children under the age of 13. Users must meet the minimum age requirements applicable in their location.</P>
    <P>If we discover that we have collected personal information from a child in violation of applicable requirements, we will take appropriate steps.</P>

    <H2>9. Changes to This Policy</H2>
    <P>We may update this Privacy Policy from time to time. Updated versions will be published on this page with a revised effective date.</P>

    <H2>10. Contact Us</H2>
    <P>For questions or concerns about this Privacy Policy:</P>
    <SiteContact />
  </PageShell>
);

export const TermsPage = () => (
  <PageShell title="Terms and Conditions" subtitle="Effective Date: Jan 01, 2027">
    <P>Welcome to TxtEarn. These Terms and Conditions govern your access to and use of the TxtEarn website and services.</P>
    <P>By creating an account or using TxtEarn, you agree to follow these Terms.</P>

    <H2>1. Eligibility</H2>
    <P>You must meet the minimum age requirements applicable in your location to use TxtEarn.</P>
    <P>You agree to provide accurate information when creating an account and to keep your account information updated.</P>

    <H2>2. User Accounts</H2>
    <P>You are responsible for:</P>
    <Ul>
      <Li>Maintaining the security of your account.</Li>
      <Li>Keeping your login credentials confidential.</Li>
      <Li>All activities performed through your account.</Li>
      <Li>Providing accurate registration information.</Li>
    </Ul>
    <P>You must not impersonate another person or create accounts for fraudulent purposes.</P>

    <H2>3. Posting and Content</H2>
    <P>TxtEarn allows users to publish short text-based posts and interact with other users.</P>
    <P>Users are responsible for the content they publish.</P>
    <P>You agree not to post content that:</P>
    <Ul>
      <Li>Violates applicable laws.</Li>
      <Li>Promotes violence or illegal activities.</Li>
      <Li>Contains harassment, threats, or targeted abuse.</Li>
      <Li>Infringes intellectual property rights.</Li>
      <Li>Contains scams, spam, or deceptive promotions.</Li>
      <Li>Contains malicious links or harmful material.</Li>
      <Li>Violates the Community Guidelines.</Li>
    </Ul>
    <P>TxtEarn may remove content or restrict accounts that violate these Terms.</P>

    <H2>4. Monetization and Creator Earnings</H2>
    <P>TxtEarn may provide eligible users with opportunities to earn through content monetization programs.</P>
    <P>Important conditions:</P>
    <Ul>
      <Li>Monetization is not guaranteed for every user or every post.</Li>
      <Li>Earnings depend on eligible advertising activity, applicable provider rules, and finalized revenue.</Li>
      <Li>Post views alone do not guarantee earnings.</Li>
      <Li>Invalid, fraudulent, or artificially generated traffic may be excluded.</Li>
      <Li>Users must comply with applicable advertising policies and monetization requirements.</Li>
    </Ul>
    <P>Where an approved monetization program allows revenue sharing, the intended creator revenue share may be 60% of eligible revenue attributed to qualifying content, while TxtEarn may retain 40%.</P>
    <P>This arrangement is subject to applicable advertising-provider approval, agreements, and program rules. It will not apply automatically where a third-party provider does not authorize such distribution.</P>
    <P>Advertising revenue from other platform placements may be treated separately and may belong to TxtEarn.</P>

    <H2>5. Withdrawals and Payments</H2>
    <P>If withdrawal services are available, eligible users may submit withdrawal requests through the platform.</P>
    <P>All withdrawals are subject to:</P>
    <Ul>
      <Li>Minimum withdrawal requirements displayed by TxtEarn.</Li>
      <Li>Account and identity verification where required.</Li>
      <Li>Available and finalized funds.</Li>
      <Li>Fraud and transaction checks.</Li>
      <Li>Applicable payment-provider requirements.</Li>
    </Ul>
    <P>A withdrawal request does not mean payment is automatically approved.</P>
    <P>Payout schedules may depend on the receipt and finalization of advertising revenue and the availability of funds.</P>
    <P>TxtEarn may delay, reject, or investigate suspicious or invalid earnings and transactions.</P>
    <P>Users are responsible for ensuring that their submitted payment information is accurate.</P>

    <H2>6. Advertising</H2>
    <P>TxtEarn may display advertisements through third-party advertising providers.</P>
    <P>Users must not:</P>
    <Ul>
      <Li>Click their own advertisements to generate earnings.</Li>
      <Li>Ask others to click advertisements.</Li>
      <Li>Use bots or automated traffic.</Li>
      <Li>Participate in artificial impression or click schemes.</Li>
      <Li>Manipulate advertising systems.</Li>
    </Ul>
    <P>Violations may result in withheld earnings, account restrictions, or termination.</P>

    <H2>7. Prohibited Activities</H2>
    <P>You may not:</P>
    <Ul>
      <Li>Attempt to hack or disrupt TxtEarn.</Li>
      <Li>Use automated systems to manipulate engagement or earnings.</Li>
      <Li>Exploit platform bugs for financial gain.</Li>
      <Li>Access another user's account without permission.</Li>
      <Li>Distribute malicious software.</Li>
      <Li>Engage in fraudulent or deceptive activity.</Li>
    </Ul>

    <H2>8. Account Suspension and Termination</H2>
    <P>TxtEarn may suspend, restrict, or terminate accounts that violate these Terms or threaten the safety, integrity, or operation of the platform.</P>
    <P>Where appropriate, we may investigate suspicious activity before making a decision regarding related earnings.</P>

    <H2>9. Intellectual Property</H2>
    <P>Users retain ownership of content they create, subject to rights they grant to TxtEarn to operate the service.</P>
    <P>By posting content, you grant TxtEarn a non-exclusive, worldwide license to host, store, display, reproduce, and distribute that content as necessary to operate, maintain, and promote the platform.</P>
    <P>You must have the rights necessary to publish the content you submit.</P>

    <H2>10. Service Availability</H2>
    <P>TxtEarn may modify, suspend, or discontinue features or services when necessary for maintenance, security, legal compliance, or business reasons.</P>
    <P>We do not guarantee uninterrupted availability.</P>

    <H2>11. Limitation of Liability</H2>
    <P>To the extent permitted by applicable law, TxtEarn is not responsible for indirect or consequential losses arising from the use or inability to use the platform.</P>
    <P>Nothing in these Terms excludes liability that cannot legally be excluded.</P>

    <H2>12. Changes to These Terms</H2>
    <P>We may revise these Terms as TxtEarn evolves. Updated Terms will be published on this page.</P>
    <P>Continued use of the platform after updates take effect constitutes acceptance where permitted by applicable law.</P>

    <H2>13. Contact Information</H2>
    <P>For questions about these Terms:</P>
    <SiteContact />
  </PageShell>
);

export const CommunityGuidelinesPage = () => (
  <PageShell title="Community Guidelines" subtitle="Effective Date: Jan 01, 2027">
    <P>TxtEarn aims to provide a safe, respectful, and welcoming environment for everyone.</P>
    <P>Every user plays an important role in maintaining a healthy community.</P>

    <H2>1. Be Respectful</H2>
    <P>Treat other users with respect.</P>
    <P>Disagreements are allowed, but harassment, threats, bullying, and personal attacks are not.</P>

    <H2>2. Share Original and Meaningful Content</H2>
    <P>We encourage users to share:</P>
    <Ul>
      <Li>Personal thoughts and experiences.</Li>
      <Li>Useful information.</Li>
      <Li>Questions and discussions.</Li>
      <Li>Creative ideas.</Li>
      <Li>Positive and constructive content.</Li>
    </Ul>
    <P>Do not copy or distribute content without the necessary rights or permission.</P>

    <H2>3. No Spam or Manipulation</H2>
    <P>Do not:</P>
    <Ul>
      <Li>Publish repetitive spam.</Li>
      <Li>Use fake accounts to manipulate engagement.</Li>
      <Li>Buy or sell fake interactions.</Li>
      <Li>Use bots to generate views, likes, or comments.</Li>
      <Li>Manipulate monetization or advertising activity.</Li>
    </Ul>

    <H2>4. No Fraud or Scams</H2>
    <P>Do not use TxtEarn to deceive users, request money through fraudulent schemes, or promote misleading financial opportunities.</P>

    <H2>5. No Harmful or Illegal Content</H2>
    <P>Content involving illegal activities, threats, exploitation, or other prohibited material may be removed.</P>

    <H2>6. Respect Privacy</H2>
    <P>Do not publish another person's private information without authorization.</P>
    <P>This includes private contact details, account credentials, and confidential personal information.</P>

    <H2>7. Advertising Integrity</H2>
    <P>Never encourage users to click advertisements or generate artificial ad impressions.</P>
    <P>All advertising activity must comply with the applicable advertising provider's policies.</P>

    <H2>8. Reporting Violations</H2>
    <P>If you encounter content or behavior that violates these guidelines, report it using the available reporting feature or contact <ContactEmailLink />.</P>

    <H2>9. Enforcement</H2>
    <P>Depending on the severity and frequency of violations, TxtEarn may:</P>
    <Ul>
      <Li>Remove content.</Li>
      <Li>Issue warnings.</Li>
      <Li>Restrict certain account features.</Li>
      <Li>Suspend accounts.</Li>
      <Li>Permanently terminate accounts.</Li>
      <Li>Withhold or investigate earnings associated with fraudulent activity, subject to applicable law and program rules.</Li>
    </Ul>

    <H2>10. Our Goal</H2>
    <P>We want TxtEarn to be a place where everyone has the opportunity to share, connect, and grow.</P>
    <P>Let's build a community that values respect, honesty, creativity, and fairness.</P>
  </PageShell>
);

export const ContactPage = () => (
  <PageShell title="Contact Us" subtitle="We'd Love to Hear From You!">
    <P>Have questions, suggestions, or concerns about TxtEarn?</P>
    <P>Our support team is here to help.</P>
    <P>You can contact us regarding:</P>

    <H2>Account Support</H2>
    <Ul>
      <Li>Registration and login problems.</Li>
      <Li>Account access issues.</Li>
      <Li>Profile and account settings.</Li>
    </Ul>

    <H2>Content and Community</H2>
    <Ul>
      <Li>Reporting inappropriate content.</Li>
      <Li>Reporting spam or abusive behavior.</Li>
      <Li>Community guideline concerns.</Li>
    </Ul>

    <H2>Earnings and Withdrawals</H2>
    <Ul>
      <Li>Monetization questions.</Li>
      <Li>Earnings records.</Li>
      <Li>Withdrawal requests and payment concerns.</Li>
    </Ul>

    <H2>Technical Support</H2>
    <Ul>
      <Li>Website errors.</Li>
      <Li>Bugs and unexpected behavior.</Li>
      <Li>Feature suggestions.</Li>
    </Ul>

    <H2>General Inquiries</H2>
    <Ul>
      <Li>Partnerships.</Li>
      <Li>Collaborations.</Li>
      <Li>Business inquiries.</Li>
    </Ul>

    <H2>Contact Information</H2>
    <SiteContact />
    <P>Support Hours: 24/7</P>
    <P>We appreciate your feedback and support as TxtEarn continues to grow.</P>
  </PageShell>
);

export const CookiePolicyPage = () => (
  <PageShell title="Cookie Policy" subtitle="Effective Date: Jan 01, 2027">
    <P>This Cookie Policy explains how TxtEarn uses cookies and similar technologies when you visit our website.</P>

    <H2>1. What Are Cookies?</H2>
    <P>Cookies are small text files stored on your device when you visit a website. They help websites remember information and provide certain functions.</P>

    <H2>2. How TxtEarn Uses Cookies</H2>
    <P>We may use cookies for the following purposes:</P>
    <P><strong>Essential Cookies</strong></P>
    <P>These cookies help the website function properly, including account authentication, login sessions, and security.</P>
    <P><strong>Preference Cookies</strong></P>
    <P>These cookies may remember user settings and preferences.</P>
    <P><strong>Analytics Cookies</strong></P>
    <P>These cookies may help us understand how visitors use TxtEarn so we can improve the website.</P>
    <P><strong>Advertising Cookies</strong></P>
    <P>If third-party advertising services are enabled, advertising providers may use cookies or similar technologies to deliver, measure, and personalize advertisements according to their policies and applicable consent requirements.</P>

    <H2>3. Third-Party Cookies</H2>
    <P>Third-party services integrated into TxtEarn may use their own cookies.</P>
    <P>For example, Google advertising services may use cookies to serve or measure advertisements.</P>
    <P>Please review the privacy and cookie policies of the relevant third-party providers for more information.</P>

    <H2>4. Managing Cookies</H2>
    <P>You can manage or disable cookies through your browser settings.</P>
    <P>Please understand that disabling essential cookies may affect login sessions and other website functionality.</P>
    <P>Where required by law, TxtEarn will request consent before using non-essential cookies.</P>

    <H2>5. Changes to This Policy</H2>
    <P>We may update this Cookie Policy when our website features or advertising services change.</P>
    <P>Any updates will be published on this page.</P>

    <H2>6. Contact Us</H2>
    <P>For questions about cookies and privacy:</P>
    <SiteContact />
  </PageShell>
);
