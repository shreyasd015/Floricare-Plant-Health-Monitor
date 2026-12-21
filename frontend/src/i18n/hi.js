export const hi = {
  meta: {
    title: 'फ़्लोरीकेयर — एआई आधारित पादप स्वास्थ्य मंच',
  },
  nav: {
    brandFirst: 'फ़्लोरी',
    brandSecond: 'केयर',
    homeAria: 'फ़्लोरीकेयर मुख्य पृष्ठ',
    primaryNavAria: 'मुख्य नेविगेशन',
    mobileNavAria: 'मोबाइल नेविगेशन',
    languageAria: 'ऐप भाषा चुनें',
    openMenuAria: 'मेनू खोलें',
    closeMenuAria: 'मेनू बंद करें',
    home: 'होम',
    about: 'परिचय',
    features: 'सुविधाएँ',
    contact: 'संपर्क',
    selectFlower: 'फूल चुनें',
    exploreCare: 'पौधों की देखभाल देखें',
  },
  footer: {
    description:
      'गुलाब और जरबेरा की खेती के लिए विशेष रूप से तैयार एआई आधारित पादप स्वास्थ्य निगरानी और रोग पहचान मंच।',
    navHeading: 'नेविगेशन',
    modulesHeading: 'फसल मॉड्यूल',
    roseMonitoring: 'गुलाब निगरानी',
    gerberaMonitoring: 'जरबेरा निगरानी',
    copyright: (year) => `© ${year} फ़्लोरीकेयर। सर्वाधिकार सुरक्षित।`,
    tagline: 'एआई आधारित पादप स्वास्थ्य निगरानी मंच',
  },
  hero: {
    pill: 'सटीक पुष्प-कृषि तकनीक',
    title: 'स्वस्थ उगाएँ। बेहतर खिलाएँ।',
    subtitle:
      'एआई आधारित रोग पहचान, स्मार्ट पौधा निगरानी और उपयोगी देखभाल सुझावों के साथ आधुनिक फूलों की खेती का अनुभव करें।',
    ctaPrimary: 'पौधों की देखभाल देखें',
    ctaSecondary: 'फ़्लोरीकेयर जानें',
    highlightsAria: 'मंच की मुख्य विशेषताएँ',
    highlights: [
      'गुलाब और जरबेरा के लिए समर्पित',
      'फोटो आधारित रोग जांच',
      'ग्रीनहाउस मौसम की निरंतर निगरानी',
    ],
    imageAlt:
      'धूपदार ग्रीनहाउस में उगाए गए स्वस्थ गुलाब और जरबेरा के फूल',
    activeCropsLabel: 'मुख्य फसलें',
    activeCropsValue: 'गुलाब और जरबेरा',
    monitoringFocusLabel: 'निगरानी केंद्र',
    monitoringFocusValue: 'पत्ती और मौसम जांच',
  },
  flowerSection: {
    eyebrow: 'फसल जानकारी',
    title: 'अपना फूल चुनें',
    subtitle: 'उस फूल का चयन करें जिसकी आप जांच और देखभाल करना चाहते हैं।',
    exploreBtn: (flowerName) => `${flowerName} मॉड्यूल खोलें`,
  },
  flowers: {
    rose: {
      name: 'गुलाब',
      scientificName: 'रोज़ा हाइब्रिडा',
      focusTag: 'ग्रीनहाउस और कट-फ्लावर',
      description:
        'गुलाब की खेती के लिए स्मार्ट स्वास्थ्य निगरानी और रोग पहचान सेवा।',
      imageAlt:
        'हरी पत्तियों के साथ खिले हुए ताज़ा गुलाब का फूल',
      overview:
        'व्यावसायिक और पॉलीहाउस गुलाब किस्मों के लिए मौसम मार्गदर्शन और पत्तियों के रोग की सटीक जांच।',
    },
    gerbera: {
      name: 'जरबेरा',
      scientificName: 'जरबेरा जेम्सोनी',
      focusTag: 'सटीक पुष्प-कृषि',
      description:
        'जरबेरा की खेती के लिए उन्नत पादप स्वास्थ्य विश्लेषण और निगरानी।',
      imageAlt:
        'पॉलीहाउस में स्वस्थ पत्तियों के साथ खिलता हुआ जरबेरा का फूल',
      overview:
        'जरबेरा किसानों के लिए जड़ क्षेत्र की नमी और पंखुड़ी व पत्ती के रोगों की शुरुआती जांच।',
    },
  },
  whySection: {
    eyebrow: 'फ़्लोरीकेयर क्यों',
    title: 'सटीक फूलों की खेती के लिए निर्मित',
    subtitle:
      'फूलों की गुणवत्ता बढ़ाने और रोज़ाना बगीचे व ग्रीनहाउस के निर्णय आसान बनाने के लिए पादप विज्ञान और तकनीक का संगम।',
    items: [
      {
        id: 'disease-detection',
        title: 'एआई आधारित रोग पहचान',
        description:
          'लक्षण फैलने से पहले ही फोटो के सटीक विश्लेषण द्वारा गुलाब और जरबेरा की पत्तियों व फूलों का तनाव पहचानें।',
      },
      {
        id: 'real-time-monitoring',
        title: 'लाइव पौधा निगरानी',
        description:
          'संतुलित बढ़वार बनाए रखने के लिए ग्रीनहाउस तापमान, हवा की नमी और मिट्टी की नमी पर लगातार नज़र रखें।',
      },
      {
        id: 'treatment-recommendations',
        title: 'उपयोगी उपचार सुझाव',
        description:
          'जांच परिणामों को सीधे सरल, फसल-विशिष्ट देखभाल चरणों और रोकथाम दिशानिर्देशों में बदलें।',
      },
    ],
  },
  contactSection: {
    eyebrow: 'शुरू करें',
    title: 'क्या आप गुलाब और जरबेरा की सेहत बेहतर बनाने के लिए तैयार हैं?',
    description:
      'अपनी फसल चुनकर शुरुआत करें या पॉलीहाउस उपयोग व अनुसंधान सहयोग के लिए फ़्लोरीकेयर टीम से जुड़ें।',
    cta: 'अपना फूल चुनें',
    emailCta: 'ईमेल द्वारा संपर्क करें',
  },
  servicesPage: {
    unknownEyebrow: 'अज्ञात फसल',
    unknownTitle: 'फूल मॉड्यूल नहीं मिला',
    unknownSubtitle:
      'फ़्लोरीकेयर वर्तमान में केवल गुलाब और जरबेरा फसल मॉड्यूल का समर्थन करता है।',
    returnHome: 'फ़्लोरीकेयर होम पर लौटें',
    backToSelection: 'फूल चयन पर वापस जाएँ',
    careHeading: (flowerName) => `${flowerName} देखभाल और जांच`,
    chooseNoteBefore: 'रोग पहचान के लिए फोटो अपलोड करने हेतु ',
    chooseNoteMiddle: ' चुनें, या आगामी ',
    chooseNoteAfter: ' मॉड्यूल देखें।',
    plannedServicesAria: 'उपलब्ध सेवाएँ',
    openServiceBtn: (title) => `${title} खोलें`,
    services: {
      monitoring: {
        statusLabel: 'आगामी मॉड्यूल',
        title: 'लाइव पौधा निगरानी',
        summary:
          'ग्रीनहाउस सेंसर माप और पर्यावरणीय रुझानों की लाइव निगरानी (आगामी मॉड्यूल)।',
        capabilities: [
          'तापमान',
          'हवा की नमी',
          'मिट्टी की नमी',
          'पर्यावरण रीडिंग',
          'ऐतिहासिक ग्राफ़',
        ],
      },
      'disease-detection': {
        statusLabel: 'सक्रिय मॉड्यूल',
        title: 'एआई रोग पहचान',
        summary:
          'रोग की पहचान और सत्यापित उपचार सलाह के लिए पत्ती या फूल का फोटो अपलोड करें।',
        capabilities: [
          'पौधे का फोटो अपलोड करें',
          'रोग की पहचान करें',
          'रोग की पूरी जानकारी देखें',
          'उपचार के सुझाव पाएँ',
          'रोकथाम के उपाय देखें',
        ],
      },
    },
  },
  monitoringPage: {
    unavailableTitle: 'यह पृष्ठ उपलब्ध नहीं है',
    returnHome: 'होम पर लौटें',
    backToServices: (flowerName) => `${flowerName} सेवाओं पर वापस जाएँ`,
    upcomingEyebrow: (flowerName) => `${flowerName} · आगामी मॉड्यूल`,
    plannedHeading: 'प्रस्तावित सुविधाएँ',
    backToOptions: (flowerName) => `${flowerName} विकल्पों पर लौटें`,
    returnLanding: 'मुख्य पृष्ठ पर लौटें',
  },
  detectionPage: {
    unsupportedEyebrow: 'असमर्थित फसल',
    notFoundTitle: 'फूल मॉड्यूल नहीं मिला',
    notFoundSubtitle:
      'फ़्लोरीकेयर रोग पहचान वर्तमान में केवल गुलाब और जरबेरा के लिए उपलब्ध है।',
    returnHome: 'होम पर लौटें',
    backDashboard: (flowerName) => `${flowerName} डैशबोर्ड पर लौटें`,
    statusChecking: 'सेवा की जांच हो रही है...',
    statusOffline: 'सेवा ऑफ़लाइन है',
    statusReady: 'जांच के लिए तैयार',
    statusPending: 'सर्वर चालू है · कुंजी सेटअप बाकी है',
    eyebrow: (scientificName) => `${scientificName} · पादप जांच`,
    title: (flowerName) => `${flowerName} एआई रोग पहचान`,
    subtitleResult: (flowerName) =>
      `आपके जमा किए गए ${flowerName} फोटो की जांच रिपोर्ट और कृषि प्रबंधन मार्गदर्शन।`,
    subtitleUpload: (flowerName) =>
      `रोग की पहचान करने और सत्यापित देखभाल मार्गदर्शन देखने के लिए अपने ${flowerName} की पत्ती, कली या फूल का साफ़ फोटो अपलोड करें।`,
    demoBadge: 'डेमो मोड · केवल इंटरफ़ेस परीक्षण',
    demoTitle: 'रिपोर्ट पृष्ठ पूर्वावलोकन (सर्वर कुंजी नहीं है)',
    demoDesc: (flowerName) =>
      `सर्वर एपीआई कुंजी जोड़ने पर असली एआई जांच अपने आप शुरू हो जाएगी। तब तक, परिणाम पृष्ठ देखने के लिए नीचे कोई सत्यापित ${flowerName} स्थिति चुनें।`,
    demoSelectLabel: 'पूर्वावलोकन के लिए स्थिति चुनें',
    demoLoadBtn: 'परिणाम पृष्ठ देखें (डेमो)',
    demoLoadingBtn: 'लोड हो रहा है...',
    catalogAria: (flowerName) => `${flowerName} रोग संदर्भ सूची`,
    catalogHeading: (flowerName) => `${flowerName} रोग जानकारी संग्रह`,
    catalogSubtitle: (flowerName) =>
      `फ़्लोरीकेयर ज्ञानकोश में दर्ज सत्यापित ${flowerName} स्थितियाँ:`,
    errorNoImage: 'जांच चलाने से पहले कृपया पौधे या पत्ती का फोटो अपलोड करें।',
    engineTooltip: (framework) => `विश्लेषण इंजन: ${framework}`,
  },
  uploadPanel: {
    sectionAria: 'पौधे का फोटो अपलोड',
    title: (flowerName) => `${flowerName} पौधे का फोटो अपलोड करें`,
    instruction:
      'बेहतर परिणामों के लिए, प्रभावित पत्ती, फूल या पौधे का साफ़ फोटो अपलोड करें।',
    formatsBadge: 'जेपीजी · जेपीईजी · पीएनजी · वेबपी',
    maxSizeBadge: 'अधिकतम 10 एमबी',
    dropzoneAria: 'यहाँ पौधे का फोटो खींचकर छोड़ें या फ़ाइल चुनें',
    dropHeadline: (flowerName) => `अपने ${flowerName} पौधे का फोटो यहाँ छोड़ें`,
    dropSubtext: 'या सीधे अपने फ़ोन, गैलरी या कंप्यूटर से चुनें',
    browseBtn: 'डिवाइस से चुनें',
    previewAlt: (flowerName) => `अपलोड किया गया ${flowerName} पौधे का नमूना`,
    analyzingTitle: (flowerName) => `${flowerName} फोटो की जांच हो रही है...`,
    analyzingSub: 'फोटो का विश्लेषण किया जा रहा है और रोग मार्गदर्शन प्राप्त हो रहा है',
    replaceBtn: 'बदलें',
    removeBtn: 'हटाएँ',
    uploadedMeta: (format, w, h) =>
      `सत्यापित फोटो विवरण: ${format} · ${w} × ${h} पिक्सेल। लाइव एआई जांच के लिए सर्वर कुंजी जोड़ें।`,
    hintMissingKeyNoImg:
      'लाइव एआई जांच शुरू करने के लिए सर्वर पर एपीआई कुंजी जोड़कर सर्वर पुनः आरंभ करें।',
    previewDemoBtn: 'परिणाम पृष्ठ देखें (डेमो)',
    tipsAria: 'फोटो लेने के सुझाव',
    tips: [
      'तेज़ चमक के बिना प्राकृतिक दिन की रोशनी में फोटो लें',
      'पत्ती के धब्बों, फफूंद या पंखुड़ियों पर साफ़ फ़ोकस रखें',
      'एक पत्ती या फूल को फ्रेम के बीच में रखें',
    ],
    analyzeBtn: 'फोटो जांचें',
    analyzingBtn: 'जांच हो रही है...',
    validateBtn: 'फोटो सत्यापित करें (एआई निष्क्रिय)',
    validatingBtn: 'सत्यापित हो रहा है...',
    backendNote:
      'सर्वर जुड़ा हुआ है — लाइव एआई विश्लेषण सक्रिय करने के लिए सर्वर एपीआई कुंजी जोड़ें।',
    units: {
      bytes: 'बाइट',
      kb: 'केबी',
      mb: 'एमबी',
      px: 'पिक्सेल',
    },
    validationErrors: {
      noFile: 'कृपया जांच के लिए एक फोटो फ़ाइल चुनें।',
      unsupported:
        'असमर्थित फ़ाइल प्रारूप। कृपया जेपीजी, जेपीईजी, पीएनजी या वेबपी फोटो अपलोड करें।',
      empty: 'चुनी गई फ़ाइल खाली या खराब है। कृपया दूसरा फोटो चुनें।',
      tooLarge:
        'फोटो का आकार 10 एमबी सीमा से अधिक है। कृपया छोटा फोटो चुनें।',
      corrupted:
        'यह फोटो फ़ाइल खराब या अपठनीय प्रतीत होती है। कृपया मान्य फोटो अपलोड करें।',
    },
    alertTitles: {
      LOW_CONFIDENCE: 'फोटो बहुत धुंधला या अस्पष्ट है',
      NON_PLANT_IMAGE: 'फोटो में पौधा नहीं दिखा',
      FLOWER_MISMATCH: 'अन्य फूल का फोटो पहचाना गया',
      RATE_LIMITED: 'सेवा की सीमा पूरी हो गई है',
      AI_UNAVAILABLE: 'सेवा अस्थायी रूप से व्यस्त है',
      AI_TIMEOUT: 'जांच का समय समाप्त हो गया',
      REQUEST_TIMEOUT: 'जांच का समय समाप्त हो गया',
      MODEL_NOT_LOADED: 'फोटो सत्यापित — एआई जांच निष्क्रिय',
      DEFAULT: 'जांच पूरी नहीं हो सकी',
    },
  },
  results: {
    sectionAria: 'रोग पहचान परिणाम',
    downloadPdf: 'रिपोर्ट डाउनलोड करें (पीडीएफ)',
    languageLabel: 'रिपोर्ट भाषा',
    translating: 'सत्यापित रिपोर्ट का अनुवाद किया जा रहा है...',
    translationNotice:
      'सत्यापित जानकारी से अनुवादित — किसी भी उत्पाद के उपयोग से पहले लेबल की पुष्टि अवश्य करें।',
    demoWatermark: 'डेमो पूर्वावलोकन — वास्तविक एआई निदान नहीं',
    demoBannerTitle: 'डेमो मोड — केवल इंटरफ़ेस परीक्षण',
    demoBannerBody:
      'सर्वर एपीआई कुंजी न होने के कारण वास्तविक रोग जांच निष्क्रिय है। यह दृश्य परीक्षण के लिए चुनी गई जानकारी दिखा रहा है — आपके फोटो का असली परीक्षण नहीं।',
    preliminaryTitle: 'प्रारंभिक दृश्य आकलन',
    preliminaryDisclaimer:
      'यह फोटो पर आधारित प्रारंभिक दृश्य आकलन है। उपचार व रोकथाम मार्गदर्शन सत्यापित कृषि संदर्भों से लिया गया है। हमेशा उत्पाद लेबल का पालन करें और गंभीर लक्षण होने पर स्थानीय कृषि विशेषज्ञ से पुष्टि करें।',
    observedInPhoto: 'तस्वीर में देखा गया:',
    placeholderImg: 'अपलोड किया गया फोटो',
    modelVerifiedSuffix: ' · पुष्ट',
    selectedCropSuffix: ' · चयनित',
    demoUiStatus: 'डेमो पूर्वावलोकन',
    modelConfidence: 'विश्वसनीयता',
    tabsAria: 'रिपोर्ट के भाग',
    tabs: {
      overview: 'सारांश',
      symptoms: 'लक्षण और कारण',
      treatment: 'उपचार',
      prevention: 'रोकथाम',
      checklist: 'कार्य सूची',
      carePrevention: 'देखभाल और रोकथाम',
      routineChecklist: 'नियमित सूची',
    },
    analyzeAnother: 'दूसरी छवि जांचें',
    severityHeading: 'गंभीरता और तात्कालिकता',
    healthStatusHeading: 'स्वास्थ्य स्थिति',
    routineCareBadge: 'नियमित देखभाल',
    severityScale: {
      aria: 'दृश्य गंभीरता स्तर',
      low: 'कम',
      moderate: 'मध्यम',
      high: 'अधिक',
    },
    severityClarifyNote:
      'तस्वीर में फैलाव अधिक दिख रहा है — खेत में वास्तविक स्थिति की जांच अवश्य करें।',
    immediateHeading: 'तत्काल अनुशंसित कदम',
    recommendedRoutineHeading: 'अनुशंसित दिनचर्या',
    healthyBannerTitle: 'स्वस्थ पौधा जांच',
    healthyBannerText:
      'इस तस्वीर में रोग के कोई स्पष्ट लक्षण नहीं दिखे हैं। फोटो जांच केवल सामने का हिस्सा दिखाती है — पत्तियों के निचले हिस्से, तने और मिट्टी की नमी की नियमित जांच करें।',
    severitySourceGemini:
      'तस्वीर से गंभीरता का प्रारंभिक अनुमान; गंभीर प्रकोप की पुष्टि कृषि विशेषज्ञ से करें।',
    severitySourceModel: 'गंभीरता का स्तर विश्लेषण मॉडल द्वारा सीधे दिया गया है।',
    severitySourceKb:
      'सत्यापित कृषि संदर्भों के आधार पर जोखिम स्तर दर्शाया गया है।',
    healthySourceNote:
      'फोटो से प्रारंभिक स्वास्थ्य जांच; पत्तियों और जड़ क्षेत्र का साप्ताहिक निरीक्षण जारी रखें।',
    certainty: {
      ambiguousBannerTitle: 'दृश्य मिलान की प्रत्यक्ष जांच आवश्यक है',
      ambiguousBannerFallback:
        'एक ही तस्वीर में कई समस्याएँ एक जैसी दिख सकती हैं — किसी भी छिड़काव से पहले पत्तियों और तने को करीब से जांचें।',
      ambiguousLookalikesPrefix: 'इनसे भी तुलना करें:',
      ambiguousQuickChecksTitle: 'पौधे पर तुरंत जांचें',
      ambiguousRetakeTipPrefix: 'साफ़ फोटो सुझाव:',
      inconclusiveBadge: 'नज़दीकी जांच ज़रूरी',
      inconclusiveTitle: 'किसी एक रोग की स्पष्ट पहचान नहीं हो सकी',
      inconclusiveSubtitle:
        'गलत उपचार से बचाने के लिए अनुमान नहीं लगाया गया है। पौधे को पास से देखें या साफ़ नज़दीकी तस्वीर अपलोड करें।',
      inconclusiveCluesHeading: 'तस्वीर में दिखे प्रमुख संकेत',
      inconclusiveReasoningHeading: 'तस्वीर अनिश्चित क्यों रही',
      inconclusiveLookalikesHeading: 'समान दिखने वाली संभावित समस्याएँ',
      inconclusiveChecksHeading: 'पौधे पर करने योग्य त्वरित जांच',
      inconclusiveRetakeHeading: 'साफ़ तस्वीर कैसे लें',
      inconclusiveNoClues:
        'इस तस्वीर में रोग के कोई स्पष्ट धब्बे या फफूंद की परत अलग से पहचान में नहीं आई।',
      inconclusiveHelpHeading: 'छिड़काव से पहले पुष्टि करें',
      inconclusiveHelpBody:
        'पत्तियों के निचले हिस्से और मिट्टी की नमी देखे बिना रासायनिक दवा न छिड़कें; आवश्यकता हो तो स्थानीय कृषि विज्ञान केंद्र से सलाह लें।',
      uploadClearerBtn: 'साफ़ तस्वीर अपलोड करें',
      inconclusivePrintTitle: 'अनिश्चित दृश्य जांच — प्रत्यक्ष सत्यापन आवश्यक',
    },
    overview: {
      snapshotHeading: 'रोग सारांश',
      whatIsCondition: 'यह स्थिति क्या है?',
      causalAgent: 'रोगकारक जीव',
      affectedParts: 'प्रभावित पौधे के भाग',
      howItSpreads: 'यह कैसे फैलता है',
      envContextHeading: 'वातावरण और जोखिम निगरानी',
      favourableConditions: 'रोग भड़काने वाले हालात',
      riskFactors: 'संक्रमण बढ़ाने वाले कारण',
      commonMistakes: 'बचने योग्य सामान्य गलतियाँ',
      notAvailable: 'उपलब्ध नहीं',
      whatLooksGoodHeading: 'क्या अच्छा दिख रहा है',
      visualObservationLabel: 'तस्वीर में देखा गया',
      healthySummaryLabel: 'पौधा स्वास्थ्य आकलन',
      metricTempLabel: 'अनुकूल तापमान',
      metricWetnessSuffix: 'घंटे पत्ती नमी',
      metricHumiditySuffix: 'नमी',
      spreadTags: {
        rainSplash: 'बारिश की छींटें',
        overheadWatering: 'ऊपर से सिंचाई',
        pruningTools: 'कटाई के औज़ार',
        toolsAndTrays: 'औज़ार और ट्रे',
        leafWetness: 'पत्तियों की नमी',
        airCurrents: 'तेज़ हवा व पवन',
        highHumidity: 'अधिक नमी',
        plantDebris: 'संक्रमित अवशेष',
        soilWaterRunoff: 'मिट्टी का पानी व बहाव',
        soilMedia: 'संक्रमित मिट्टी',
        plantHandling: 'पौधे छूना व देखभाल',
        nurseryStock: 'संक्रमित कलम व पौध',
      },
      nextStepAria: 'अगले रिपोर्ट अनुभाग देखें',
      nextStepLead: 'अगले चरण के लिए तैयार हैं?',
      checkSymptomsBtn: 'लक्षण और कारण देखें',
      goToTreatmentBtn: 'उपचार योजना पर जाएँ',
      viewCarePreventionBtn: 'देखभाल और रोकथाम देखें',
      viewRoutineChecklistBtn: 'दैनिक चेकलिस्ट खोलें',
    },
    symptoms: {
      aiObservedHeading: 'आपकी तस्वीर में दिखे दृश्य संकेत',
      cluesCountBadge: (count) => `${count} संकेत दिखे`,
      aiObservedMicro:
        'इस तस्वीर में दिखे दृश्य संकेत — नीचे दिए सत्यापित लक्षणों से इनका मिलान करें।',
      aiObservedEmpty:
        'इस तस्वीर से अलग दृश्य संकेत नहीं निकाले जा सके — अपने पौधे का सीधे नीचे दिए सत्यापित लक्षणों से मिलान करें।',
      zoomPhotoAria: 'अपलोड की गई पौधे की तस्वीर बड़ा करके देखें',
      zoomModalAria: 'बड़ी तस्वीर का पूर्वावलोकन',
      zoomCloseAria: 'तस्वीर पूर्वावलोकन बंद करें',
      verifiedSymptomsHeading: 'सत्यापित रोग लक्षण',
      referenceSubtitle: 'प्रभावित पौधों पर दिखने वाले सामान्य संदर्भ लक्षण',
      causesHeading: 'मुख्य कारण और प्रकोप कारक',
      causesSubtitle: 'यह समस्या शुरू होने और फैलने के मुख्य कारण',
      backToOverviewBtn: 'सारांश पर लौटें',
      symptomsNextAria: 'लक्षण और कारण से आगे बढ़ें',
    },
    treatment: {
      safetyTitle: 'कृषि लेबल और सुरक्षा सूचना',
      safetyBody:
        'फ़्लोरीकेयर मनमानी कीटनाशक मात्रा नहीं बताता है। किसी भी रासायनिक या जैविक उत्पाद का उपयोग फसल पंजीकरण देखकर, उत्पाद लेबल और स्थानीय कृषि विस्तार मार्गदर्शन के अनुसार ही करें।',
      filterLabel: 'उपचार फ़िल्टर:',
      filterAria: 'उपचार विकल्प चुनें',
      filterAll: 'सभी विकल्प',
      filterOrganic: 'केवल जैविक / रसायन-मुक्त',
      organicActiveNote:
        'अभी केवल बिना रसायन वाले कृषि उपाय और जैविक विकल्प दिख रहे हैं। लेबल आधारित रासायनिक विकल्प देखने के लिए सभी विकल्प चुनें।',
      tier1Title: 'चरण 1 — खेती और भौतिक देखभाल सबसे पहले',
      tier1Badge: 'यहाँ से शुरू करें · रसायन-मुक्त',
      tier1Subtitle:
        'रोग का फैलाव तुरंत रोकने के लिए बिना रसायन वाली सफाई, नमी और हवा सुधार के कदम।',
      tier2Title: 'चरण 2 — जैविक / कम जोखिम वाले विकल्प',
      tier2Badge: 'कम जोखिम · जैविक उपाय',
      tier2Subtitle:
        'प्रमाणित कृषि मार्गदर्शन में बताए गए सूक्ष्मजीव और वनस्पति आधारित विकल्प।',
      tier2Empty:
        'इस समस्या पर अकेले किसी जैविक स्प्रे का पक्का नियंत्रण दर्ज नहीं है — पहले चरण 1 की नमी नियंत्रण और स्वच्छता पर ध्यान दें।',
      tier2TypeLabel: 'विकल्प प्रकार',
      tier2LabelStatusLabel: 'पंजीकरण जांच',
      tier2SourceLabel: 'संदर्भ स्रोत',
      tier3Title: 'चरण 3 — लेबल आधारित रासायनिक विकल्प',
      tier3Badge: 'पहले लेबल जांचें',
      tier3Subtitle:
        'केवल सत्यापित कृषि सन्दर्भों में उल्लिखित रासायनिक विकल्प — यह मात्रा का नुस्खा नहीं है।',
      tier3SafetyTitle: 'पंजीकरण जांच और सुरक्षित छिड़काव चेतावनी',
      tier3SafetyBody:
        'खरीदने या छिड़काव से पहले केंद्रीय कीटनाशक बोर्ड की आधिकारिक वेबसाइट पर प्रतिबंधित व स्वीकृत उत्पादों की सूची अवश्य जांचें। तेज दोपहर की धूप या बारिश से ठीक पहले छिड़काव न करें, सुरक्षा उपकरण पहनें और बिना लेबल अनुमति के दवाएं न मिलाएं।',
      tier3Empty: 'इस प्रोफ़ाइल में कोई रासायनिक विकल्प सूचीबद्ध नहीं है।',
      tableHeaders: {
        ingredientFormulation: 'सक्रिय घटक और रूप',
        typeRotation: 'प्रकार / चक्रण',
        cibrcStatus: 'पंजीकरण लेबल स्थिति',
        safetyTiming: 'सुरक्षा गियर और छिड़काव समय',
        dosageGuidance: 'मात्रा मार्गदर्शन',
      },
      cardFieldLabels: {
        formulation: 'बनावट',
        modeOfAction: 'कार्य तरीका',
        rotationGroup: 'चक्रण समूह',
        ppe: 'सुरक्षा उपकरण',
        sprayTiming: 'छिड़काव समय',
        source: 'स्रोत',
      },
      supportingHeading: 'छिड़काव निर्देश और सुरक्षा सावधानियाँ',
      portalsHeading: 'आधिकारिक भारतीय सत्यापन पोर्टल',
      portalsSub:
        'स्वीकृत फफूंदनाशी सूची, प्रतिबंधित दवा अद्यतन और भारतीय कृषि अनुसंधान परिषद की सलाह सीधे आधिकारिक पोर्टल पर देखें:',
      printFilterAll:
        'दिखाए गए विकल्प: सभी उपचार (चरण 1 कृषि उपाय, चरण 2 जैविक व चरण 3 रासायनिक)',
      printFilterOrganic:
        'दिखाए गए विकल्प: केवल जैविक / रसायन-मुक्त (चरण 1 कृषि उपाय व चरण 2 जैविक)',
      setupLabel: 'उगाने की व्यवस्था',
      setupOptions: {
        pots: 'बालकनी के गमले',
        garden: 'बगीचे की क्यारी',
        polyhouse: 'पॉलीहाउस',
      },
      spreadLabel: 'फैलाव का स्तर',
      spreadOptions: {
        few: 'कुछ धब्बे',
        spreading: 'फैल रहा है',
        heavy: 'गंभीर नुकसान',
      },
      contextNotes: {
        mildHome:
          'आपकी स्थिति के लिए प्राथमिकता: धब्बेदार पत्तियां हाथ से हटाएं, हवा व दूरी सुधारें और पहले चरण 1 व चरण 2 से शुरुआत करें — फैलाव कम हो तो रसायन की ज़रूरत नहीं पड़ती।',
        moderateSpread:
          'आपकी स्थिति के लिए प्राथमिकता: चरण 1 सफाई व जड़ सिंचाई के साथ चरण 2 जैविक रक्षक अपनाएं और हर 2–3 दिन नई कोपलों की जांच करें।',
        severePolyhouse:
          'आपकी स्थिति के लिए प्राथमिकता: तुरंत कड़ी सफाई, हवा और नमी नियंत्रण पर ध्यान दें तथा चरण 3 लेबल-आधारित विकल्प अपनाने से पहले कृषि विज्ञान केंद्र या 1800-180-1551 से सलाह लें।',
      },
      compatTitle: 'मिश्रण व संगतता जांच',
      compatSubtitle:
        'टैंक मिश्रण या प्रतिरोध टकराव जांचने के लिए चरण 2 या चरण 3 के 2 या अधिक विकल्प चुनें।',
      compatToggleBtn: 'संगतता जांचें',
      compatHideBtn: 'जांच छुपाएं',
      compatSelectHint: 'संगतता जांचने के लिए नीचे कम से कम 2 विकल्प चुनें।',
      compatClearBtn: 'चयन हटाएं',
      compatSulfurOilWarning:
        'एक साथ न मिलाएं: सल्फर के आसपास बागवानी या नीम तेल के छिड़काव से पत्तियां झुलस सकती हैं (दोनों के बीच कम से कम 30 दिन का अंतर रखें और पैक लेबल पर सही अंतराल जांचें)।',
      compatBioChemWarning:
        'टैंक में साथ न मिलाएं: रासायनिक फफूंदनाशी लाभकारी जैविक सूक्ष्मजीवों को नुकसान पहुंचा सकते हैं; इन्हें अलग-अलग छिड़कें और लेबल का अंतराल मानें।',
      compatSameFracWarning:
        'प्रतिरोध चेतावनी: चुने गए दोनों विकल्प एक ही संदर्भ प्रतिरोध समूह से हैं',
      compatSameFracAdvice:
        'एक ही समूह दोहराने के बजाय दूसरे कार्य-प्रणाली समूह में बदलें।',
      compatNoConflict:
        'कोई सूचीबद्ध टकराव नहीं — फिर भी मिलाने से पहले दोनों उत्पाद लेबल पर संगतता अवश्य जांचें।',
      fracRefLabel: 'संदर्भ प्रतिरोध समूह',
      fracCheckPack: 'पैक देखें',
      fracRotationDisclaimer:
        'संदर्भ समूह केवल दवा चक्रण के लिए हैं — ये भारतीय पंजीकरण स्वीकृति नहीं हैं।',
      lastSprayedLabel: 'पिछली बार कौन-सा छिड़काव किया था?',
      lastSprayedNone: 'कोई नहीं / हाल में छिड़काव नहीं',
      lastSprayedAutoNote: 'आपके ताज़ा लॉग किए गए रासायनिक चरण से स्वतः भरा गया।',
      rotateNextBadge: 'अगली बार बदलें',
      multiSiteLowRiskNote:
        'बहु-स्थल एम समूहों में एकल-स्थल समूहों (1, 3, 11) की तुलना में प्रतिरोध का जोखिम कम होता है।',
      planStartBtn: 'यह उपचार योजना शुरू करें',
      planStartingBtn: 'योजना शुरू हो रही है...',
      planActiveBadge: 'सक्रिय योजना',
      planDay0Label: 'दिन 0 शुरुआत',
      planLoggedCount: (count) => `${count} दर्ज चरण`,
      planReviewDateLabel: 'अगली जांच तिथि',
      planIntervalNote:
        'यह सामान्य जांच अनुस्मारक (7–14 दिन) है; वास्तविक छिड़काव अंतराल हमेशा उत्पाद लेबल के अनुसार रखें।',
      planLogsHeading: 'उपचार और छिड़काव लॉग',
      planLogsEmpty:
        'अभी कोई चरण दर्ज नहीं है। तारीख और टिप्पणी जोड़ने के लिए नीचे किसी भी चरण पर पूरा हुआ चिह्न लगाएं।',
      markDoneBtn: 'पूरा हुआ',
      markDoneSaving: 'सहेजा जा रहा है...',
      logDateLabel: 'तिथि',
      logNotePlaceholder: 'वैकल्पिक टिप्पणी (जैसे सुबह छिड़काव, निचली पत्तियां काटीं)...',
      undoBtn: 'हटाएं',
      planDemoNote:
        'डेमो मोड: उपचार योजना और लॉग केवल आपके ब्राउज़र में सहेजे जाते हैं।',
      planErrorMsg: 'अभी उपचार योजना या लॉग अपडेट नहीं हो सका।',
      printSetupLabel: 'उगाने की व्यवस्था',
      printSpreadLabel: 'फैलाव का स्तर',
      printLogsHeading: 'दर्ज उपचार चरण',
      filterOrganicSimple: 'केवल जैविक',
      planStartBtnSimple: 'योजना शुरू करें',
      step1Title: 'कदम 1: आज ही यह करें',
      step1Subtitle: 'मुफ्त कदम जो रोग का फैलाव तुरंत रोकते हैं।',
      doneLabel: 'हो गया',
      step2Title: 'कदम 2: सुरक्षित / जैविक उपाय आजमाएँ',
      step2Subtitle: 'शुरुआती धब्बों के लिए कम जोखिम वाले विकल्प।',
      step3Title: 'कदम 3: यदि फिर भी फैले',
      step3Subtitle: 'यदि घरेलू उपाय काफी न हों तो फसल-लेबल वाला स्प्रे और विशेषज्ञ मदद लें।',
      step3PackLine:
        'अपने कृषि केंद्र या दुकान से फसल-लेबल वाली दवा लें और पैक पर लिखी मात्रा का पालन करें।',
      safetyChipGloves: 'दस्ताने और मास्क पहनें',
      safetyChipTiming: 'सुबह या शाम ठंडे समय में छिड़काव करें',
      safetyChipWeather: 'बारिश और तेज धूप से बचें',
      step3KccBtn: 'किसान कॉल सेंटर 1800-180-1551 पर कॉल करें (मुफ्त)',
      step3AdvancedHint:
        'दवाइयाँ मिलानी हों या बार-बार छिड़काव करना हो? नीचे उन्नत उपकरण खोलें।',
      advancedToolsToggle:
        'उन्नत उपकरण (खेती व्यवस्था · मिलावट जाँच · छिड़काव चक्र · सरकारी लिंक)',
      playbook: {
        audienceAria: 'पौधा उगाने की जगह चुनें',
        audienceHome: 'घर / गमले',
        audienceFarm: 'बगीचा / खेत',
        chemicalFreeToggle: 'केवल बिना रसायन',
        progressText: (done, total) => `${done} / ${total} पूरे`,
        startTrackingBtn: 'देखभाल शुरू करें',
        trackingDayBadge: (day) => `दिन ${day} · चालू`,
        glanceDoNowTitle: 'अभी करें (मुफ्त)',
        glanceDoNowMeta: (count) => `${count} कदम · बस कुछ मिनट`,
        glanceBioTitle: 'सुरक्षित / जैविक',
        glanceBioMeta: (count) => `${count} विकल्प · पहले आजमाएँ`,
        glanceSpreadTitle: 'यदि फिर भी फैले',
        glanceSpreadMeta: 'लेबल आधारित मदद',
        glanceSpreadHidden: 'छिपा हुआ (बिना रसायन)',
        actionsTitle: 'पहले यह करें — मुफ्त और आसान',
        actionsSubHome:
          'बिना किसी स्प्रे के गमले या बालकनी में रोग फैलने से रोकने के आसान कदम।',
        actionsSubFarm:
          'खेत या पॉलीहाउस में रोग का फैलाव तुरंत रोकने के लिए सफाई और देखभाल के कदम।',
        bioTitle: 'सुरक्षित और जैविक विकल्प (पहले इन्हें आजमाएँ)',
        bioSubtitle:
          'सत्यापित मार्गदर्शन में बताए गए कम जोखिम वाले जैविक और वानस्पतिक उपाय।',
        spreadingTitle: 'यदि रोग फिर भी फैले (लेबल आधारित मदद)',
        spreadingSubtitle:
          'फसल पंजीकरण की जाँच करें और केवल पैक पर लिखी सही मात्रा का ही पालन करें।',
        markUsedBtn: 'उपयोग दर्ज करें',
        shopScriptTitle: 'कृषि दुकान या KVK में क्या पूछें',
        shopScriptTemplate: (flowerName, diseaseName) =>
          `मेरे ${flowerName} के पौधे में ${diseaseName} के लक्षण दिख रहे हैं। कृपया इस फसल के लिए स्वीकृत उत्पाद बताएं, पैक पर लिखी सुरक्षित मात्रा दिखाएं और प्रतीक्षा समय समझाएं।`,
        copyBtn: 'कॉपी करें',
        copiedBtn: 'कॉपी हो गया!',
        safeGlovesTitle: 'दस्ताने और मास्क',
        safeGlovesSub: 'बुनियादी सुरक्षा पहनें',
        safeCoolTitle: 'ठंडा समय',
        safeCoolSub: 'सुबह या शाम, तेज धूप में नहीं',
        safeDryTitle: 'सूखा और शांत मौसम',
        safeDrySub: 'बारिश और तेज हवा से बचें',
        safePackTitle: 'केवल पैक मात्रा',
        safePackSub: 'बच्चों और पालतू जानवरों से दूर रखें',
        checkMixSafetyLink: 'स्प्रे मिलावट सुरक्षा जाँचें',
        videosTitle: 'देखें और सीखें (वीडियो गाइड)',
        videosSubtitle:
          'व्यावहारिक देखभाल के लिए विश्वसनीय आधिकारिक वीडियो और सुरक्षित खोज।',
        videosSafetyLine:
          'आधिकारिक गाइड और सुरक्षित खोज — दवा की मात्रा हमेशा पैक लेबल से ही जांचें।',
        watchOnYoutube: 'YouTube पर देखें',
        officialChannelsLabel: 'आधिकारिक चैनल',
        officialChannels: {
          icarIndia: 'ICAR भारत',
          icarDfr: 'ICAR पुणे पुष्प निदेशालय',
        },
        videoTitles: {
          faoPpe: 'सुरक्षित छिड़काव और सुरक्षा उपकरण',
          uhfSafety: 'कीटनाशकों का सुरक्षित उपयोग और लेबल पढ़ना',
          kvkRosePruning: 'गुलाब की छंटाई और देखभाल गाइड',
          icarGerbera: 'जरबेरा खेती और देखभाल पॉडकास्ट',
        },
        videoTags: {
          allPlants: 'सभी पौधे',
          safety: 'सुरक्षा',
          rose: 'गुलाब',
          gerbera: 'जरबेरा',
          searchCare: 'देखभाल और प्रबंधन',
          searchOrganic: 'जैविक देखभाल',
          youtubeSearch: 'YouTube खोज',
        },
        videoLangs: {
          english: 'अंग्रेज़ी',
          englishHindi: 'अंग्रेज़ी / हिन्दी',
          kannada: 'कन्नड़',
        },
        searchCareTitle: (flowerName, diseaseName) =>
          `${flowerName} ${diseaseName} उपचार और KVK व ICAR गाइड`,
        searchOrganicTitle: (flowerName) =>
          `${flowerName} में ट्राइकोडर्मा जैव-फफूंदनाशी उपयोग विधि`,
        helpDockTitle: 'अभी भी संदेह है या दाग तेजी से बढ़ रहे हैं?',
        helpDockSubtitle:
          'किसान कॉल सेंटर सलाहकार से मुफ्त बात करें या FloriCare से पूछें।',
        askAiBtn: 'FloriCare से पूछें',
        moreToolsToggle:
          'अधिक उपकरण और सरकारी लिंक (मिलावट जाँच · छिड़काव चक्र · लॉग · पोर्टल)',
        noChemicalsToggle: 'बिना रसायन',
        savedLocallyNote: 'ब्राउज़र में सहेजा गया (ऑफ़लाइन बैकअप चालू)।',
        step1TabTitle: '1 · आज करें',
        step1TabMeta: 'मुफ्त · कुछ मिनट',
        step2TabTitle: '2 · सुरक्षित विकल्प',
        step2TabMeta: 'जैविक उपाय',
        step3TabTitle: '3 · यदि और फैले',
        step3TabMeta: 'अंतिम विकल्प',
        showAllStepsLink: 'सभी कदम देखें',
        stepViewLink: 'एक-एक कदम',
        nextSafeOptionsBtn: 'आगे: सुरक्षित विकल्प',
        nextIfSpreadingBtn: 'आगे: यदि और फैले',
        backBtn: 'पीछे',
        allDoneNoChemBadge: 'अभी के लिए पूरा — नीचे वीडियो देखें',
        spreadingShortLine:
          'फसल-लेबल वाला उत्पाद मांगें और केवल पैक की मात्रा का पालन करें।',
        copyShopBtn: 'दुकान सवाल कॉपी करें',
        openAdvancedToolsLink: 'स्प्रे मिलावट जांचनी है? उन्नत उपकरण खोलें',
        icarDfrChannelTitle:
          'ICAR पुणे पुष्प निदेशालय: आधिकारिक फूल खेती सलाह और गाइड',
        icarDfrTag: 'आधिकारिक चैनल',
        youtubeOfficialLang: 'आधिकारिक',
        step2UsageTipHome:
          'घर / गमला सलाह: खराब पत्तियाँ हटाने के बाद केवल प्रभावित पौधे पर छोटे हाथ वाले स्प्रेयर से हल्का छिड़काव करें।',
        step2UsageTipFarm:
          'बगीचा / खेत सलाह: ठंडे समय में पत्तियों के ऊपर और नीचे दोनों ओर समान छिड़काव करें और हवा का संचार बनाए रखें।',
        checkOverviewPortalsLink: 'अवलोकन में स्वीकृत उत्पाद देखें',
        checkMixChip: 'मिलावट सुरक्षा जाँचें',
        sprayRotationChip: 'छिड़काव चक्र लॉग',
        logButton: (count) => `लॉग (${count})`,
        logDrawerTitle: 'पूर्ण किए गए कदम और छिड़काव',
        logDrawerEmpty: 'अभी कोई कदम दर्ज नहीं किया गया है।',
        copyNurseryBtn: 'नर्सरी सवाल कॉपी करें',
        nurseryScriptTemplate: (flowerName, diseaseName) =>
          `मेरे गमले के ${flowerName} पौधे में ${diseaseName} के लक्षण दिख रहे हैं। कृपया घरेलू उपयोग के लिए फसल-लेबल वाला छोटा उत्पाद बताएं, पैक पर लिखी सुरक्षित मात्रा समझाएं और बच्चों व पालतू जानवरों के लिए सावधानी बताएं।`,
        safeGlovesSubHome: 'दस्ताने, मास्क और पूरी बाजू के कपड़े पहनें',
        safeGlovesSubFarm: 'दस्ताने, मास्क और पूरी बाजू के कपड़े पहनें',
        safePackSubHome: 'पैक मात्रा ही उपयोग करें; सूखने तक बच्चों व पालतू जानवरों को दूर रखें',
        safePackSubFarm: 'पैक मात्रा ही उपयोग करें; सूखने तक बच्चों व पालतू जानवरों को दूर रखें',
        usedBadgeLabel: 'उपयोग हुआ',
        bioRowBestForLabel: 'किसके लिए सही',
        bioRowWhenLabel: 'कब छिड़कें',
        bioRowWatchOutLabel: 'सावधानी',
        bioSharedMixWarning:
          'जीवित जैव-फफूंदनाशी को रासायनिक फफूंदनाशी के साथ टैंक में न मिलाएं — प्रतीक्षा अंतराल के लिए पैक लेबल देखें।',
        bioProfiles: {
          bacterial: {
            bestFor: 'नमी वाले मौसम से पहले स्वस्थ नई टहनियों व पत्तियों की रोकथाम सुरक्षा के लिए।',
            when: 'ठंडी शाम या बादल वाले समय में; रूप और मात्रा पैक लेबल से जांचें।',
            watchOut: 'जीवित कल्चर की समाप्ति तिथि देखें और ठंडी छायादार जगह रखें।',
          },
          fungal: {
            bestFor: 'लेबल के अनुसार पत्तियों, कलियों या जड़ क्षेत्र में निवारक सूक्ष्मजीव सुरक्षा के लिए।',
            when: 'तेज दोपहरी की धूप से दूर ठंडे नम समय में ताकि सूक्ष्मजीव टिक सकें।',
            watchOut: 'जीवित बीजाणु की तिथि जांचें, ठंडा रखें और पर्ण या मिट्टी उपयोग लेबल पढ़ें।',
          },
          oil: {
            bestFor: 'अच्छी नमी वाले पौधों पर हल्के शुरुआती सतही धब्बों के संपर्क नियंत्रण के लिए।',
            when: 'सुबह या शाम के ठंडे समय में; तेज धूप या पानी की कमी में छिड़काव न करें।',
            watchOut: 'गंधक छिड़काव के तुरंत बाद तेल कभी न डालें; पैक लेबल पर सुरक्षित अंतर देखें।',
          },
          bicarbonate: {
            bestFor: 'शुरुआती सफेद चूर्ण फफूंद धब्बों पर त्वरित सतही नियंत्रण के लिए।',
            when: 'सुबह या बादल छाए समय में समान छिड़काव करें; पैक मात्रा अपनाएं।',
            watchOut: 'तनाव वाले पौधों पर किनारे झुलसने से बचने हेतु पहले कुछ पत्तियों पर जांचें।',
          },
          general: {
            bestFor: 'नई उभरती स्वस्थ पत्तियों व कलियों पर कम जोखिम वाली निवारक सुरक्षा के लिए।',
            when: 'सुबह या शाम के ठंडे समय में; पैक पर लिखी सही मात्रा ही जांचें।',
            watchOut: 'पंजीकृत लेबल पर लिखी तापमान सीमा और फसल सुरक्षा सावधानियों का पालन करें।',
          },
        },
        bioScriptTitle: 'जैविक उपाय सवाल कॉपी करें',
        bioScriptTemplate: (flowerName, diseaseName, optionNames) =>
          `नमस्ते, मेरे ${flowerName} के पौधे में ${diseaseName} है। क्या आपके पास फसल-लेबल वाला जैविक फफूंदनाशी (जैसे ${optionNames}) उपलब्ध है? कृपया पैक की मात्रा और समाप्ति तिथि बताएं।`,
        step2ToStep3Hint:
          'आने वाले दिनों में नई कलियों को देखें — यदि नए दाग बढ़ते रहें, तो कदम 3 पर आगे बढ़ें।',
        step3OptionHeadingHome: 'घर के लिए सुरक्षित लेबल वाला स्प्रे मांगें',
        step3OptionHeadingFarm: 'फसल-पंजीकृत फफूंदनाशी उत्पाद मांगें',
        nurseryScriptHeading: 'नर्सरी में क्या पूछें',
        safeGlovesSubSimple: 'दस्ताने, मास्क और पूरी बाजू के कपड़े पहनें',
        safePackSubSimple: 'पैक मात्रा ही उपयोग करें; सूखने तक बच्चों व पालतू जानवरों को दूर रखें',
        watchSafetyVideosBtn: 'सुरक्षा वीडियो देखें',
      },
      overviewPortalsSub:
        'पंजीकृत उत्पाद, प्रतिबंधित सूची और आधिकारिक ICAR पुष्प सलाह यहाँ देखें:',
      defaultPortals: [
        {
          id: 'cibrc-major-uses',
          title: 'केंद्रीय कीटनाशक बोर्ड: प्रमुख उपयोग',
          description: 'फसल-वार स्वीकृत फफूंदनाशी और जैव-फफूंदनाशी की आधिकारिक सूची।',
          url: 'https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides',
        },
        {
          id: 'cibrc-registered-products',
          title: 'पंजीकृत एवं प्रतिबंधित उत्पाद सूची',
          description: 'पंजीकृत उत्पादों के साथ प्रतिबंधित और सीमित कीटनाशकों की आधिकारिक निर्देशिका।',
          url: 'https://ppqs.gov.in/divisions/cib-rc/registered-products',
        },
        {
          id: 'icar-dfr',
          title: 'ICAR पुष्प विज्ञान अनुसंधान निदेशालय, पुणे',
          description: 'राष्ट्रीय पुष्प खेती सलाह और फसल सुरक्षा प्रकाशन।',
          url: 'https://icardfr.in/',
        },
        {
          id: 'icar-iihr',
          title: 'ICAR भारतीय बागवानी अनुसंधान संस्थान, बेंगलुरु',
          description: 'बागवानी रोग पहचान, जैव-नियंत्रण और विस्तार बुलेटिन।',
          url: 'https://iihr.res.in/',
        },
      ],
      groups: {
        immediate_actions: '1. तत्काल किए जाने वाले कदम',
        infected_parts_management: '2. संक्रमित पौधों के भाग का प्रबंधन',
        cultural_practices: '3. कृषि और देखभाल अभ्यास',
        biological_options: '4. जैविक उपचार विकल्प',
        chemical_options: '5. रासायनिक उपचार विकल्प (लेबल आधारित)',
        application_instructions: 'छिड़काव और उपयोग के निर्देश',
        precautions: 'उपचार करते समय सावधानियाँ',
      },
    },
    prevention: {
      headerTitle: 'बचाव की नियमित आदतें',
      headerSubtitle:
        'इस समस्या को दोबारा आने या फैलने से रोकने के आसान दैनिक तरीके।',
      headerSubtitleHealthy:
        'पत्तियों, तनों और फूलों को स्वस्थ व मज़बूत बनाए रखने के आसान तरीके।',
      habitsCountBadge: (count) => `${count} आदतें`,
      trackChecklistBtn: 'कार्य चेकलिस्ट में ट्रैक करें',
      harvestHandlingTitle: 'कटाई और कटाई-उपरांत देखभाल',
      cadence: {
        watering: 'सिंचाई के समय',
        soil: 'क्यारी देखभाल',
        spacing: 'लगाते समय व दूरी',
        ventilation: 'हवा और धूप',
        hygiene: 'नियमित सफाई',
        inspection: 'नियमित जांच',
        harvest: 'कटाई के समय',
        extra: 'अतिरिक्त उपाय',
      },
      watering_practices: 'सिंचाई के तरीके',
      soil_management: 'मिट्टी प्रबंधन',
      plant_spacing: 'पौधों के बीच की दूरी',
      sunlight_and_ventilation: 'धूप और हवा का संचार',
      hygiene_and_sanitation: 'साफ-सफाई और स्वच्छता',
      regular_inspection: 'नियमित निरीक्षण',
      preventive_practices: 'रोकथाम के उपाय',
      backToTreatmentBtn: 'उपचार पर लौटें',
      openChecklistBtn: 'कार्य चेकलिस्ट खोलें',
      preventionNextAria: 'रोकथाम से आगे बढ़ें',
    },
    checklistHeading: 'किसान कार्य चेकलिस्ट',
    checklistSub:
      'सत्यापित उपचार एवं रोकथाम दिशानिर्देशों से तैयार। पूरे किए गए चरणों पर निशान लगाएँ।',
    routineChecklistHeading: 'नियमित देखभाल चेकलिस्ट',
    routineChecklistSub:
      'स्वस्थ पौधे के लिए व्यावहारिक दैनिक और साप्ताहिक देखभाल। पूरे किए गए चरणों पर निशान लगाएँ।',
    checklistProgress: (done, total) => `${done} / ${total} पूर्ण`,
    checklistFilters: {
      all: 'सभी',
      todo: 'बाकी',
      done: 'पूर्ण',
    },
    checklistGroupDoneBadge: 'पूर्ण',
    checklistMarkAll: 'सभी चुनें',
    checklistClearGroup: 'साफ करें',
    checklistReset: 'रीसेट',
    checklistResetPrompt: 'सभी चुने गए निशान हटाएँ?',
    checklistResetConfirm: 'हाँ, हटाएँ',
    checklistResetCancel: 'रद्द करें',
    checklistEmptyTodo: 'सभी कार्य पूरे हो गए!',
    checklistEmptyTodoSub: 'इस सूची के सभी चरण पूरे किए जा चुके हैं।',
    checklistEmptyDone: 'अभी कोई कार्य पूरा नहीं हुआ',
    checklistEmptyDoneSub: 'जैसे ही कोई कदम पूरा हो, उस पर सही का निशान लगाएँ।',
    checklistBackToPreventionBtn: 'रोकथाम पर लौटें',
    checklistNextAria: 'कार्य सूची से आगे बढ़ें',
    checklistBuckets: {
      immediate: 'तुरंत',
      today: 'आज',
      thisWeek: 'इस सप्ताह',
    },
    healthyChecklistBuckets: {
      immediate: 'दैनिक देखभाल',
      today: 'वातावरण और जांच',
      thisWeek: 'साप्ताहिक देखभाल',
    },
    checklistDemoNote:
      'डेमो मोड: चेकलिस्ट की प्रगति केवल आपके ब्राउज़र में सहेजी जाती है।',
    checklistSaveError: 'चेकलिस्ट की प्रगति सर्वर पर सहेजी नहीं जा सकी।',
    escalationHeading: 'विशेषज्ञ संपर्क, हेल्पलाइन और प्रमाणित स्रोत',
    escalationSubheading: 'तुरंत ध्यान देने वाले चेतावनी संकेत',
    watchOutHeading: 'सावधानी संकेत और सहायता',
    expertConsultLabel: 'कृषि विशेषज्ञ परामर्श',
    redFlags: [
      'जड़ क्षेत्र में नमी होने के बावजूद पत्तियों या फूलों के डंठल का अचानक मुरझाना।',
      'पौधे के मुकुट या मुख्य तनों पर मुलायम, काला या भूरा सड़न फैलना।',
      'कुछ ही दिनों में कई पौधों या क्यारियों में लक्षणों का तेजी से फैलना।',
      'साफ-सफाई और सिंचाई में सुधार के बाद भी स्थिति में सुधार न होना।',
    ],
    kvkAdvice:
      'अपने नजदीकी कृषि विज्ञान केंद्र या स्थानीय बागवानी अधिकारी से संपर्क करें और इस प्रिंटेड फ़्लोरीकेयर रिपोर्ट के साथ ताज़ा नमूना ले जाएँ।',
    kccTitle: 'किसान कॉल सेंटर (टोल-फ्री)',
    kccNumber: '1800-180-1551',
    kccHours: 'प्रतिदिन सुबह 6:00 – रात 10:00 · 22 स्थानीय भाषाएँ',
    urgentHelpLabel: 'तुरंत मदद चाहिए?',
    urgentHelpKcc: 'किसान कॉल सेंटर 1800-180-1551 · सुबह 6 – रात 10',
    viewRedFlagsSources: 'चेतावनी और स्रोत देखें',
    viewWatchOutSources: 'सावधानी संकेत और स्रोत देखें',
    referencesSubheading: 'सत्यापित संदर्भ स्रोत',
    missingRefPlaceholder:
      'इस प्रोफ़ाइल में अभी विशिष्ट संदर्भ नहीं जुड़ा है — कृपया कृषि विज्ञान केंद्र या कृषि विश्वविद्यालय विस्तार सेवा से स्थानीय प्रोटोकॉल सत्यापित करें।',
    printTitle: 'फ़्लोरीकेयर पादप स्वास्थ्य एवं रोग रिपोर्ट',
    printSubtitle: 'फ़्लोरीकेयर — एआई आधारित पादप स्वास्थ्य निगरानी मंच',
    printScanDate: 'स्कैन दिनांक और समय',
    printFlower: 'चयनित फूल',
    printLanguage: 'रिपोर्ट भाषा',
    printPreliminary: 'प्रारंभिक दृश्य मूल्यांकन',
    printVerifiedGuidance: 'सत्यापित रोग एवं प्रबंधन दिशानिर्देश',
    printCarePreventionHeading: 'देखभाल और रोकथाम दिशानिर्देश',
    printVisualObs: 'दृश्य निरीक्षण:',
    printImageMeta: (fmt, w, h) => `फोटो: ${fmt} · ${w}×${h} पिक्सेल`,
    printVisibleSymptoms: 'तस्वीर में दिखे लक्षण:',
    printSpread: 'फैलाव:',
    printCauses: 'कारण',
    printEngine: (source) => `विश्लेषण प्रणाली: ${source}`,
    printDisclaimer:
      'अस्वीकरण: यह रिपोर्ट प्रारंभिक दृश्य आकलन और सत्यापित कृषि संदर्भ मार्गदर्शन प्रदान करती है — यह प्रयोगशाला द्वारा पुष्ट निदान नहीं है। किसी भी रासायनिक उपचार से पहले उत्पाद लेबल पढ़ें और स्थानीय कृषि विज्ञान केंद्र या कृषि विशेषज्ञ से परामर्श करें।',
  },
  chat: {
    fabLabel: 'फ़्लोरीकेयर एआई से पूछें',
    fabAria: 'फ़्लोरीकेयर कृषि सहायक से पूछें',
    drawerAria: 'फ़्लोरीकेयर एआई पादप देखभाल सहायक',
    headerTitle: 'फ़्लोरीकेयर एआई सहायक',
    historyTooltip: 'पिछली बातचीत',
    backChatTooltip: 'बातचीत पर लौटें',
    newChatTooltip: 'नई बातचीत',
    closeTooltip: 'सहायक बंद करें',
    searchPlaceholder: 'फूल, रोग या विषय से पिछली बातचीत खोजें...',
    loadingHistory: 'सहेजी गई बातचीत लोड हो रही है...',
    emptyHistory: 'कोई सहेजी गई बातचीत नहीं मिली।',
    returnActiveChat: 'वर्तमान बातचीत पर लौटें',
    deleteTooltip: 'बातचीत हटाएँ',
    deleteAria: (title) => `${title} हटाएँ`,
    messagesCount: (count) => `${count} संदेश`,
    restoringChat: 'बातचीत पुनः लोड हो रही है...',
    welcomeHeading: (diseaseName, flowerName) =>
      `अपने ${flowerName} में ${diseaseName} के बारे में पूछें`,
    welcomeBody:
      'उत्तर फ़्लोरीकेयर के सत्यापित रोग डेटाबेस और आपके फोटो आकलन पर आधारित हैं। सटीक सलाह के लिए बताएँ कि आप गमले में उगाते हैं या पॉलीहाउस क्यारी में।',
    starterChips: [
      'मुख्य लक्षण समझाएँ',
      'तुरंत क्या कदम उठाएँ?',
      'इसे फैलने से कैसे रोकें?',
    ],
    inputPlaceholder: (diseaseName) =>
      `${diseaseName} की देखभाल, लक्षण या रोकथाम के बारे में पूछें...`,
    inputHint: 'भेजने के लिए एंटर दबाएँ · नई पंक्ति के लिए शिफ्ट+एंटर',
    sendBtn: 'भेजें',
    sendAria: 'संदेश भेजें',
    tooLongError: (max) => `कृपया प्रश्न ${max} अक्षरों से कम रखें।`,
    fallbackSendError: 'कृषि सहायक से संपर्क नहीं हो सका। कृपया पुनः प्रयास करें।',
    fallbackHistoryError: 'बातचीत का इतिहास लोड नहीं हो सका।',
    fallbackOpenError: 'यह बातचीत खोली नहीं जा सकी।',
    fallbackDeleteError: 'यह बातचीत हटाई नहीं जा सकी।',
  },
  apiErrors: {
    NO_IMAGE: 'जांच चलाने से पहले कृपया पौधे या पत्ती का फोटो अपलोड करें।',
    UNSUPPORTED_FORMAT:
      'असमर्थित फ़ाइल प्रारूप। कृपया जेपीजी, जेपीईजी, पीएनजी या वेबपी फोटो अपलोड करें।',
    CORRUPTED_IMAGE:
      'चुनी गई फ़ाइल खराब या अपठनीय प्रतीत होती है। कृपया साफ़ फोटो चुनें।',
    FILE_TOO_LARGE:
      'अपलोड किया गया फोटो 10 एमबी सीमा से अधिक है। कृपया छोटा फोटो अपलोड करें।',
    UNSUPPORTED_FLOWER:
      'यह फोटो गुलाब या जरबेरा से मेल नहीं खाता। फ़्लोरीकेयर केवल गुलाब और जरबेरा फसलों का समर्थन करता है।',
    FLOWER_MISMATCH: (detected, selected) =>
      detected && selected
        ? `यह फोटो ${detected} जैसा दिखता है, लेकिन आप अभी ${selected} मॉड्यूल में हैं। कृपया ${detected} चुनें या ${selected} का फोटो अपलोड करें।`
        : 'अपलोड किया गया फोटो चयनित फसल मॉड्यूल से अलग फूल का है।',
    NON_PLANT_IMAGE:
      'अपलोड किए गए फोटो में कोई पौधा, पत्ती या फूल नहीं दिख रहा है। कृपया पौधे का साफ़ फोटो अपलोड करें।',
    LOW_CONFIDENCE:
      'इस फोटो से रोग की स्पष्ट पहचान नहीं हो सकी। कृपया अधिक साफ़ और नज़दीकी फोटो अपलोड करें।',
    MODEL_NOT_LOADED:
      'सर्वर एपीआई कुंजी न होने के कारण लाइव एआई जांच अभी निष्क्रिय है।',
    RATE_LIMITED:
      'एआई सेवा की सीमा समाप्त हो गई है। कृपया कुछ देर प्रतीक्षा कर पुनः प्रयास करें।',
    rate_limited:
      'एआई सेवा की सीमा समाप्त हो गई है। कृपया कुछ देर प्रतीक्षा कर पुनः प्रयास करें।',
    AI_UNAVAILABLE:
      'एआई सेवा अभी अधिक व्यस्त है। कृपया थोड़ी देर बाद प्रयास करें।',
    ai_unavailable:
      'एआई सेवा अभी अधिक व्यस्त है। कृपया थोड़ी देर बाद प्रयास करें।',
    AI_TIMEOUT:
      'एआई जांच 25 सेकंड से अधिक समय लेने के कारण रुक गई। कृपया साफ़ फोटो से पुनः प्रयास करें।',
    REQUEST_TIMEOUT:
      'अनुरोध 35 सेकंड में पूरा नहीं हो सका। कृपया पुनः प्रयास करें।',
    timeout: 'अनुरोध का समय समाप्त हो गया। कृपया पुनः प्रयास करें।',
    INVALID_REQUEST: 'अनुरोध प्रारूप अस्वीकार किया गया। कृपया पुनः प्रयास करें।',
    invalid_request: 'अनुरोध प्रारूप अस्वीकार किया गया। कृपया पुनः प्रयास करें।',
    NETWORK_ERROR:
      'फ़्लोरीकेयर सर्वर से संपर्क नहीं हो सका। सुनिश्चित करें कि सर्वर चालू है और पुनः प्रयास करें।',
    network_error:
      'इंटरनेट या सेवा कनेक्शन विफल हो गया। अपना कनेक्शन जांचें और पुनः प्रयास करें।',
    MISSING_DISEASE_INFO:
      'इस परिणाम से मेल खाने वाला कोई सत्यापित रोग विवरण उपलब्ध नहीं है।',
    INVALID_RESPONSE:
      'सर्वर से अप्रत्याशित खाली उत्तर प्राप्त हुआ। कृपया पुनः प्रयास करें।',
    missing_key: 'सर्वर पर एपीआई कुंजी सेट नहीं की गई है।',
    ai_service_error:
      'एआई सेवा अभी उत्तर नहीं दे पा रही है। कृपया कुछ देर बाद प्रयास करें।',
    DATABASE_ERROR: 'सर्वर पर सहेजे गए डेटा तक पहुँचा नहीं जा सका।',
    SESSION_NOT_FOUND: 'चयनित बातचीत नहीं मिली।',
    INVALID_MESSAGE: 'भेजने से पहले कृपया अपना प्रश्न लिखें।',
    MESSAGE_TOO_LONG: 'संदेश बहुत लंबा है। कृपया अपना प्रश्न संक्षिप्त करें।',
    TRANSLATE_ERROR:
      'इस रिपोर्ट का अनुवाद अभी नहीं हो सका। सत्यापित मूल पाठ दिखाया जा रहा है।',
    CHAT_ERROR: 'फ़्लोरीकेयर सहायक से उत्तर प्राप्त नहीं हो सका।',
    CHAT_HISTORY_ERROR: 'सहेजी गई बातचीत लोड नहीं हो सकी।',
    DELETE_ERROR: 'यह बातचीत हटाई नहीं जा सकी।',
    CHECKLIST_LOAD_ERROR: 'चेकलिस्ट की प्रगति लोड नहीं हो सकी।',
    CHECKLIST_SAVE_ERROR: 'चेकलिस्ट की प्रगति सर्वर पर सहेजी नहीं जा सकी।',
    INFO_ERROR: 'रोग की जानकारी लोड नहीं हो सकी।',
    CATALOG_ERROR: 'इस फूल के समर्थित रोग लोड नहीं हो सके।',
    HEALTH_CHECK_FAILED: 'सर्वर स्वास्थ्य स्थिति सत्यापित नहीं हो सकी।',
    DEFAULT: 'कुछ त्रुटि हो गई है। कृपया पुनः प्रयास करें।',
  },
}
