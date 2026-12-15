export interface TranslationDictionary {
  appName: string;
  tagline: string;
  themeLight: string;
  themeDark: string;
  loading: string;
  offlineBanner: string;
  retry: string;
  save: string;
  saving: string;
  saved: string;
  cancel: string;
  close: string;
  backHome: string;
  backButton: string;
  nextButton: string;

  // Editorial Landing (/)
  heroGreeting: string;
  heroTitle: string;
  heroSubtitle: string;
  ownerLoginButton: string;
  ownerLoggedInCta: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;

  // Customer Registration (/s/[slug])
  joinLoyaltyTitle: string;
  rewardVisualLine: string;
  selfRegistrationClosed: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  phoneLabel: string;
  phonePlaceholder: string;
  phoneHint: string;
  emailLabel: string;
  emailPlaceholder: string;
  consentLabel: string;
  registerButton: string;
  registering: string;
  duplicateEmailMessage: string;
  sendMagicLinkBtn: string;
  magicLinkSent: string;

  welcomeBackBanner: string;
  openSavedCard: string;

  // Customer Loyalty Card (/c/[token])
  loyaltyCardLabel: string;
  cardHeadlineRule: string;
  stampsProgressLabel: string;
  purchasesLeftSingular: string;
  purchasesLeftPlural: string;
  rewardUnlockedTitle: string;
  rewardUnlockedSubtitle: string;
  totalRewardsEarned: string;
  showQrInstruction: string;
  qrTokenLabel: string;
  refreshCard: string;
  cardUpdatedOfflineNotice: string;
  tabCard: string;
  tabOffers: string;
  tabSettings: string;
  noCustomerOffersTitle: string;
  noCustomerOffersDesc: string;

  // Install & Notifications Prompt
  installAppTitle: string;
  installAppAndroidDesc: string;
  installAppIosTitle: string;
  installAppIosDesc: string;
  installAppButton: string;
  pushPromptTitle: string;
  pushPromptDesc: string;
  enablePushButton: string;
  enablingPush: string;
  pushEnabledBadge: string;
  pushBlockedHelp: string;
  pushUnsupportedNote: string;

  // Card Settings & Unsubscribe
  cardSettingsTitle: string;
  pushNotificationsToggle: string;
  emailNotificationsToggle: string;
  appearanceLabel: string;
  unsubscribeAllButton: string;
  unsubscribedTitle: string;
  unsubscribedDesc: string;
  resubscribeButton: string;
  resubscribedMessage: string;

  // Recover Card
  recoverTitle: string;
  recoverSubtitle: string;
  recoverSubmit: string;
  recoverSuccess: string;

  // Owner Login & Account
  ownerLoginTitle: string;
  ownerLoginSubtitle: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  signInButton: string;
  signingIn: string;
  forgotPasswordLink: string;
  forgotPasswordTitle: string;
  forgotPasswordSubtitle: string;
  sendResetLinkButton: string;
  resetLinkSent: string;
  backToLogin: string;
  changePasswordTitle: string;
  newPasswordLabel: string;
  confirmPasswordLabel: string;
  updatePasswordButton: string;
  passwordUpdated: string;
  signOut: string;

  // Owner Shop Setup
  shopSetupTitle: string;
  shopSetupSubtitle: string;
  shopNameLabel: string;
  shopSlugLabel: string;
  shopSlugHint: string;
  rewardTextLabel: string;
  rewardTextPlaceholder: string;
  stampsRequiredLabel: string;
  logoUploadLabel: string;
  logoUrlPlaceholder: string;
  whatsappLinkLabel: string;
  whatsappLinkPlaceholder: string;
  allowSelfRegistrationLabel: string;
  allowSelfRegistrationHint: string;
  reminderFrequencyLabel: string;
  frequencyWeekly: string;
  frequencyDaily: string;
  dailyEmailCapLabel: string;
  saveShopSettings: string;
  shareShopTitle: string;
  copyLink: string;
  copied: string;
  viewPoster: string;
  openRegistrationPage: string;

  // Owner Dashboard Tabs & Stats
  dashboardTitle: string;
  tabHome: string;
  tabScan: string;
  tabCustomers: string;
  tabOwnerSettings: string;
  statTotalCustomers: string;
  statStampsToday: string;
  statRewardsRedeemed: string;
  scanCustomerCta: string;

  // Scanner
  scannerTitle: string;
  scannerInstructions: string;
  manualCodeLabel: string;
  manualCodePlaceholder: string;
  lookupCodeButton: string;
  confirmAddStamp: string;
  addingStamp: string;
  stampAddedSuccess: string;
  cooldownWarning: string;
  cardAlreadyFullNote: string;
  confirmResetReward: string;
  resetSuccess: string;

  // Customer List & Owner Create/Edit/Delete (Step-by-step wizard)
  newCustomerCardButton: string;
  newCustomerModalTitle: string;
  stepProgressLabel: string;
  stepNameHeading: string;
  stepPhoneHeading: string;
  stepEmailHeading: string;
  createCustomerCardSubmit: string;
  creatingCustomerCard: string;
  cardCreatedSuccessTitle: string;
  sendCardByEmailButton: string;
  sendingCardEmail: string;
  cardEmailSent: string;
  copyCardLinkButton: string;
  editCustomerButton: string;
  deleteCustomerButton: string;
  confirmDeleteCustomerTitle: string;
  confirmDeleteCustomerDesc: string;
  searchCustomersPlaceholder: string;
  sortByLabel: string;
  sortLastVisit: string;
  sortMostStamps: string;
  sortMostRewards: string;
  sortNameAsc: string;
  exportCsvButton: string;
  noCustomersTitle: string;
  noCustomersDesc: string;
  neverVisited: string;
  readyToRedeem: string;
  resetButton: string;
  customerDetailsTitle: string;
  lastVisitLabel: string;
  freeGiftsLabel: string;

  // Offers & Announcements
  announcementsTitle: string;
  announcementsSubtitle: string;
  templatesLabel: string;
  templateNewArrivals: string;
  templateDasara: string;
  templateDiwali: string;
  templateDeepavali: string;
  templateSankranti: string;
  templateCustom: string;
  announcementTitleLabel: string;
  announcementMessageLabel: string;
  sendAnnouncementButton: string;
  sendingAnnouncement: string;
  capWarningBanner: string;
  recentAnnouncementsTitle: string;
  noAnnouncementsYet: string;

  // WhatsApp
  whatsappTitle: string;
  whatsappSubtitle: string;
  whatsappManualNote: string;
  whatsappMessageLabel: string;
  whatsappMessagePlaceholder: string;
  sendToWhatsappBtn: string;
  shareViaWhatsappBtn: string;
  whatsappCopiedToast: string;
  whatsappNoLinkWarning: string;

  // Cinematic 3D UI & Light/Lite Controls
  liteModeLabel: string;
  motionOnLabel: string;
  sunlightModeButton: string;
  darkCinemaButton: string;
  cardCompleteHeadline: string;
  scrollToExplore: string;
  enableTiltButton: string;
  dragToTiltHint: string;
  scene1Eyebrow: string;
  scene1TitleStart: string;
  scene1TitleAccent: string;
  scene2Eyebrow: string;
  scene2TitleStart: string;
  scene2TitleAccent: string;
  scene2Desc: string;
  scene3Eyebrow: string;
  scene3TitleStart: string;
  scene3TitleAccent: string;
  scene3Desc: string;
  scene4Eyebrow: string;
  scene4TitleStart: string;
  scene4TitleAccent: string;
  scene4Desc: string;
  scene5Eyebrow: string;
  scene5TitleStart: string;
  scene5TitleAccent: string;
  scene5Desc: string;
}
