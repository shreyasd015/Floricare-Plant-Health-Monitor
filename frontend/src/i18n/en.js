export const en = {
  meta: {
    title: 'FloriCare — AI-Based Plant Health Monitoring',
  },
  nav: {
    brandFirst: 'Flori',
    brandSecond: 'Care',
    homeAria: 'FloriCare Home',
    primaryNavAria: 'Primary Navigation',
    mobileNavAria: 'Mobile Navigation',
    languageAria: 'Select application language',
    openMenuAria: 'Open navigation menu',
    closeMenuAria: 'Close navigation menu',
    home: 'Home',
    about: 'About',
    features: 'Features',
    contact: 'Contact',
    selectFlower: 'Select Flower',
    exploreCare: 'Explore Plant Care',
  },
  footer: {
    description:
      'AI-based plant health monitoring and disease detection platform purpose-built for Rose and Gerbera cultivation.',
    navHeading: 'Navigation',
    modulesHeading: 'Cultivation Modules',
    roseMonitoring: 'Rose Monitoring',
    gerberaMonitoring: 'Gerbera Monitoring',
    copyright: (year) => `© ${year} FloriCare. All rights reserved.`,
    tagline: 'AI-Based Plant Health Monitoring Platform',
  },
  hero: {
    pill: 'Precision Floriculture Intelligence',
    title: 'Grow Healthier. Bloom Better.',
    subtitle:
      'Experience smarter flower cultivation with AI-powered disease detection, intelligent plant monitoring and actionable care recommendations.',
    ctaPrimary: 'Explore Plant Care',
    ctaSecondary: 'Discover FloriCare',
    highlightsAria: 'Platform highlights',
    highlights: [
      'Dedicated to Rose & Gerbera',
      'Computer-Vision Diagnostics',
      'Continuous Greenhouse Telemetry',
    ],
    imageAlt:
      'Healthy Rose and Gerbera flowers cultivated in a sunlit botanical greenhouse',
    activeCropsLabel: 'Active Crops',
    activeCropsValue: 'Rose & Gerbera',
    monitoringFocusLabel: 'Monitoring Focus',
    monitoringFocusValue: 'Leaf & Climate AI',
  },
  flowerSection: {
    eyebrow: 'Crop Intelligence',
    title: 'Choose Your Flower',
    subtitle: 'Select the flower you want to monitor and care for.',
    exploreBtn: (flowerName) => `Explore ${flowerName}`,
  },
  flowers: {
    rose: {
      name: 'Rose',
      scientificName: 'Rosa × hybrida',
      focusTag: 'Greenhouse & Cut-Flower',
      description:
        'Intelligent health monitoring and disease detection for Rose cultivation.',
      imageAlt:
        'Dew-kissed blooming Rose flower with healthy green leaves in a sunlit greenhouse',
      overview:
        'Tailored environmental baselines and leaf pathology diagnostics for commercial and greenhouse rose varieties.',
    },
    gerbera: {
      name: 'Gerbera',
      scientificName: 'Gerbera jamesonii',
      focusTag: 'Precision Floriculture',
      description:
        'Advanced plant health analysis and monitoring for Gerbera cultivation.',
      imageAlt:
        'Vibrant sunlit Gerbera daisy flower with healthy foliage in a modern greenhouse',
      overview:
        'Continuous root-zone moisture insights and early petal-and-foliage disease screening built for gerbera growers.',
    },
  },
  whySection: {
    eyebrow: 'Why FloriCare',
    title: 'Built for precision flower cultivation',
    subtitle:
      'Combining botanical science with applied artificial intelligence to protect bloom quality and simplify daily greenhouse decisions.',
    items: [
      {
        id: 'disease-detection',
        title: 'AI-Powered Disease Detection',
        description:
          'Spot early foliar and petal stress across Rose and Gerbera crops through high-precision visual analysis before symptoms spread.',
      },
      {
        id: 'real-time-monitoring',
        title: 'Real-Time Plant Monitoring',
        description:
          'Track greenhouse temperature, humidity, and root-zone soil moisture continuously to keep growing conditions balanced.',
      },
      {
        id: 'treatment-recommendations',
        title: 'Intelligent Treatment Recommendations',
        description:
          'Turn raw plant diagnostics into clear, crop-specific care steps and preventive cultivation guidance.',
      },
    ],
  },
  contactSection: {
    eyebrow: 'Get Started',
    title: 'Ready to elevate Rose and Gerbera health?',
    description:
      'Begin by choosing your crop module or reach out to the FloriCare team for greenhouse deployment and research collaborations.',
    cta: 'Choose Your Flower',
    emailCta: 'contact@floricare.ai',
  },
  servicesPage: {
    unknownEyebrow: 'Unknown Crop',
    unknownTitle: 'Flower module not found',
    unknownSubtitle:
      'FloriCare currently supports Rose and Gerbera cultivation modules.',
    returnHome: 'Return to FloriCare Home',
    backToSelection: 'Back to Flower Selection',
    careHeading: (flowerName) => `${flowerName} Care & Diagnostics`,
    chooseNoteBefore: 'Choose ',
    chooseNoteMiddle: ' to upload an image for diagnosis, or preview the upcoming ',
    chooseNoteAfter: ' module.',
    plannedServicesAria: 'Planned services',
    openServiceBtn: (title) => `Open ${title}`,
    services: {
      monitoring: {
        statusLabel: 'Upcoming Module',
        title: 'Live Plant Monitoring',
        summary:
          'Real-time greenhouse telemetry and environmental trend tracking (upcoming module).',
        capabilities: [
          'Temperature',
          'Humidity',
          'Soil moisture',
          'Environmental readings',
          'Historical graphs',
        ],
      },
      'disease-detection': {
        statusLabel: 'Active Module',
        title: 'AI Disease Detection',
        summary:
          'Upload leaf or bloom images for AI-based disease identification and verified treatment advisory.',
        capabilities: [
          'Upload plant image',
          'Identify plant diseases',
          'View disease information',
          'Get treatment recommendations',
          'View preventive measures',
        ],
      },
    },
  },
  monitoringPage: {
    unavailableTitle: 'Module route unavailable',
    returnHome: 'Return Home',
    backToServices: (flowerName) => `Back to ${flowerName} Services`,
    upcomingEyebrow: (flowerName) => `${flowerName} · Upcoming Module`,
    plannedHeading: 'Planned Capabilities',
    backToOptions: (flowerName) => `Back to ${flowerName} Options`,
    returnLanding: 'Return to Landing Page',
  },
  detectionPage: {
    unsupportedEyebrow: 'Unsupported Crop',
    notFoundTitle: 'Flower module not found',
    notFoundSubtitle:
      'FloriCare AI Disease Detection currently supports Rose and Gerbera.',
    returnHome: 'Return to Home',
    backDashboard: (flowerName) => `Back to ${flowerName} Dashboard`,
    statusChecking: 'Checking AI service...',
    statusOffline: 'Service Offline',
    statusReady: 'AI Analysis Ready',
    statusPending: 'Backend Online · Setup Required',
    eyebrow: (scientificName) => `${scientificName} · AI Diagnostics`,
    title: (flowerName) => `${flowerName} AI Disease Detection`,
    subtitleResult: (flowerName) =>
      `Diagnostic report and agricultural management guidance for your submitted ${flowerName} photograph.`,
    subtitleUpload: (flowerName) =>
      `Submit a clear photograph of your ${flowerName} leaf, bud, or flower to run AI-powered disease detection and view verified care guidance.`,
    demoBadge: 'Demo Mode · UI Testing Only',
    demoTitle: 'Preview Results Interface (No API Key Configured)',
    demoDesc: (flowerName) =>
      `Real AI prediction activates automatically once the server API key is configured. Until then, choose any verified ${flowerName} condition below to preview the results page.`,
    demoSelectLabel: 'Condition to Preview',
    demoLoadBtn: 'Preview Results UI (Demo Mode)',
    demoLoadingBtn: 'Loading Preview...',
    catalogAria: (flowerName) => `${flowerName} pathology reference list`,
    catalogHeading: (flowerName) => `${flowerName} Pathology Database Coverage`,
    catalogSubtitle: (flowerName) =>
      `Verified ${flowerName} conditions documented in the FloriCare knowledge base:`,
    errorNoImage: 'Please upload a plant or leaf image before clicking Analyze.',
    engineTooltip: (framework) => `Engine: ${framework}`,
  },
  uploadPanel: {
    sectionAria: 'Plant image upload',
    title: (flowerName) => `Upload ${flowerName} Plant Image`,
    instruction:
      'For better results, upload a clear photograph of the affected leaf, flower or plant.',
    formatsBadge: 'JPG · JPEG · PNG · WEBP',
    maxSizeBadge: 'Max 10 MB',
    dropzoneAria: 'Drag and drop a plant image here, or press Enter to browse files',
    dropHeadline: (flowerName) => `Drag and drop your ${flowerName} photograph here`,
    dropSubtext: 'or browse directly from your phone, camera roll, or computer',
    browseBtn: 'Browse Device',
    previewAlt: (flowerName) => `Uploaded ${flowerName} plant sample preview`,
    analyzingTitle: (flowerName) => `Analyzing ${flowerName} Image...`,
    analyzingSub: 'Running AI model inference and retrieving pathology guidance',
    replaceBtn: 'Replace',
    removeBtn: 'Remove',
    uploadedMeta: (format, w, h, colorMode) =>
      `Verified image metadata: ${format} · ${w} × ${h}px ${colorMode}. Add the server Gemini API key to activate live AI vision.`,
    hintMissingKeyNoImg:
      'Configure the server Gemini API key and restart the backend server to activate live AI vision.',
    previewDemoBtn: 'Preview Results Interface (Demo Mode)',
    tipsAria: 'Photography tips',
    tips: [
      'Natural daylight without harsh glare',
      'Sharp focus on leaf spots, mold, or petals',
      'Single leaf or bloom centered in frame',
    ],
    analyzeBtn: 'Analyze Image',
    analyzingBtn: 'Analyzing Image...',
    validateBtn: 'Validate Image (AI Inactive)',
    validatingBtn: 'Validating Image...',
    backendNote:
      'Backend connected — add the server Gemini API key to activate live AI vision analysis.',
    units: {
      bytes: 'B',
      kb: 'KB',
      mb: 'MB',
      px: 'px',
    },
    validationErrors: {
      noFile: 'Please select an image file to analyze.',
      unsupported:
        'Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP image.',
      empty:
        'The selected file is empty or corrupted. Please choose another image.',
      tooLarge:
        'Image exceeds the 10 MB size limit. Please compress or choose a smaller file.',
      corrupted:
        'This image file appears corrupted or unreadable in the browser. Please upload a valid photo.',
    },
    alertTitles: {
      LOW_CONFIDENCE: 'Image Too Unclear to Identify',
      NON_PLANT_IMAGE: 'No Plant Detected in Image',
      FLOWER_MISMATCH: 'Different Flower Detected',
      RATE_LIMITED: 'AI Service Rate Limit Reached',
      AI_UNAVAILABLE: 'AI Service Temporarily Overloaded',
      AI_TIMEOUT: 'Analysis Request Timed Out',
      REQUEST_TIMEOUT: 'Analysis Request Timed Out',
      MODEL_NOT_LOADED: 'Image Validated — AI Prediction Inactive',
      DEFAULT: 'Unable to Complete Analysis',
    },
  },
  results: {
    sectionAria: 'Disease detection results',
    downloadPdf: 'Download Report (PDF)',
    languageLabel: 'Report Language',
    translating: 'Translating verified report...',
    translationNotice:
      'AI-translated from the verified profile — always verify pesticide and treatment labels before use.',
    demoWatermark: 'DEMO PREVIEW — NOT A REAL AI DIAGNOSIS',
    demoBannerTitle: 'Demo Mode — UI Testing Preview Only',
    demoBannerBody:
      'Real AI disease prediction is inactive until the server API key is configured. This view displays the verified pathology profile you selected for interface testing—not an automated AI diagnosis of your image.',
    preliminaryTitle: 'Preliminary AI Assessment',
    preliminaryDisclaimer:
      'Preliminary AI visual assessment powered by Gemini Vision. Treatment and prevention guidance are sourced from verified agricultural pathology references. Always follow registered product labels and confirm severe outbreaks with a local agricultural extension specialist.',
    observedInPhoto: 'Observed in photo:',
    placeholderImg: 'Uploaded Image',
    modelVerifiedSuffix: ' (Model Verified)',
    selectedCropSuffix: ' (Selected Crop)',
    demoUiStatus: 'Demo Preview',
    modelConfidence: 'Model Confidence',
    tabsAria: 'Disease report sections',
    tabs: {
      overview: 'Overview',
      symptoms: 'Symptoms & Causes',
      treatment: 'Treatment',
      prevention: 'Prevention',
      checklist: 'Action Checklist',
      carePrevention: 'Care & Prevention',
      routineChecklist: 'Routine Checklist',
    },
    analyzeAnother: 'Analyze Another Image',
    severityHeading: 'Severity & Urgency',
    healthStatusHeading: 'Health Status',
    routineCareBadge: 'Routine Care',
    severityClarifyNote:
      'Visual spread in photo appears notable — verify severity in person.',
    immediateHeading: 'Immediate Recommended Actions',
    recommendedRoutineHeading: 'Recommended Routine',
    healthyBannerTitle: 'Healthy Plant Check',
    healthyBannerText:
      'No visible disease signs in this photo. Photo checks only cover the visible side — inspect leaf undersides, stems, and soil moisture regularly.',
    severitySourceGemini:
      'Preliminary severity estimated visually by AI; confirm severe outbreaks with an agricultural expert.',
    severitySourceModel: 'Severity output provided directly by the AI model.',
    severitySourceKb:
      'Risk level shown from verified pathology references (not directly measured by the image model).',
    healthySourceNote:
      'Visual wellness check from your submitted photo; continue weekly inspection across foliage and root zones.',
    overview: {
      whatIsCondition: 'What Is This Condition?',
      causalAgent: 'Causal Agent',
      affectedParts: 'Affected Plant Parts',
      howItSpreads: 'How It Spreads',
      envContextHeading: 'Environmental Context & Grower Guidance',
      favourableConditions: 'Favourable Environmental Conditions',
      riskFactors: 'Conditions Increasing Infection Risk',
      commonMistakes: 'Common Mistakes to Avoid',
      notAvailable: 'Not available',
      whatLooksGoodHeading: 'What Looks Good',
      visualObservationLabel: 'Observed in Photo',
      healthySummaryLabel: 'Plant Tissue Assessment',
    },
    symptoms: {
      aiObservedHeading: 'AI-Observed Visual Signs in Your Photo',
      verifiedSymptomsHeading: 'Verified Disease Symptoms',
      symptomsLead: (flowerName, diseaseName) =>
        `Symptoms associated specifically with ${flowerName} ${diseaseName}:`,
      causesHeading: 'Primary Causes & Triggers',
      causesLead: 'Factors driving establishment and spread:',
    },
    treatment: {
      safetyTitle: 'Agricultural Label & Safety Notice',
      safetyBody:
        'FloriCare does not prescribe arbitrary pesticide dosages. Any chemical or biological product should be verified for crop registration and applied strictly according to the product label and local agricultural extension guidance.',
      groups: {
        immediate_actions: '1. Immediate Actions',
        infected_parts_management: '2. Infected Plant Part Management',
        cultural_practices: '3. Cultural Practices',
        biological_options: '4. Biological Treatment Options',
        chemical_options: '5. Chemical Treatment Options (Label-Guided)',
        application_instructions: '6. Application Instructions',
        precautions: '7. Precautions While Applying Treatments',
      },
    },
    prevention: {
      watering_practices: 'Watering Practices',
      soil_management: 'Soil Management',
      plant_spacing: 'Plant Spacing',
      sunlight_and_ventilation: 'Sunlight & Ventilation',
      hygiene_and_sanitation: 'Hygiene & Sanitation',
      regular_inspection: 'Regular Inspection',
      preventive_practices: 'Preventive Practices',
    },
    checklistHeading: 'Farmer Action Checklist',
    checklistSub:
      'Derived directly from verified management & prevention guidance. Tick steps as you complete them.',
    routineChecklistHeading: 'Routine Care Checklist',
    routineChecklistSub:
      'Practical daily and weekly upkeep tailored for a healthy plant. Tick tasks as you complete them.',
    checklistProgress: (done, total) => `${done} / ${total} completed`,
    checklistShowDetails: 'Details',
    checklistHideDetails: 'Hide details',
    checklistBuckets: {
      immediate: 'Immediate',
      today: 'Today',
      thisWeek: 'This Week',
    },
    healthyChecklistBuckets: {
      immediate: 'Daily Routine',
      today: 'Environment & Checks',
      thisWeek: 'Weekly Upkeep',
    },
    checklistDemoNote:
      'Demo Mode: checklist progress is saved locally in your browser.',
    checklistSaveError: 'Unable to save checklist progress to the server.',
    escalationHeading: 'Escalation, Helpline & Verified Sources',
    escalationSubheading: 'When to Escalate (Red Flags)',
    watchOutHeading: 'Watch-Out Signs & Help',
    expertConsultLabel: 'Expert Consultation Guidance',
    redFlags: [
      'Rapid wilting of leaves or flower stalks even when root-zone soil is moist.',
      'Soft, dark, or blackened rot spreading at the plant crown or main stems.',
      'Symptoms spreading rapidly across multiple plants, benches, or beds within days.',
      'No visible stabilization after initial sanitation and irrigation adjustments.',
    ],
    kvkAdvice:
      'Consult your nearest Krishi Vigyan Kendra (KVK) or local horticulture officer and bring this printed FloriCare report along with a fresh sample in a clean sealed bag.',
    kccTitle: 'Kisan Call Centre (Toll-Free)',
    kccNumber: '1800-180-1551',
    kccHours: '6:00 AM – 10:00 PM daily · 22 local languages',
    urgentHelpLabel: 'Need urgent help?',
    urgentHelpKcc: 'KCC 1800-180-1551 · 6 AM – 10 PM',
    viewRedFlagsSources: 'View red flags & sources',
    viewWatchOutSources: 'View watch-out signs & sources',
    referencesSubheading: 'Verified Source References',
    missingRefPlaceholder:
      'Specific citation not yet linked in profile — verify local protocol with KVK / agricultural university extension.',
    printTitle: 'FloriCare Plant Health & Disease Report',
    printSubtitle: 'FloriCare — AI-Based Plant Health Monitoring Platform',
    printScanDate: 'Scan Date & Time',
    printFlower: 'Selected Flower',
    printLanguage: 'Report Language',
    printPreliminary: 'Preliminary AI Visual Assessment',
    printVerifiedGuidance: 'Verified Pathology & Management Guidance',
    printCarePreventionHeading: 'Care & Prevention Guidance',
    printVisualObs: 'Visual Observation:',
    printImageMeta: (fmt, w, h) => `Image: ${fmt} · ${w}×${h}px`,
    printVisibleSymptoms: 'Visible Symptoms (Photo):',
    printSpread: 'Spread:',
    printCauses: 'Causes',
    printEngine: (source) => `Engine: ${source}`,
    printDisclaimer:
      'Disclaimer: This report provides a preliminary AI-assisted visual assessment and verified agricultural extension reference guidance—it is NOT a confirmed laboratory diagnosis. Always follow registered product labels and consult your local Krishi Vigyan Kendra (KVK) or agricultural extension specialist before applying chemical treatments.',
  },
  chat: {
    fabLabel: 'Ask FloriCare AI',
    fabAria: 'Ask FloriCare AI',
    drawerAria: 'FloriCare AI Plant Care Assistant',
    headerTitle: 'FloriCare AI Assistant',
    historyTooltip: 'Chat History',
    backChatTooltip: 'Back to Chat',
    newChatTooltip: 'New Chat',
    closeTooltip: 'Close Assistant',
    searchPlaceholder: 'Search past chats by flower, disease, or topic...',
    loadingHistory: 'Loading saved conversations...',
    emptyHistory: 'No saved conversations found.',
    returnActiveChat: 'Return to Active Chat',
    deleteTooltip: 'Delete conversation',
    deleteAria: (title) => `Delete ${title}`,
    messagesCount: (count) => `${count} messages`,
    restoringChat: 'Restoring conversation...',
    welcomeHeading: (diseaseName, flowerName) =>
      `Ask about ${diseaseName} on your ${flowerName}`,
    welcomeBody:
      'Answers are anchored to FloriCare’s verified pathology database and your preliminary photo assessment. Tell me if you grow in pots or polyhouse beds for tailored advice.',
    starterChips: [
      'Explain the main symptoms',
      'Immediate actions to take',
      'How to prevent it spreading',
    ],
    inputPlaceholder: (diseaseName) =>
      `Ask about ${diseaseName} care, symptoms, or prevention...`,
    inputHint: 'Enter to send · Shift+Enter for new line',
    sendBtn: 'Send',
    sendAria: 'Send message',
    tooLongError: (max) => `Please keep questions under ${max} characters.`,
    fallbackSendError: 'Unable to reach FloriCare AI. Please try again.',
    fallbackHistoryError: 'Unable to load chat history.',
    fallbackOpenError: 'Could not open this conversation.',
    fallbackDeleteError: 'Unable to delete this conversation.',
  },
  apiErrors: {
    NO_IMAGE: 'Please upload a plant or leaf image before running analysis.',
    UNSUPPORTED_FORMAT:
      'Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP image.',
    CORRUPTED_IMAGE:
      'The selected file appears unreadable or corrupted. Please choose a clear photo.',
    FILE_TOO_LARGE:
      'The uploaded image exceeds the 10 MB size limit. Please upload a smaller image.',
    UNSUPPORTED_FLOWER:
      'The uploaded image does not match Rose or Gerbera. FloriCare supports Rose and Gerbera crops.',
    FLOWER_MISMATCH: (detected, selected) =>
      detected && selected
        ? `The uploaded image looks like ${detected}, but you are in the ${selected} module. Switch to ${detected} or upload a ${selected} photo.`
        : 'The uploaded photo appears to show a different flower than the selected module.',
    NON_PLANT_IMAGE:
      'The uploaded image does not appear to show a plant, leaf, or flower. Please upload a clear plant photo.',
    LOW_CONFIDENCE:
      'Unable to confidently identify the disease from this photo. Please upload a clearer close-up image.',
    MODEL_NOT_LOADED:
      'Live AI prediction is inactive until the server Gemini API key is configured.',
    RATE_LIMITED:
      'Gemini AI rate limit reached. Please wait a moment and try again.',
    rate_limited:
      'Gemini AI rate limit reached. Please wait a moment and try again.',
    AI_UNAVAILABLE:
      'The Gemini AI service is temporarily overloaded. Please try again shortly.',
    ai_unavailable:
      'The Gemini AI service is temporarily overloaded. Please try again shortly.',
    AI_TIMEOUT:
      'AI analysis timed out after 25 seconds. Please try again with a clear photo.',
    REQUEST_TIMEOUT:
      'Request timed out after 35 seconds. Please try again.',
    timeout:
      'The request timed out. Please try again.',
    INVALID_REQUEST: 'The request format was rejected. Please try again.',
    invalid_request: 'The request format was rejected. Please try again.',
    NETWORK_ERROR:
      'Unable to connect to the FloriCare server. Check that the backend is running and try again.',
    network_error:
      'Unable to reach the Gemini AI service. Check your internet connection and try again.',
    MISSING_DISEASE_INFO:
      'No verified pathology profile matched this result yet.',
    INVALID_RESPONSE:
      'The server returned an unexpected empty response. Please try again.',
    missing_key:
      'Server Gemini API key is not configured.',
    ai_service_error:
      'Unable to reach the Gemini AI service right now. Please try again.',
    DATABASE_ERROR: 'Unable to access saved data on the server.',
    SESSION_NOT_FOUND: 'Selected chat conversation was not found.',
    INVALID_MESSAGE: 'Please enter a message before sending.',
    MESSAGE_TOO_LONG: 'Message is too long. Please shorten your question.',
    TRANSLATE_ERROR:
      'Unable to translate this report right now. Showing verified original text.',
    CHAT_ERROR: 'Unable to get a response from FloriCare AI.',
    CHAT_HISTORY_ERROR: 'Unable to load saved conversations.',
    DELETE_ERROR: 'Unable to delete this conversation.',
    CHECKLIST_LOAD_ERROR: 'Unable to load checklist progress.',
    CHECKLIST_SAVE_ERROR: 'Unable to save checklist progress to the server.',
    INFO_ERROR: 'Unable to load disease information.',
    CATALOG_ERROR: 'Unable to load supported conditions for this flower.',
    HEALTH_CHECK_FAILED: 'Unable to verify server health status.',
    DEFAULT: 'Something went wrong. Please try again.',
  },
}
