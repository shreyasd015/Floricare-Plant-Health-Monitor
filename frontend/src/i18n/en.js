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
    history: 'History',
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
    modelVerifiedSuffix: ' · Verified',
    selectedCropSuffix: ' · Selected',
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
    severityScale: {
      aria: 'Visual severity level',
      low: 'Low',
      moderate: 'Moderate',
      high: 'High',
    },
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
    certainty: {
      ambiguousBannerTitle: 'Visual Match Needs Closer Verification',
      ambiguousBannerFallback:
        'Several conditions can look similar in a single photo — inspect foliage and stems closely before spraying.',
      ambiguousLookalikesPrefix: 'Also compare:',
      ambiguousQuickChecksTitle: 'Quick in-person checks',
      ambiguousRetakeTipPrefix: 'Photo tip:',
      inconclusiveBadge: 'Needs Closer Look',
      inconclusiveTitle: 'Unable to Narrow Down to One Condition',
      inconclusiveSubtitle:
        'We avoided guessing so you do not apply the wrong treatment. Inspect the plant up close or upload a sharper close-up.',
      inconclusiveCluesHeading: 'Observed Visual Clues in Photo',
      inconclusiveReasoningHeading: 'Why This Photo Is Uncertain',
      inconclusiveLookalikesHeading: 'Possible Conditions to Check',
      inconclusiveChecksHeading: 'Quick Checks on Your Plant',
      inconclusiveRetakeHeading: 'How to Take a Clearer Photo',
      inconclusiveNoClues:
        'No distinct disease spots or mold textures could be isolated in this frame.',
      inconclusiveHelpHeading: 'Verify Before Spraying',
      inconclusiveHelpBody:
        'Hold off on chemical sprays until you inspect the undersides of leaves and soil moisture, or check with your nearest KVK / horticulture officer.',
      uploadClearerBtn: 'Upload Clearer Photo',
      inconclusivePrintTitle: 'Inconclusive Visual Check — Verification Needed',
    },
    overview: {
      snapshotHeading: 'Disease Snapshot',
      whatIsCondition: 'What Is This Condition?',
      causalAgent: 'Causal Agent',
      affectedParts: 'Affected Plant Parts',
      howItSpreads: 'How It Spreads',
      envContextHeading: 'Environment & Risk Watch',
      favourableConditions: 'Conditions That Trigger It',
      riskFactors: 'Conditions Increasing Infection Risk',
      commonMistakes: 'Common Mistakes to Avoid',
      notAvailable: 'Not available',
      whatLooksGoodHeading: 'What Looks Good',
      visualObservationLabel: 'Observed in Photo',
      healthySummaryLabel: 'Plant Tissue Assessment',
      metricTempLabel: 'Ideal temp',
      metricWetnessSuffix: 'hrs wetness',
      metricHumiditySuffix: 'humidity',
      spreadTags: {
        rainSplash: 'Rain splash',
        overheadWatering: 'Overhead watering',
        pruningTools: 'Pruning tools',
        toolsAndTrays: 'Tools & trays',
        leafWetness: 'Leaf wetness',
        airCurrents: 'Air currents',
        highHumidity: 'High humidity',
        plantDebris: 'Infected debris',
        soilWaterRunoff: 'Soil water & runoff',
        soilMedia: 'Infected media',
        plantHandling: 'Plant handling',
        nurseryStock: 'Nursery cuttings',
      },
      nextStepAria: 'Explore next report sections',
      nextStepLead: 'Ready for the next step?',
      checkSymptomsBtn: 'Check Symptoms & Causes',
      goToTreatmentBtn: 'Go to Treatment Plan',
      viewCarePreventionBtn: 'View Care & Prevention',
      viewRoutineChecklistBtn: 'Open Routine Checklist',
    },
    symptoms: {
      aiObservedHeading: 'AI-Observed Visual Signs in Your Photo',
      cluesCountBadge: (count) =>
        `${count} ${count === 1 ? 'clue spotted' : 'clues spotted'}`,
      aiObservedMicro:
        'Visual clues spotted by AI in this photo — compare with the verified signs below.',
      aiObservedEmpty:
        'No separate visual clues were isolated from this photo — compare your plant directly against the verified signs below.',
      zoomPhotoAria: 'Enlarge uploaded plant photograph',
      zoomModalAria: 'Enlarged plant photo preview',
      zoomCloseAria: 'Close photo preview',
      verifiedSymptomsHeading: 'Verified Disease Symptoms',
      referenceSubtitle: 'Reference signs commonly seen on affected plants',
      causesHeading: 'Primary Causes & Triggers',
      causesSubtitle: 'What helps this issue start and spread',
      backToOverviewBtn: 'Back to Overview',
      symptomsNextAria: 'Navigate from Symptoms and Causes',
    },
    treatment: {
      safetyTitle: 'Agricultural Label & Safety Notice',
      safetyBody:
        'FloriCare does not prescribe arbitrary pesticide dosages. Any chemical or biological product should be verified for crop registration and applied strictly according to the product label and local agricultural extension guidance.',
      filterLabel: 'Treatment Filter:',
      filterAria: 'Filter treatment tiers',
      filterAll: 'All Options',
      filterOrganic: 'Organic / Chemical-Free Only',
      organicActiveNote:
        'Showing non-chemical cultural actions and biological options only. Switch to All Options to view label-guided chemical protectants.',
      tier1Title: 'Tier 1 — Cultural & Physical First',
      tier1Badge: 'Start Here · Chemical-Free',
      tier1Subtitle:
        'Immediate non-chemical sanitation, moisture, and airflow practices to halt spore buildup.',
      tier2Title: 'Tier 2 — Biological / Low-Risk Options',
      tier2Badge: 'Low-Risk · Bio-Agent',
      tier2Subtitle:
        'Preventive microbial and botanical options cited in verified extension profiles.',
      tier2Empty:
        'No standalone biological product has reliable curative control documented for this condition — prioritize Tier 1 environmental dehumidification and strict sanitation first.',
      tier2TypeLabel: 'Option Type',
      tier2LabelStatusLabel: 'Registration Check',
      tier2SourceLabel: 'Reference',
      tier3Title: 'Tier 3 — Label-Guided Chemical Options',
      tier3Badge: 'Verify Product Label',
      tier3Subtitle:
        'Chemical options mapped strictly from verified extension mentions — never curated as a dosage prescription.',
      tier3SafetyTitle: 'CIB&RC Verification & Safe Spray Reminder',
      tier3SafetyBody:
        'Check the official CIB&RC banned, refused, or restricted pesticides list on ppqs.gov.in before purchase. Avoid spraying during peak afternoon heat or right before rain, wear required protective gear, and never tank-mix products without label approval.',
      tier3Empty: 'No chemical options are cataloged for this profile.',
      tableHeaders: {
        ingredientFormulation: 'Active Ingredient & Formulation',
        typeRotation: 'Type / Rotation',
        cibrcStatus: 'CIB&RC Label Status',
        safetyTiming: 'Safety Gear & Spray Timing',
        dosageGuidance: 'Dosage Guidance',
      },
      cardFieldLabels: {
        formulation: 'Formulation',
        modeOfAction: 'Mode / Role',
        rotationGroup: 'Rotation Group',
        ppe: 'Protective Gear',
        sprayTiming: 'Spray Timing',
        source: 'Source',
      },
      supportingHeading: 'Application & Safety Precautions',
      portalsHeading: 'Official Indian Verification Portals',
      portalsSub:
        'Check approved fungicide registrations, banned/restricted updates, and ICAR crop advisories directly on official portals:',
      printFilterAll:
        'Active Filter: All Options (Tier 1 Cultural, Tier 2 Biological & Tier 3 Chemical)',
      printFilterOrganic:
        'Active Filter: Organic / Chemical-Free Only (Tier 1 Cultural & Tier 2 Biological)',
      setupLabel: 'Growing Setup',
      setupOptions: {
        pots: 'Balcony Pots',
        garden: 'Garden Bed',
        polyhouse: 'Polyhouse',
      },
      spreadLabel: 'Spread Level',
      spreadOptions: {
        few: 'Few Spots',
        spreading: 'Spreading',
        heavy: 'Heavy Damage',
      },
      contextNotes: {
        mildHome:
          'Priority for your setup: Hand-pick spotted leaves, improve spacing/airflow, and start with Tier 1 cultural + Tier 2 biological steps first — chemical sprays may not be needed if spread stays low.',
        moderateSpread:
          'Priority for your setup: Combine Tier 1 sanitation and drip/root watering with Tier 2 biological protectants, monitoring new shoots closely every 2–3 days.',
        severePolyhouse:
          'Priority for your setup: Focus immediately on strict sanitation, airflow/humidity control, and consult your nearest KVK or KCC 1800-180-1551 before applying Tier 3 label-guided options.',
      },
      compatTitle: 'Check Compatibility',
      compatSubtitle:
        'Tick 2 or more Tier 2 / Tier 3 options you plan to apply to check for known tank-mix or rotation conflicts.',
      compatToggleBtn: 'Check Compatibility',
      compatHideBtn: 'Hide Checker',
      compatSelectHint: 'Select at least 2 options below to run a compatibility check.',
      compatClearBtn: 'Clear Selection',
      compatSulfurOilWarning:
        'Do Not Combine: Horticultural/neem oils risk severe leaf burn near sulfur applications (avoid combining or spraying oils within 30 days of a sulfur application per UNR Extension guidance; confirm the exact waiting gap on your product label).',
      compatBioChemWarning:
        'Do Not Tank-Mix: Chemical fungicides can harm beneficial bio-fungicide microbes (Bacillus, Trichoderma, Pseudomonas); apply separately and follow label waiting gaps.',
      compatSameFracWarning:
        'Resistance Warning: Both selected options share reference FRAC group',
      compatSameFracAdvice:
        'Rotate to a different mode-of-action group rather than repeating the same FRAC code.',
      compatNoConflict:
        'No listed conflict — still verify tank-mix compatibility on both product labels before mixing.',
      fracRefLabel: 'Reference FRAC Group',
      fracCheckPack: 'Check pack',
      fracRotationDisclaimer:
        'Reference FRAC groups shown for resistance rotation only — not Indian CIB&RC crop approvals.',
      lastSprayedLabel: 'What did you spray last time?',
      lastSprayedNone: 'None / Not sprayed recently',
      lastSprayedAutoNote: 'Auto-filled from your latest logged chemical step.',
      rotateNextBadge: 'Rotate Next Time',
      multiSiteLowRiskNote:
        'Multi-site M groups generally carry lower resistance risk than single-site groups (1, 3, 11).',
      planStartBtn: 'Start This Treatment Plan',
      planStartingBtn: 'Starting Plan...',
      planActiveBadge: 'Active Plan',
      planDay0Label: 'Day 0 Started',
      planLoggedCount: (count) => `${count} logged steps`,
      planReviewDateLabel: 'Follow-up Check',
      planIntervalNote:
        'General check-in reminder (7–14 days); actual spray intervals must always follow the product label.',
      planLogsHeading: 'Treatment & Spray Log',
      planLogsEmpty:
        'No steps logged yet. Use Mark Done on any Tier 1, 2, or 3 action below to record dates and notes.',
      markDoneBtn: 'Mark Done',
      markDoneSaving: 'Saving...',
      logDateLabel: 'Date',
      logNotePlaceholder: 'Optional field note (e.g. morning spray, pruned lower leaves)...',
      undoBtn: 'Undo',
      planDemoNote:
        'Demo Mode: treatment plan & spray logs are saved locally in your browser.',
      planErrorMsg: 'Unable to update treatment plan or log right now.',
      printSetupLabel: 'Growing Setup',
      printSpreadLabel: 'Spread Level',
      printLogsHeading: 'Logged Treatment Steps',
      filterOrganicSimple: 'Organic Only',
      planStartBtnSimple: 'Start Plan',
      step1Title: 'Step 1: Do This Today',
      step1Subtitle: 'Free steps that stop the spread right away.',
      doneLabel: 'Done',
      step2Title: 'Step 2: Try Safe / Bio Options',
      step2Subtitle: 'Lower-risk options for early spots.',
      step3Title: 'Step 3: If It Still Spreads',
      step3Subtitle: 'Crop-labelled sprays and expert support when home care is not enough.',
      step3PackLine:
        'Ask your agri-shop or KVK for a crop-labelled product and follow the dose printed on the pack.',
      safetyChipGloves: 'Wear gloves & mask',
      safetyChipTiming: 'Spray cool morning/evening',
      safetyChipWeather: 'Avoid rain & hot sun',
      step3KccBtn: 'Call KCC 1800-180-1551 (Free)',
      step3AdvancedHint:
        'Mixing sprays or spraying repeatedly? Open Advanced Tools below.',
      advancedToolsToggle:
        'Advanced Tools (Setup filter · Check Compatibility · Spray Rotation · Govt Links)',
      playbook: {
        audienceAria: 'Select growing environment',
        audienceHome: 'Home / Pots',
        audienceFarm: 'Garden / Farm',
        chemicalFreeToggle: 'Chemical-Free Only',
        progressText: (done, total) => `${done} / ${total} done`,
        startTrackingBtn: 'Start Tracking',
        trackingDayBadge: (day) => `Day ${day} · Tracking`,
        glanceDoNowTitle: 'Do Now (Free)',
        glanceDoNowMeta: (count) => `${count} steps · Takes a few minutes`,
        glanceBioTitle: 'Safe / Bio',
        glanceBioMeta: (count) => `${count} options · Gentle first try`,
        glanceSpreadTitle: 'If Spreading',
        glanceSpreadMeta: 'Label-guided help',
        glanceSpreadHidden: 'Hidden (Chemical-Free)',
        actionsTitle: 'Do This First — Free & Fast',
        actionsSubHome:
          'Simple pot and balcony steps to stop spots spreading without any spray.',
        actionsSubFarm:
          'Immediate bed and polyhouse sanitation steps to halt spread right away.',
        bioTitle: 'Gentle & Organic Options (Try This First)',
        bioSubtitle:
          'Lower-risk biological and botanical options cited in verified guides.',
        spreadingTitle: 'If It Keeps Spreading (Label-Guided Help)',
        spreadingSubtitle:
          'Verify crop registration and follow only the exact dose printed on the product pack.',
        markUsedBtn: 'Mark Used',
        shopScriptTitle: 'What to Ask at the Shop / KVK',
        shopScriptTemplate: (flowerName, diseaseName) =>
          `I have a ${flowerName} plant showing signs of ${diseaseName}. Please suggest a CIB&RC-registered product for this crop, show me the safe pack dose, and confirm any waiting gap.`,
        copyBtn: 'Copy',
        copiedBtn: 'Copied!',
        safeGlovesTitle: 'Gloves & Mask',
        safeGlovesSub: 'Wear basic protective gear',
        safeCoolTitle: 'Cool Hours',
        safeCoolSub: 'Morning or evening; avoid hot sun',
        safeDryTitle: 'Dry & Calm',
        safeDrySub: 'Avoid rain and strong wind',
        safePackTitle: 'Pack Dose Only',
        safePackSub: 'Keep away from kids & pets',
        checkMixSafetyLink: 'Check spray mixing safety',
        videosTitle: 'Watch & Learn (Video Guides)',
        videosSubtitle:
          'Trusted official tutorials and safe searches for hands-on care.',
        videosSafetyLine:
          'Curated official guides & safe searches — always verify product dosages on the official pack label.',
        watchOnYoutube: 'Watch on YouTube',
        officialChannelsLabel: 'Official Channels',
        officialChannels: {
          icarIndia: 'ICAR India',
          icarDfr: 'ICAR–DFR Pune',
        },
        videoTitles: {
          faoPpe: 'Safe Spray Protection & Protective Gear (PPE)',
          uhfSafety: 'Safe Use of Pesticides & Label Reading',
          kvkRosePruning: 'Rose Pruning & Canopy Care Guide',
          icarGerbera: 'Gerbera Cultivation & Care Podcast',
        },
        videoTags: {
          allPlants: 'All plants',
          safety: 'Safety',
          rose: 'Rose',
          gerbera: 'Gerbera',
          searchCare: 'Care & Management',
          searchOrganic: 'Organic Care',
          youtubeSearch: 'YouTube Search',
        },
        videoLangs: {
          english: 'English',
          englishHindi: 'English / Hindi',
          kannada: 'Kannada',
        },
        searchCareTitle: (flowerName, diseaseName) =>
          `${flowerName} ${diseaseName} care & KVK/ICAR guides`,
        searchOrganicTitle: (flowerName) =>
          `How to use Trichoderma bio-fungicide for ${flowerName}`,
        helpDockTitle: 'Still unsure or spots spreading fast?',
        helpDockSubtitle:
          'Talk free with a Kisan Call Centre advisor or ask FloriCare AI about your scan.',
        askAiBtn: 'Ask FloriCare AI',
        moreToolsToggle:
          'More Tools & Official Links (Mix Safety · Spray Rotation · Log · Govt Portals)',
        noChemicalsToggle: 'No Chemicals',
        savedLocallyNote: 'Saved in this browser (offline fallback active).',
        step1TabTitle: '1 · Do Today',
        step1TabMeta: 'Free · Few mins',
        step2TabTitle: '2 · Safe Options',
        step2TabMeta: 'Organic / Bio',
        step3TabTitle: '3 · If Spreading',
        step3TabMeta: 'Last resort',
        showAllStepsLink: 'Show all steps',
        stepViewLink: 'Step view',
        nextSafeOptionsBtn: 'Next: Safe Options',
        nextIfSpreadingBtn: 'Next: If Spreading',
        backBtn: 'Back',
        allDoneNoChemBadge: 'All done for now — check videos below',
        spreadingShortLine:
          'Ask for a crop-labelled product and follow only the pack dose.',
        copyShopBtn: 'Copy Shop Question',
        openAdvancedToolsLink: 'Need to check spray mixing? Open Advanced Tools',
        icarDfrChannelTitle:
          'ICAR–DFR Pune: Official Floriculture Advisories & Guides',
        icarDfrTag: 'Official Channel',
        youtubeOfficialLang: 'Official',
        step2UsageTipHome:
          'Home / Pot tip: Spot-treat only affected shoots using a clean hand sprayer after trimming damaged leaves.',
        step2UsageTipFarm:
          'Garden / Farm tip: Coat upper and lower canopies evenly during cool hours and keep airflow moving across beds.',
        checkOverviewPortalsLink: 'Check approved products on Overview',
        checkMixChip: 'Check Mix Safety',
        sprayRotationChip: 'Spray Rotation Log',
        sprayWindowChip: 'Spray Window',
        logButton: (count) => `Log (${count})`,
        logDrawerTitle: 'Logged Actions & Sprays',
        logDrawerEmpty: 'No completed steps logged yet.',
        copyNurseryBtn: 'Copy Nursery Question',
        nurseryScriptTemplate: (flowerName, diseaseName) =>
          `I have a potted ${flowerName} showing signs of ${diseaseName}. Please suggest a small home-use crop-labelled product, show me the safe pack dose, and confirm any pet/kid waiting safety gap.`,
        safeGlovesSubHome: 'Wear gloves, mask & long sleeves',
        safeGlovesSubFarm: 'Wear gloves, mask & long sleeves',
        safePackSubHome: 'Follow pack dose; keep kids & pets away until dry',
        safePackSubFarm: 'Follow pack dose; keep kids & pets away until dry',
        usedBadgeLabel: 'Used',
        bioRowBestForLabel: 'Best for',
        bioRowWhenLabel: 'When to apply',
        bioRowWatchOutLabel: 'Watch out',
        bioSharedMixWarning:
          "Don't tank-mix live bio-fungicides with chemical fungicides — check the pack label for waiting gap.",
        bioProfiles: {
          bacterial: {
            bestFor: 'Preventive spray on clean healthy shoots ahead of damp weather.',
            when: 'Cool evening or cloudy hours; check pack label for form & dose.',
            watchOut: 'Check live-culture expiry date and store in a cool shaded place.',
          },
          fungal: {
            bestFor: 'Preventive protection on clean foliage, buds, or root zones per label.',
            when: 'Cool moist hours away from harsh midday sun so microbes establish well.',
            watchOut: 'Check live-spore expiry, store cool, and verify foliar vs. soil label.',
          },
          oil: {
            bestFor: 'Contact knockdown of mild early spots on well-watered plants.',
            when: 'Cool morning or evening hours; avoid peak afternoon sun or heat stress.',
            watchOut: 'Never spray oils soon after sulfur (confirm pack gap; 14–30 days in guides).',
          },
          bicarbonate: {
            bestFor: 'Quick surface contact suppression on early powdery mildew spots.',
            when: 'Cool morning or overcast hours with even coverage; follow pack dose.',
            watchOut: 'Test a few leaves first on stressed plants for marginal leaf tip burn.',
          },
          general: {
            bestFor: 'Supportive low-risk barrier on emerging healthy foliage and buds.',
            when: 'Cool morning or evening hours; verify exact rate on the product pack.',
            watchOut: 'Follow label heat limits, crop safety notes, and pack waiting intervals.',
          },
        },
        bioScriptTitle: 'Copy Bio Question',
        bioScriptTemplate: (flowerName, diseaseName, optionNames) =>
          `Hello, I have a ${flowerName} plant with ${diseaseName}. Do you have a crop-labelled bio-fungicide (such as ${optionNames})? Please confirm the pack dose and storage expiry.`,
        step2ToStep3Hint:
          'Check fresh buds over the coming days — if new spots keep spreading, continue to Step 3.',
        step3OptionHeadingHome: 'Ask for a home-safe labelled spray',
        step3OptionHeadingFarm: 'Ask for a crop-registered fungicide',
        nurseryScriptHeading: 'What to Ask at the Nursery',
        safeGlovesSubSimple: 'Wear gloves, mask & long sleeves',
        safePackSubSimple: 'Follow pack dose; keep kids & pets away until dry',
        watchSafetyVideosBtn: 'Watch Safety Videos',
      },
      overviewPortalsSub:
        'Check registered products, restricted lists, and official ICAR floriculture advisories:',
      defaultPortals: [
        {
          id: 'cibrc-major-uses',
          title: 'CIB&RC Major Uses of Pesticides',
          description:
            'Fungicides & Bio-Pesticides (Fungicide) approved crop-wise lists as on 30.09.2026.',
          url: 'https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides',
        },
        {
          id: 'cibrc-registered-products',
          title: 'CIB&RC Registered Products',
          description:
            'Registered product directory including the banned, refused registration, and restricted pesticides list as on 31.10.2026.',
          url: 'https://ppqs.gov.in/divisions/cib-rc/registered-products',
        },
        {
          id: 'icar-dfr',
          title: 'ICAR–Directorate of Floricultural Research, Pune',
          description:
            'National floriculture research advisories and crop-protection publications.',
          url: 'https://icardfr.in/',
        },
        {
          id: 'icar-iihr',
          title: 'ICAR–Indian Institute of Horticultural Research, Bengaluru',
          description:
            'Horticultural disease diagnostics, bio-control resources, and extension bulletins.',
          url: 'https://iihr.res.in/',
        },
      ],
      groups: {
        immediate_actions: '1. Immediate Actions',
        infected_parts_management: '2. Infected Plant Part Management',
        cultural_practices: '3. Cultural Practices',
        biological_options: '4. Biological Treatment Options',
        chemical_options: '5. Chemical Treatment Options (Label-Guided)',
        application_instructions: 'Application Instructions',
        precautions: 'Precautions While Applying Treatments',
      },
    },
    prevention: {
      headerTitle: 'Prevention Habits',
      headerSubtitle:
        'Simple routines to keep this issue from returning or spreading.',
      headerSubtitleHealthy:
        'Simple routines to keep your foliage, stems, and blooms resilient.',
      habitsCountBadge: (count) =>
        `${count} ${count === 1 ? 'habit' : 'habits'}`,
      trackChecklistBtn: 'Track in Action Checklist',
      harvestHandlingTitle: 'Harvest & Post-Harvest Handling',
      cadence: {
        watering: 'At watering',
        soil: 'Bed upkeep',
        spacing: 'Setup & spacing',
        ventilation: 'Airflow & light',
        hygiene: 'Routine cleanup',
        inspection: 'Regular check',
        harvest: 'At harvest',
        extra: 'Extra habit',
      },
      watering_practices: 'Watering Practices',
      soil_management: 'Soil Management',
      plant_spacing: 'Plant Spacing',
      sunlight_and_ventilation: 'Sunlight & Ventilation',
      hygiene_and_sanitation: 'Hygiene & Sanitation',
      regular_inspection: 'Regular Inspection',
      preventive_practices: 'Preventive Practices',
      backToTreatmentBtn: 'Back to Treatment',
      openChecklistBtn: 'Open Action Checklist',
      preventionNextAria: 'Navigate from Prevention',
    },
    checklistHeading: 'Farmer Action Checklist',
    checklistSub:
      'Derived directly from verified management & prevention guidance. Tick steps as you complete them.',
    routineChecklistHeading: 'Routine Care Checklist',
    routineChecklistSub:
      'Practical daily and weekly upkeep tailored for a healthy plant. Tick tasks as you complete them.',
    checklistProgress: (done, total) => `${done} / ${total} completed`,
    checklistFilters: {
      all: 'All',
      todo: 'To Do',
      done: 'Done',
    },
    checklistGroupDoneBadge: 'Done',
    checklistMarkAll: 'Mark all',
    checklistClearGroup: 'Clear',
    checklistReset: 'Reset',
    checklistResetPrompt: 'Clear all saved ticks?',
    checklistResetConfirm: 'Yes, reset',
    checklistResetCancel: 'Cancel',
    checklistEmptyTodo: 'All tasks done!',
    checklistEmptyTodoSub: 'Every task in this checklist has been checked off.',
    checklistEmptyDone: 'No completed tasks yet',
    checklistEmptyDoneSub: 'Tick steps under To Do or All as you finish them.',
    checklistBackToPreventionBtn: 'Back to Prevention',
    checklistNextAria: 'Navigate from Action Checklist',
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
    escalationSubheading: 'When to Escalate',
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
    HISTORY_LOAD_ERROR: 'Unable to load saved scan history.',
    SCAN_NOT_FOUND: 'Selected saved scan report was not found.',
    SCAN_DELETE_ERROR: 'Unable to delete the selected scan.',
    COMPARE_ERROR: 'Unable to compare the two selected scans.',
    WEATHER_UNAVAILABLE:
      'Live local weather is currently unavailable. Try again shortly.',
    DEFAULT: 'Something went wrong. Please try again.',
  },
  history: {
    eyebrow: 'Crop Follow-up & Tracking',
    title: 'Saved Scans & Progress',
    subtitle:
      'Reopen past Rose and Gerbera reports, check care checklists, or compare two photos side by side.',
    filterAll: 'All',
    filterRose: 'Rose',
    filterGerbera: 'Gerbera',
    compareToggle: 'Compare 2 Scans',
    compareExit: 'Exit Compare',
    compareSelectedBtn: (count) => `Compare Selected (${count})`,
    comparePickHint:
      'Select any 2 scans below to review before-and-after changes side by side.',
    selectForCompare: 'Select',
    selectedSlotA: 'Earlier (A)',
    selectedSlotB: 'Follow-up (B)',
    loading: 'Loading saved scans...',
    emptyTitle: 'No Saved Scans Yet',
    emptyBody:
      'Analyze a Rose or Gerbera image in Disease Detection to build your follow-up history.',
    emptyFilterBody: 'No saved scans match this flower filter yet.',
    selectFlowerCta: 'Select Flower',
    verifySignsBadge: 'Verify Signs',
    needsLookBadge: 'Needs Closer Look',
    healthyBadge: 'Healthy',
    checklistStatLabel: 'Checklist',
    actionsStatLabel: 'Actions logged',
    openReportBtn: 'Open Report',
    deleteBtn: 'Delete',
    deleteConfirmPrompt: 'Delete scan?',
    deleteConfirmBtn: 'Confirm',
    deleteCancelBtn: 'Cancel',
    loadingScanBanner: 'Opening saved report...',
    compare: {
      modalTitle: 'Follow-up Before & After Comparison',
      closeAria: 'Close comparison',
      loading: 'Comparing selected scans...',
      beforeLabel: 'Before (Earlier Scan)',
      afterLabel: 'After (Follow-up Scan)',
      daysBetweenPrefix: 'Gap between scans:',
      daysUnit: 'days',
      sameDayText: 'Same day',
      crossFlowerWarning:
        'These scans are from different crops (Rose vs Gerbera). Qualitative progress only applies within the same crop.',
      inconclusiveWarning:
        'One or both scans needed closer verification from pixels alone — confirm foliage and bud health on the plant.',
      actionsSummaryTitle: 'Care Recorded Between Scans',
      treatmentLogsStat: 'Treatment actions logged',
      checklistStepsStat: 'Checklist steps completed',
      cluesBeforeHeading: 'Observed Clues (Before)',
      cluesAfterHeading: 'Observed Clues (After)',
      noCluesRecorded: 'No visual clues stored for this scan.',
      noActionsRecorded: 'No treatment logs or checklist steps recorded between these scans.',
      statusLabels: {
        severity_lower: 'Severity Lower',
        unchanged: 'Unchanged',
        escalated: 'Escalated',
        now_healthy: 'Now Healthy',
        new_issue: 'New Issue',
        different_condition: 'Different Condition',
        different_crop: 'Different Crop',
        needs_closer_look: 'Needs Closer Look',
      },
    },
  },
  weather: {
    title: 'Live Spray-Window Weather',
    subtitle:
      'Plan calm, dry, cool sprays with local hourly forecasts and fungal humidity alerts.',
    toggleShow: 'Check Spray Weather',
    toggleHide: 'Hide Weather',
    searchPlaceholder: 'Search town or city (e.g., Pune, Bengaluru)...',
    searchBtn: 'Search',
    searchingBtn: 'Searching...',
    useLocationBtn: 'Use My Location',
    locatingBtn: 'Locating...',
    refreshBtn: 'Refresh',
    emptyLocationPrompt:
      'Search your town or tap Use My Location to check upcoming spray windows.',
    noCityResults: 'No matching places found. Try a nearby larger town or city.',
    geoUnsupported:
      'Browser location is unavailable here. Search your town above instead.',
    geoDenied:
      'Location permission was denied. Search your town or city above instead.',
    loadingForecast: 'Loading local forecast...',
    tempLabel: 'Temp',
    humidityLabel: 'Humidity',
    windLabel: 'Wind',
    bestWindowTitle: 'Best Upcoming Window',
    noGoodWindow:
      'No ideal calm dry window in the next 24h daytime hours — hold spraying and monitor.',
    hoursWindowLabel: 'hour block',
    humidityAlertTitle: 'Fungal Humidity Alert',
    humidityAlertPeakLabel: 'Upcoming peak humidity:',
    humidityAlertAdvice:
      'High moisture increases fungal risk — boost plant airflow, avoid evening misting, and water at soil level in the morning.',
    hourlyStripHeading: 'Upcoming Daytime Hours',
    thresholdsNote:
      'Favourable: 10–29°C, wind <12 km/h, dry foliage, and humidity <82%.',
    attributionWeatherPrefix: 'Forecast source:',
    attributionSearchPrefix: 'City search:',
    ratings: {
      favourable: 'Favourable',
      caution: 'Caution',
      avoid: 'Avoid',
    },
    reasons: {
      rain_risk: 'Rain likely',
      rain_chance: 'Rain chance',
      strong_wind: 'Strong wind',
      moderate_wind: 'Breezy',
      high_heat: 'Too hot',
      warm_sun: 'Warm',
      too_cool: 'Cold',
      high_humidity: 'High humidity',
      calm_cool_dry: 'Calm & dry',
    },
    offlineMessage:
      'Live weather data is currently unreachable. All other FloriCare tools continue working smoothly.',
  },
}
