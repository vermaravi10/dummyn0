export type CookiePreferenceKey =
  | "analytics"
  | "advertising"
  | "personalization";

export type PreferenceItem = {
  key: CookiePreferenceKey | "essential";
  title: string;
  description: string;
  required?: boolean;
};

export const COOKIE_COPY = {
  bannerTitle: "Cookies",
  bannerDescription:
    "We use cookies to enhance your development experience and keep your data secure.",
  privacyPolicyLabel: "Privacy Policy.",
  bannerPreferencesIntro:
    "Choose what you want to share. Your choices help us improve the product.",
  managePreferencesLabel: "Manage preferences.",
  closePreferencesAriaLabel: "Close cookie preferences",
  declineLabel: "Decline",
  acceptAllLabel: "Accept",
  storagePreferencesTitle: "Cookies",
  storagePreferencesDescription:
    'We use cookies to enhance your development experience and keep your data secure.',
  cookiePolicyLabel: "Cookie Policy.",
  manageCookiesLabel: "Manage Cookies",
} as const;

export const COOKIE_PREFERENCE_ITEMS: PreferenceItem[] = [
  {
    key: "essential",
    title: "Essential",
    description:
      "Required to enable basic website functionality. You may not disable essential cookies.",
    required: true,
  },
  {
    key: "advertising",
    title: "Targeted advertising",
    description:
      "Used to deliver advertising that is more relevant to you and your interests. May also be used to limit the number of times you see an advertisement and measure the effectiveness of advertising campaigns.",
  },
  {
    key: "personalization",
    title: "Personalization",
    description:
      "Allow the website to remember choices you make and provide enhanced, more personal features.",
  },
  {
    key: "analytics",
    title: "Analytics",
    description:
      "Help the website operator understand how its website performs, how visitors interact with the site, and whether there may be technical issues.",
  },
];

export const COOKIE_MODAL_CLASS_NAMES = {
  contentBase: `
  left-1/2 right-auto top-auto bottom-3 z-[10001] flex !w-[440px] !max-w-[440px]
  max-h-[min(100dvh-24px,760px)] -translate-x-1/2 translate-y-0 flex-col items-end
  justify-center gap-5 overflow-hidden rounded-[24px] border border-[#E8E9EA]
  bg-white p-6 shadow-[0_10px_18px_-2px_rgba(16,25,40,0.07)]
  data-[state=closed]:slide-out-to-bottom-4 data-[state=open]:slide-in-from-bottom-4
  dark:border-[#2A2A2A] dark:bg-[#171717]
  dark:shadow-[0_18px_40px_rgba(0,0,0,0.38)]

  max-[520px]:!w-[284px] max-[520px]:!max-w-[284px]

  md:!w-[380px] md:!max-w-[380px]

  lg:!w-[440px] lg:!max-w-[440px]
  lg:left-auto lg:right-6 lg:translate-x-0
  lg:data-[state=closed]:slide-out-to-right-6
  lg:data-[state=open]:slide-in-from-right-6
`,
  contentSummary: "",
  contentPreferences: "",
  overlay: "z-[10000] bg-black/22",
  header: "w-full shrink-0 pb-4 text-left",
  headerWithBorder: "border-b border-[#E8EDF4] dark:border-[#343434]",
  title:
    "text-[15px] font-semibold tracking-[-0.02em] text-[#18202A] dark:text-[#F4F4F4]",
  description:
    "max-w-[332px] text-[12px] leading-[1.75] text-[#5B6574] dark:text-[#B7BDC7]",
  managePreferencesLink:
    "text-left text-[13px] font-medium text-[#5B7FFF] underline underline-offset-2 transition-colors hover:text-[#355BEF] dark:text-[#78A2FF] dark:hover:text-[#ABC2FF]",
  closeButton:
    "mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[#6B7280] transition-colors hover:bg-[#F3F6FA] hover:text-[#192028] dark:text-[#B6BBC6] dark:hover:bg-[#232323] dark:hover:text-white",
  body: "w-full min-h-0 flex-1 overflow-y-auto",
  preferenceSurface:
    "max-h-[280px] overflow-y-auto rounded-[16px] bg-[#F7F9FF] px-4 py-4 sm:px-5 sm:py-5 dark:bg-[#202734] [scrollbar-width:thin] [scrollbar-color:#D5DCE7_transparent] dark:[scrollbar-color:#4A5360_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#D5DCE7] [&::-webkit-scrollbar-thumb]:hover:bg-[#C5CEDC] dark:[&::-webkit-scrollbar-thumb]:bg-[#4A5360] dark:[&::-webkit-scrollbar-thumb]:hover:bg-[#5A6472]",
  preferenceIntro:
    "text-[13px] leading-[1.7] text-[#5B6574] dark:text-[#BFC7D4]",
  preferenceList: "mt-4 space-y-4 sm:mt-5 sm:space-y-5",
  section:
    "space-y-3 border-b border-[#EEF2F7] pb-4 last:border-b-0 last:pb-0 dark:border-[#3A3A3A]",
  sectionContent: "space-y-2 pr-2",
  sectionTitle:
    "text-[14px] font-semibold leading-5 text-[#192028] dark:text-[#F4F4F4]",
  sectionDescription:
    "max-w-[286px] text-[12px] leading-[1.8] text-[#687283] dark:text-[#C0C5CE]",
  footer: "w-full shrink-0 pt-4",
  footerWithBorder: "border-t border-[#E8EDF4] dark:border-[#343434]",
  footerActions: "grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3",
  footerDeclineButton:
    "h-10 rounded-full border border-[#E1E6EF] bg-white text-[13px] font-medium text-[#18202A] transition-colors hover:bg-[#F5F8FC] dark:border-[#414141] dark:bg-transparent dark:text-[#F4F6F8] dark:hover:bg-[#222222]",
  footerAcceptButton:
    "h-10 rounded-full bg-[linear-gradient(180deg,#253240_0%,#0F1722_100%)] text-[13px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_20px_rgba(15,23,34,0.28)] transition-transform hover:scale-[1.01] dark:bg-[linear-gradient(180deg,#2A3B4F_0%,#162230_100%)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_28px_rgba(8,20,38,0.48)]",
} as const;

export const COOKIE_TOGGLE_CLASS_NAMES = {
  base: "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all duration-200",
  checked:
    "border-[#477EFF] bg-[#477EFF] shadow-[0_6px_18px_rgba(71,126,255,0.28)] dark:border-[#3D7BFF] dark:bg-[#3D7BFF] dark:shadow-[0_0_20px_rgba(61,123,255,0.42)]",
  unchecked:
    "border-[#D7DFEA] bg-[#EEF2F7] dark:border-[#3D434D] dark:bg-[#262A31]",
  disabled: "cursor-not-allowed opacity-100",
  readOnly: "pointer-events-none",
  enabled:
    "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#477EFF]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#181818]",
  thumb:
    "absolute left-[2px] top-[2px] h-5 w-5 rounded-full bg-white shadow-[0_2px_8px_rgba(15,23,42,0.18)] transition-transform duration-200 dark:bg-[#111111] dark:shadow-none",
  thumbChecked: "translate-x-5",
  thumbUnchecked: "translate-x-0",
} as const;

