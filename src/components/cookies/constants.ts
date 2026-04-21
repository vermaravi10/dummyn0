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
  z-[10001] flex
  !w-[calc(100vw-40px)] !max-w-[440px]
  max-h-[min(100dvh-40px,760px)]

  flex-col items-stretch justify-start
  gap-6 overflow-hidden

  !rounded-[24px]
  border-none
  bg-[#FDFDFE] p-6
  shadow-[0_18px_44px_rgba(15,23,42,0.14)]
  left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
  sm:left-auto sm:right-6 sm:top-auto sm:bottom-6
  sm:translate-x-0 sm:translate-y-0
  !outline-none !ring-0 focus:!outline-none focus:!ring-0 focus-visible:!outline-none focus-visible:!ring-0
`,
  overlay: "z-[10000] bg-[#8E9299]/68",
  header: "w-full shrink-0 pb-0 text-left",
  headerWithBorder: "",
  title:
    "text-[16px] font-semibold tracking-[-0.02em] text-[#1C2430] leading-[1.25]",
  description: "text-[13px] leading-[1.8] text-[#646D7B]",
  managePreferencesLink:
  "text-left text-[13px] font-medium text-[#3F69C8] underline underline-offset-2 transition-colors hover:text-[#2F56B2] outline-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 active:outline-none",
  closeButton:
    "mt-0 inline-flex h-8 w-8 items-center justify-center rounded-full text-[#1E2530] transition-colors hover:bg-[#EEF2F8] hover:text-[#1E2530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8C3D6]/70",
  body: "w-full min-h-0 flex-1 overflow-y-auto",
  preferenceSurface:
    "max-h-[280px] overflow-y-auto rounded-[16px] bg-[#F7F9FF] px-4 py-4 sm:px-5 sm:py-5 dark:bg-[#202734] [scrollbar-width:thin] [scrollbar-color:#D5DCE7_transparent] dark:[scrollbar-color:#4A5360_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#D5DCE7] [&::-webkit-scrollbar-thumb]:hover:bg-[#C5CEDC] dark:[&::-webkit-scrollbar-thumb]:bg-[#4A5360] dark:[&::-webkit-scrollbar-thumb]:hover:bg-[#5A6472]",
  preferenceIntro:
    "text-[14px] leading-[1.7] text-[#5B6574] dark:text-[#BFC7D4]",
  preferenceList: "mt-4 space-y-4 sm:mt-5 sm:space-y-5",
  section:
    "space-y-3 pb-4",
  sectionContent: "space-y-2 pr-2",
  sectionTitle:
    "text-[12px] font-medium leading-4 text-[#192028]",
  sectionDescription:
    "max-w-[286px] text-[12px] leading-[1.8] text-[#687283] dark:text-[#C0C5CE]",
  footer: "w-full shrink-0 pt-0",
  footerWithBorder: "",
  footerActions: "grid w-full grid-cols-1 gap-3 sm:grid-cols-2",
  footerDeclineButton:
    "h-8 w-full rounded-full border border-[#D5DAE2] bg-[#FBFBFC] text-[13px] font-medium text-[#1C2430] transition-colors hover:bg-[#F2F5F9]",
  footerAcceptButton:
  "h-8 w-full rounded-full bg-[linear-gradient(180deg,#2A384A_0%,#101E2E_100%)] text-[13px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_9px_20px_rgba(15,29,44,0.34)]"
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

