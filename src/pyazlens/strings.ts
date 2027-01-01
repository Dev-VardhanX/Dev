export type LangCode = 'en' | 'hi';

export interface PyazUiStrings {
  navHome: string;
  navHistory: string;
  navScan: string;
  navInsights: string;
  navSettings: string;
  chooseLanguage: string;
  selectLanguageSubtitle: string;
  defaultLanguageSub: string;
  hindiLanguageSub: string;
  continueBtn: string;
  enterDetailsTitle: string;
  enterDetailsSub: string;
  fullNameLabel: string;
  phoneLabel: string;
  locationLabel: string;
  optionalTag: string;
  sendOtpBtn: string;
  continueAnonymousBtn: string;
  enterOtpTitle: string;
  enterOtpSub: string;
  verifyOtpBtn: string;
  resendOtpBtn: string;
  helloGreeting: string;
  inspectOnionTitle: string;
  inspectInstantSub: string;
  inspectOnionSub: string;
  scanBtn: string;
  uploadBtn: string;
  coinBeforeScanHeader: string;
  coinRequiredTitle: string;
  coinRequiredDesc: string;
  viewInspectionGuideBtn: string;
  recentInspections: string;
  seeAll: string;
  noInspectionsYet: string;
  noInspectionsSub: string;
  onionsDetected: string;
  positionOnions: string;
  keepInsideFrame: string;
  scanCoinRequired: string;
  scanCoinInstruction: string;
  analyzingOnions: string;
  aiInspectingSub: string;
  inspectionResultTitle: string;
  onionsAnalyzedSub: string;
  downloadPdfBtn: string;
  defectSummaryTitle: string;
  individualResultsTitle: string;
  onionLabel: string;
  diameterLabel: string;
  widthLabel: string;
  heightLabel: string;
  detectedDefectsLabel: string;
  noDefectsDetected: string;
  newInspectionBtn: string;
  averageDiameter: string;
  averageWidth: string;
  averageHeight: string;
  summaryTotalLabel: string;
  refCoinCalibrated: string;
  historyRecordsTitle: string;
  searchPlaceholder: string;
  filterGradeA: string;
  filterGradeUrs: string;
  filterRejected: string;
  noHistoryFound: string;
  deleteTitle: string;
  deleteConfirmText: string;
  deleteBtn: string;
  cancelBtn: string;
  yourStatsTitle: string;
  statsSub: string;
  overviewTitle: string;
  qualityDistTitle: string;
  defectAnalysisTitle: string;
  totalInspectionsCard: string;
  onionsAnalyzedCard: string;
  noStatsYetTitle: string;
  noStatsYetSub: string;
  settingsTitle: string;
  accountSectionTitle: string;
  aboutSectionTitle: string;
  appVersionSub: string;
  editProfileTitle: string;
  phoneVerifiedTag: string;
  phoneNotAdded: string;
  preferencesTitle: string;
  appLanguageItem: string;
  reportNotifItem: string;
  aiHelpSectionTitle: string;
  aiEngineInfoItem: string;
  aiEngineSub: string;
  inspectionGuideItem: string;
  inspectionGuideSub: string;
  privacySecurityItem: string;
  privacySecuritySub: string;
  saveBtn: string;
  logoutBtn: string;
  logoutConfirmTitle: string;
  logoutConfirmText: string;
  close: string;
  gotItBtn: string;
  gradeA: string;
  gradeUrs: string;
  gradeReject: string;
  defectRotten: string;
  defectCutCrack: string;
  defectSprouted: string;
  defectSkinDamage: string;
  defectSunburned: string;
  defectMisshapen: string;
  defectNoDefect: string;
  pdfTitle: string;
  pdfSubTitle: string;
  pdfSummaryHeader: string;
  pdfDefectHeader: string;
  pdfIndividualHeader: string;
  pdfReasonLabel: string;
}

export const STRINGS_EN: PyazUiStrings = {
  navHome: 'HOME',
  navHistory: 'HISTORY',
  navScan: 'SCAN',
  navInsights: 'INSIGHTS',
  navSettings: 'SETTINGS',
  chooseLanguage: 'Choose your\nlanguage',
  selectLanguageSubtitle: 'Select a language to continue',
  defaultLanguageSub: 'Default application language',
  hindiLanguageSub: 'अनुप्रयोग भाषा हिन्दी में बदलें',
  continueBtn: 'Continue',
  enterDetailsTitle: 'Enter Your Details',
  enterDetailsSub: 'Provide your info to customize onion quality inspections',
  fullNameLabel: 'Full Name',
  phoneLabel: 'Phone Number',
  locationLabel: 'Location / District',
  optionalTag: '(Optional)',
  sendOtpBtn: 'Send OTP',
  continueAnonymousBtn: 'Continue Without Phone',
  enterOtpTitle: 'Enter Verification Code',
  enterOtpSub: 'Enter 6-digit code sent to',
  verifyOtpBtn: 'Verify & Proceed',
  resendOtpBtn: 'Resend OTP',
  helloGreeting: 'Hello, %s! Ready to check your onions?',
  inspectOnionTitle: 'Inspect Onion',
  inspectInstantSub: 'Instant AI Grade & Defect Check',
  inspectOnionSub: 'Use AI to quickly detect visible defects and assess onion condition.',
  scanBtn: 'Scan',
  uploadBtn: 'Upload',
  coinBeforeScanHeader: 'BEFORE YOU SCAN',
  coinRequiredTitle: '₹10 coin required for size measurement',
  coinRequiredDesc: 'Place the coin next to the onion and keep both fully visible in the image.',
  viewInspectionGuideBtn: 'View Inspection Guide',
  recentInspections: 'Recent Inspections',
  seeAll: 'See all >',
  noInspectionsYet: 'No inspections yet',
  noInspectionsSub: 'Scan or upload an onion to get started.',
  onionsDetected: '%d Onions Detected',
  positionOnions: 'Position the onions',
  keepInsideFrame: 'Keep all onions inside the frame',
  scanCoinRequired: '₹10 coin required',
  scanCoinInstruction: 'Place it next to the onion and keep both visible.',
  analyzingOnions: 'Analyzing your onions...',
  aiInspectingSub: 'AI is inspecting your image',
  inspectionResultTitle: 'Inspection Result',
  onionsAnalyzedSub: '%d onions analyzed',
  downloadPdfBtn: 'Download PDF Report',
  defectSummaryTitle: 'Defect Summary',
  individualResultsTitle: 'Individual Onion Details',
  onionLabel: 'Onion',
  diameterLabel: 'Diameter',
  widthLabel: 'Width',
  heightLabel: 'Height',
  detectedDefectsLabel: 'Detected defects:',
  noDefectsDetected: 'No defects detected',
  newInspectionBtn: 'New Inspection',
  averageDiameter: 'Avg. Diameter',
  averageWidth: 'Avg. Width',
  averageHeight: 'Avg. Height',
  summaryTotalLabel: 'Total Onions',
  refCoinCalibrated: 'Calibrated with ₹10 coin',
  historyRecordsTitle: 'History Records',
  searchPlaceholder: 'Search by ID or batch...',
  filterGradeA: 'Grade A',
  filterGradeUrs: 'Grade URS',
  filterRejected: 'Rejected',
  noHistoryFound: 'No inspection records found',
  deleteTitle: 'Delete Inspection?',
  deleteConfirmText: 'Are you sure you want to delete inspection #%d?',
  deleteBtn: 'Delete',
  cancelBtn: 'Cancel',
  yourStatsTitle: 'Your Statistics',
  statsSub: 'A complete overview of your onion inspections.',
  overviewTitle: 'Overview',
  qualityDistTitle: 'Quality Distribution',
  defectAnalysisTitle: 'Defect Analysis',
  totalInspectionsCard: 'Inspections',
  onionsAnalyzedCard: 'Onions Analyzed',
  noStatsYetTitle: 'No statistics yet',
  noStatsYetSub: 'Complete an inspection to start building your statistics.',
  settingsTitle: 'Settings',
  accountSectionTitle: 'ACCOUNT',
  aboutSectionTitle: 'ABOUT PYAZLENS',
  appVersionSub: 'PyazLens v1.0.0 • AI-powered onion quality inspection',
  editProfileTitle: 'Edit User Profile',
  phoneVerifiedTag: 'Phone verified',
  phoneNotAdded: 'Phone number not added',
  preferencesTitle: 'Preferences',
  appLanguageItem: 'App Language',
  reportNotifItem: 'Quality Report Notifications',
  aiHelpSectionTitle: 'AI Model & Help',
  aiEngineInfoItem: 'AI Engine Information',
  aiEngineSub: 'PyazLens AI • Onion Quality Detection',
  inspectionGuideItem: 'Onion Inspection Guide',
  inspectionGuideSub: 'Tips for better AI scans',
  privacySecurityItem: 'Privacy & Data Security',
  privacySecuritySub: 'Your inspection data',
  saveBtn: 'Save',
  logoutBtn: 'Logout',
  logoutConfirmTitle: 'Logout Confirmation',
  logoutConfirmText: 'Are you sure you want to log out? Your session on this device will be reset, keeping your selected language.',
  close: 'Close',
  gotItBtn: 'Got it!',
  gradeA: 'GRADE A',
  gradeUrs: 'GRADE URS',
  gradeReject: 'REJECT',
  defectRotten: 'Rotten',
  defectCutCrack: 'Cut / Crack',
  defectSprouted: 'Sprouted',
  defectSkinDamage: 'Skin Damage',
  defectSunburned: 'Sunburned',
  defectMisshapen: 'Misshapen',
  defectNoDefect: 'No Defect',
  pdfTitle: 'PYAZLENS',
  pdfSubTitle: 'Onion Quality Inspection Report',
  pdfSummaryHeader: 'Inspection Summary',
  pdfDefectHeader: 'Defect Summary',
  pdfIndividualHeader: 'Individual Onion Results',
  pdfReasonLabel: 'Reason',
};

export const STRINGS_HI: PyazUiStrings = {
  navHome: 'होम',
  navHistory: 'इतिहास',
  navScan: 'स्कैन',
  navInsights: 'आंकड़े',
  navSettings: 'सेटिंग्स',
  chooseLanguage: 'अपनी भाषा\nचुनें',
  selectLanguageSubtitle: 'आगे बढ़ने के लिए एक भाषा चुनें',
  defaultLanguageSub: 'डिफ़ॉल्ट एप्लिकेशन भाषा',
  hindiLanguageSub: 'अनुप्रयोग भाषा हिन्दी में बदलें',
  continueBtn: 'आगे बढ़ें',
  enterDetailsTitle: 'अपना विवरण दर्ज करें',
  enterDetailsSub: 'गुणवत्ता जांच को कस्टमाइज़ करने के लिए विवरण दें',
  fullNameLabel: 'पूरा नाम',
  phoneLabel: 'फ़ोन नंबर',
  locationLabel: 'स्थान / ज़िला',
  optionalTag: '(वैकल्पिक)',
  sendOtpBtn: 'ओटीपी भेजें',
  continueAnonymousBtn: 'बिना फ़ोन के आगे बढ़ें',
  enterOtpTitle: 'सत्यापन कोड दर्ज करें',
  enterOtpSub: '6-अंकों का कोड भेजा गया है',
  verifyOtpBtn: 'सत्यापित करें और आगे बढ़ें',
  resendOtpBtn: 'पुनः ओटीपी भेजें',
  helloGreeting: 'नमस्ते, %s! क्या आप प्याज़ जांचने के लिए तैयार हैं?',
  inspectOnionTitle: 'प्याज़ की जांच करें',
  inspectInstantSub: 'तत्काल एआई विश्लेषण',
  inspectOnionSub: 'दिखने वाले दोषों का पता लगाने और स्थिति जांचने के लिए एआई का उपयोग करें।',
  scanBtn: 'स्कैन करें',
  uploadBtn: 'अपलोड करें',
  coinBeforeScanHeader: 'स्कैन करने से पहले',
  coinRequiredTitle: 'आकार माप के लिए ₹10 का सिक्का आवश्यक है',
  coinRequiredDesc: 'सिक्के को प्याज के पास रखें और दोनों को चित्र में पूरी तरह दृश्यमान रखें।',
  viewInspectionGuideBtn: 'जांच निर्देशिका देखें',
  recentInspections: 'हाल की जांचें',
  seeAll: 'सभी देखें >',
  noInspectionsYet: 'अभी तक कोई जांच नहीं हुई',
  noInspectionsSub: 'शुरू करने के लिए प्याज़ स्कैन या अपलोड करें।',
  onionsDetected: '%d प्याज़ पाए गए',
  positionOnions: 'प्याज़ को फ़्रेम में रखें',
  keepInsideFrame: 'सभी प्याज़ फ़्रेम के अंदर रखें',
  scanCoinRequired: '₹10 का सिक्का आवश्यक है',
  scanCoinInstruction: 'इसे प्याज के पास रखें और दोनों को दिखाई दें।',
  analyzingOnions: 'प्याज़ का विश्लेषण हो रहा है...',
  aiInspectingSub: 'एआई आपके चित्र का निरीक्षण कर रहा है',
  inspectionResultTitle: 'जांच परिणाम',
  onionsAnalyzedSub: '%d प्याज़ का विश्लेषण किया गया',
  downloadPdfBtn: 'पीडीएफ रिपोर्ट डाउनलोड करें',
  defectSummaryTitle: 'दोष सारांश',
  individualResultsTitle: 'प्रत्येक प्याज़ का विवरण',
  onionLabel: 'प्याज़',
  diameterLabel: 'व्यास',
  widthLabel: 'चौड़ाई',
  heightLabel: 'ऊंचाई',
  detectedDefectsLabel: 'पाए गए दोष:',
  noDefectsDetected: 'कोई दोष नहीं मिला',
  newInspectionBtn: 'नई जांच',
  averageDiameter: 'औसत व्यास',
  averageWidth: 'औसत चौड़ाई',
  averageHeight: 'औसत ऊंचाई',
  summaryTotalLabel: 'कुल प्याज़',
  refCoinCalibrated: '₹10 सिक्के द्वारा कैलिब्रेटेड',
  historyRecordsTitle: 'इतिहास रिकॉर्ड्स',
  searchPlaceholder: 'आईडी या बैच द्वारा खोजें...',
  filterGradeA: 'ग्रेड A',
  filterGradeUrs: 'ग्रेड URS',
  filterRejected: 'अस्वीकृत',
  noHistoryFound: 'कोई रिकॉर्ड नहीं मिला',
  deleteTitle: 'जांच डिलीट करें?',
  deleteConfirmText: 'क्या आप निश्चित रूप से जांच #%d को डिलीट करना चाहते हैं?',
  deleteBtn: 'डिलीट करें',
  cancelBtn: 'रद्द करें',
  yourStatsTitle: 'आपके आंकड़े',
  statsSub: 'आपकी प्याज़ जांच का संपूर्ण अवलोकन।',
  overviewTitle: 'अवलोकन',
  qualityDistTitle: 'गुणवत्ता वितरण',
  defectAnalysisTitle: 'दोष विश्लेषण',
  totalInspectionsCard: 'कुल जांचें',
  onionsAnalyzedCard: 'जांचे गए प्याज़',
  noStatsYetTitle: 'अभी तक कोई आंकड़े नहीं',
  noStatsYetSub: 'आंकड़े बनाने के लिए अपनी पहली जांच पूरी करें।',
  settingsTitle: 'सेटिंग्स',
  accountSectionTitle: 'खाता',
  aboutSectionTitle: 'PyazLens के बारे में',
  appVersionSub: 'PyazLens v1.0.0 • एआई-संचालित प्याज गुणवत्ता जांच',
  editProfileTitle: 'प्रोफ़ाइल संपादित करें',
  phoneVerifiedTag: 'फ़ोन सत्यापित',
  phoneNotAdded: 'फ़ोन नंबर नहीं जोड़ा गया',
  preferencesTitle: 'प्राथमिकताएं',
  appLanguageItem: 'ऐप भाषा',
  reportNotifItem: 'रिपोर्ट सूचनाएं',
  aiHelpSectionTitle: 'एआई इंजन और सहायता',
  aiEngineInfoItem: 'एआई इंजन जानकारी',
  aiEngineSub: 'प्याज़लेंस एआई • गुणवत्ता पहचान',
  inspectionGuideItem: 'प्याज़ जांच निर्देशिका',
  inspectionGuideSub: 'बेहतर एआई स्कैन के लिए सुझाव',
  privacySecurityItem: 'गोपनीयता एवं सुरक्षा',
  privacySecuritySub: 'आपका जांच डेटा',
  saveBtn: 'सहेजें',
  logoutBtn: 'लॉगआउट / खाता बदलें',
  logoutConfirmTitle: 'लॉगआउट की पुष्टि',
  logoutConfirmText: 'क्या आप वाकई लॉगआउट करना चाहते हैं? आपका सत्र रीसेट हो जाएगा, लेकिन चुनी गई भाषा बनी रहेगी।',
  close: 'बंद करें',
  gotItBtn: 'समझ गए!',
  gradeA: 'ग्रेड A',
  gradeUrs: 'यूआरएस',
  gradeReject: 'अस्वीकृत',
  defectRotten: 'सड़ा हुआ',
  defectCutCrack: 'कटा / फटा',
  defectSprouted: 'अंकुरित',
  defectSkinDamage: 'छिलका क्षतिग्रस्त',
  defectSunburned: 'धूप से झुलसा',
  defectMisshapen: 'विकृत आकार',
  defectNoDefect: 'कोई दोष नहीं',
  pdfTitle: 'PYAZLENS',
  pdfSubTitle: 'प्याज़ गुणवत्ता निरीक्षण रिपोर्ट',
  pdfSummaryHeader: 'निरीक्षण सारांश',
  pdfDefectHeader: 'दोष सारांश',
  pdfIndividualHeader: 'प्रत्येक प्याज़ का विवरण',
  pdfReasonLabel: 'कारण',
};

export function getPyazStrings(lang: LangCode): PyazUiStrings {
  return lang === 'hi' ? STRINGS_HI : STRINGS_EN;
}

export function translateDefect(name: string, s: PyazUiStrings): string {
  switch (name.toLowerCase()) {
    case 'rotten': return s.defectRotten;
    case 'cut/crack':
    case 'cut / crack': return s.defectCutCrack;
    case 'sprouted': return s.defectSprouted;
    case 'skin damage': return s.defectSkinDamage;
    case 'sunburned': return s.defectSunburned;
    case 'misshapen': return s.defectMisshapen;
    case 'no defect': return s.defectNoDefect;
    default: return name;
  }
}

export function translateGrade(grade: string, s: PyazUiStrings): string {
  const clean = grade.toUpperCase().replace('GRADE ', '').trim();
  if (clean === 'A') return s.gradeA;
  if (clean === 'URS') return s.gradeUrs;
  if (clean === 'REJECT' || clean === 'REJECTED') return s.gradeReject;
  return grade;
}
