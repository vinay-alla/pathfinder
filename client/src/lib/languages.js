// Phrase banks for the Language Studio. Every language covers the same everyday/workplace
// phrases (MEANINGS), as [native script, pronunciation guide].
export const MEANINGS = [
  "Hello",
  "Thank you",
  "How are you?",
  "My name is Priya",
  "Nice to meet you",
  "I work in software",
  "Could you say that again, please?",
  "I don't understand",
  "What time is the meeting?",
  "Excuse me / Sorry",
  "See you tomorrow",
  "Please speak slowly",
];

export const LANGUAGES = [
  {
    id: "hi", name: "Hindi", native: "हिन्दी", voice: "hi-IN",
    phrases: [
      ["नमस्ते", "Namaste"], ["धन्यवाद", "Dhanyavaad"], ["आप कैसे हैं?", "Aap kaise hain?"], ["मेरा नाम प्रिया है", "Mera naam Priya hai"],
      ["आपसे मिलकर खुशी हुई", "Aapse milkar khushi hui"], ["मैं सॉफ़्टवेयर में काम करता हूँ", "Main software mein kaam karta hoon"],
      ["क्या आप फिर से कह सकते हैं?", "Kya aap phir se keh sakte hain?"], ["मुझे समझ नहीं आया", "Mujhe samajh nahin aaya"],
      ["मीटिंग कितने बजे है?", "Meeting kitne baje hai?"], ["माफ़ कीजिए", "Maaf kijiye"], ["कल मिलते हैं", "Kal milte hain"], ["कृपया धीरे बोलिए", "Kripya dheere boliye"],
    ],
  },
  {
    id: "te", name: "Telugu", native: "తెలుగు", voice: "te-IN",
    phrases: [
      ["నమస్కారం", "Namaskaram"], ["ధన్యవాదాలు", "Dhanyavaadalu"], ["మీరు ఎలా ఉన్నారు?", "Meeru ela unnaru?"], ["నా పేరు ప్రియ", "Naa peru Priya"],
      ["మిమ్మల్ని కలవడం సంతోషంగా ఉంది", "Mimmalni kalavadam santoshanga undi"], ["నేను సాఫ్ట్‌వేర్‌లో పని చేస్తాను", "Nenu software-lo pani chestaanu"],
      ["దయచేసి మళ్ళీ చెప్పగలరా?", "Dayachesi malli cheppagalara?"], ["నాకు అర్థం కాలేదు", "Naaku artham kaaledu"],
      ["మీటింగ్ ఎన్ని గంటలకు?", "Meeting enni gantalaku?"], ["క్షమించండి", "Kshaminchandi"], ["రేపు కలుద్దాం", "Repu kaluddaam"], ["దయచేసి నెమ్మదిగా మాట్లాడండి", "Dayachesi nemmadiga maatlaadandi"],
    ],
  },
  {
    id: "ta", name: "Tamil", native: "தமிழ்", voice: "ta-IN",
    phrases: [
      ["வணக்கம்", "Vanakkam"], ["நன்றி", "Nandri"], ["நீங்கள் எப்படி இருக்கிறீர்கள்?", "Neengal eppadi irukkireergal?"], ["என் பெயர் பிரியா", "En peyar Priya"],
      ["உங்களைச் சந்தித்ததில் மகிழ்ச்சி", "Ungalai sandhithathil magizhchi"], ["நான் மென்பொருள் துறையில் வேலை செய்கிறேன்", "Naan menporul thuraiyil velai seigiren"],
      ["தயவுசெய்து மீண்டும் சொல்லுங்கள்", "Thayavuseidhu meendum sollungal"], ["எனக்குப் புரியவில்லை", "Enakku puriyavillai"],
      ["கூட்டம் எத்தனை மணிக்கு?", "Koottam ethanai manikku?"], ["மன்னிக்கவும்", "Mannikkavum"], ["நாளை சந்திப்போம்", "Naalai sandhippom"], ["தயவுசெய்து மெதுவாகப் பேசுங்கள்", "Thayavuseidhu medhuvaaga pesungal"],
    ],
  },
  {
    id: "kn", name: "Kannada", native: "ಕನ್ನಡ", voice: "kn-IN",
    phrases: [
      ["ನಮಸ್ಕಾರ", "Namaskaara"], ["ಧನ್ಯವಾದಗಳು", "Dhanyavaadagalu"], ["ನೀವು ಹೇಗಿದ್ದೀರಿ?", "Neevu hegiddeeri?"], ["ನನ್ನ ಹೆಸರು ಪ್ರಿಯಾ", "Nanna hesaru Priya"],
      ["ನಿಮ್ಮನ್ನು ಭೇಟಿಯಾಗಿ ಸಂತೋಷವಾಯಿತು", "Nimmannu bhetiyaagi santoshavaayitu"], ["ನಾನು ಸಾಫ್ಟ್‌ವೇರ್‌ನಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತೇನೆ", "Naanu software-nalli kelasa maaduttene"],
      ["ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ", "Dayavittu mattomme heli"], ["ನನಗೆ ಅರ್ಥವಾಗಲಿಲ್ಲ", "Nanage arthavaagalilla"],
      ["ಮೀಟಿಂಗ್ ಎಷ್ಟು ಗಂಟೆಗೆ?", "Meeting eshtu gantege?"], ["ಕ್ಷಮಿಸಿ", "Kshamisi"], ["ನಾಳೆ ಭೇಟಿಯಾಗೋಣ", "Naale bhetiyaagona"], ["ದಯವಿಟ್ಟು ನಿಧಾನವಾಗಿ ಮಾತನಾಡಿ", "Dayavittu nidhaanavaagi maatanaadi"],
    ],
  },
  {
    id: "ml", name: "Malayalam", native: "മലയാളം", voice: "ml-IN",
    phrases: [
      ["നമസ്കാരം", "Namaskaaram"], ["നന്ദി", "Nandi"], ["സുഖമാണോ?", "Sukhamaano?"], ["എന്റെ പേര് പ്രിയ", "Ente peru Priya"],
      ["നിങ്ങളെ കണ്ടതിൽ സന്തോഷം", "Ningale kandathil santhosham"], ["ഞാൻ സോഫ്റ്റ്‌വെയർ മേഖലയിൽ ജോലി ചെയ്യുന്നു", "Njaan software mekhalayil joli cheyyunnu"],
      ["ദയവായി ഒന്നുകൂടി പറയാമോ?", "Dayavaayi onnukoodi parayaamo?"], ["എനിക്ക് മനസ്സിലായില്ല", "Enikku manassilaayilla"],
      ["മീറ്റിംഗ് എത്ര മണിക്കാണ്?", "Meeting ethra manikkaanu?"], ["ക്ഷമിക്കണം", "Kshamikkanam"], ["നാളെ കാണാം", "Naale kaanaam"], ["ദയവായി പതുക്കെ സംസാരിക്കൂ", "Dayavaayi pathukke samsaarikkoo"],
    ],
  },
  {
    id: "bn", name: "Bengali", native: "বাংলা", voice: "bn-IN",
    phrases: [
      ["নমস্কার", "Nomoshkar"], ["ধন্যবাদ", "Dhonnobad"], ["আপনি কেমন আছেন?", "Apni kemon achhen?"], ["আমার নাম প্রিয়া", "Amar naam Priya"],
      ["আপনার সাথে দেখা হয়ে ভালো লাগলো", "Apnar shathe dekha hoye bhalo laglo"], ["আমি সফটওয়্যারে কাজ করি", "Ami software-e kaaj kori"],
      ["আবার বলবেন, প্লিজ?", "Abar bolben, please?"], ["আমি বুঝতে পারিনি", "Ami bujhte parini"],
      ["মিটিং কটায়?", "Meeting kotay?"], ["মাফ করবেন", "Maaf korben"], ["কাল দেখা হবে", "Kaal dekha hobe"], ["একটু আস্তে বলুন", "Ektu aaste bolun"],
    ],
  },
  {
    id: "mr", name: "Marathi", native: "मराठी", voice: "mr-IN",
    phrases: [
      ["नमस्कार", "Namaskar"], ["धन्यवाद", "Dhanyavaad"], ["तुम्ही कसे आहात?", "Tumhi kase aahat?"], ["माझं नाव प्रिया आहे", "Maajha naav Priya aahe"],
      ["तुम्हाला भेटून आनंद झाला", "Tumhala bhetun aanand jhala"], ["मी सॉफ्टवेअरमध्ये काम करतो", "Mi software-madhye kaam karto"],
      ["कृपया पुन्हा सांगाल का?", "Krupaya punha saangaal ka?"], ["मला समजलं नाही", "Mala samajla nahi"],
      ["मीटिंग किती वाजता आहे?", "Meeting kiti vaajta aahe?"], ["माफ करा", "Maaf kara"], ["उद्या भेटू", "Udya bhetu"], ["कृपया हळू बोला", "Krupaya halu bola"],
    ],
  },
  {
    id: "fr", name: "French", native: "Français", voice: "fr-FR",
    phrases: [
      ["Bonjour", "bon-ZHOOR"], ["Merci", "mair-SEE"], ["Comment allez-vous ?", "ko-MAHN tah-lay VOO"], ["Je m'appelle Priya", "zhuh ma-PELL Priya"],
      ["C'est un plaisir de vous rencontrer", "say tun pleh-ZEER duh voo rahn-kon-TRAY"], ["Je travaille dans le logiciel", "zhuh tra-VAI dahn luh lo-zhee-SYEL"],
      ["Pouvez-vous répéter, s'il vous plaît ?", "poo-vay VOO ray-pay-TAY, seel voo PLEH"], ["Je ne comprends pas", "zhuh nuh kom-PRAHN pah"],
      ["À quelle heure est la réunion ?", "ah kel UR eh lah ray-oo-NYON"], ["Excusez-moi", "ex-kew-zay MWAH"], ["À demain", "ah duh-MAN"], ["Parlez plus lentement, s'il vous plaît", "par-LAY plew lahnt-MAHN, seel voo PLEH"],
    ],
  },
  {
    id: "de", name: "German", native: "Deutsch", voice: "de-DE",
    phrases: [
      ["Hallo", "HAH-loh"], ["Danke", "DAHN-kuh"], ["Wie geht es Ihnen?", "vee GAYT es EE-nen"], ["Ich heiße Priya", "ish HY-suh Priya"],
      ["Freut mich, Sie kennenzulernen", "FROYT mish, zee KEN-en-tsoo-lair-nen"], ["Ich arbeite in der Softwareentwicklung", "ish AR-by-tuh in dair software-ent-VIK-lung"],
      ["Können Sie das bitte wiederholen?", "KER-nen zee das BIT-uh vee-der-HOH-len"], ["Ich verstehe nicht", "ish fair-SHTAY-uh nisht"],
      ["Um wie viel Uhr ist das Meeting?", "oom vee feel OOR ist das MEE-ting"], ["Entschuldigung", "ent-SHOOL-dee-goong"], ["Bis morgen", "bis MOR-gen"], ["Bitte sprechen Sie langsamer", "BIT-uh SHPREH-shen zee LAHNG-zah-mer"],
    ],
  },
  {
    id: "es", name: "Spanish", native: "Español", voice: "es-ES",
    phrases: [
      ["Hola", "OH-lah"], ["Gracias", "GRAH-syahs"], ["¿Cómo está usted?", "KOH-moh es-TAH oos-TED"], ["Me llamo Priya", "meh YAH-moh Priya"],
      ["Mucho gusto", "MOO-choh GOOS-toh"], ["Trabajo en desarrollo de software", "trah-BAH-hoh en deh-sah-ROH-yoh deh software"],
      ["¿Puede repetirlo, por favor?", "PWEH-deh reh-peh-TEER-loh, por fah-VOR"], ["No entiendo", "noh en-TYEN-doh"],
      ["¿A qué hora es la reunión?", "ah keh OH-rah es lah reh-oo-NYON"], ["Disculpe", "dees-KOOL-peh"], ["Hasta mañana", "AHS-tah mah-NYAH-nah"], ["Hable más despacio, por favor", "AH-bleh mahs des-PAH-syoh, por fah-VOR"],
    ],
  },
  {
    id: "ja", name: "Japanese", native: "日本語", voice: "ja-JP",
    phrases: [
      ["こんにちは", "Konnichiwa"], ["ありがとうございます", "Arigatou gozaimasu"], ["お元気ですか？", "O-genki desu ka?"], ["私の名前はプリヤです", "Watashi no namae wa Puriya desu"],
      ["はじめまして", "Hajimemashite"], ["ソフトウェアの仕事をしています", "Sofutowea no shigoto o shite imasu"],
      ["もう一度言っていただけますか？", "Mou ichido itte itadakemasu ka?"], ["わかりません", "Wakarimasen"],
      ["会議は何時ですか？", "Kaigi wa nanji desu ka?"], ["すみません", "Sumimasen"], ["また明日", "Mata ashita"], ["ゆっくり話してください", "Yukkuri hanashite kudasai"],
    ],
  },
];

// Workplace English: phrases that sound professional in interviews, meetings and GDs
export const ENGLISH_WORKPLACE = {
  id: "en", name: "English (workplace)", native: "English", voice: "en-IN",
  items: [
    ["Could you elaborate on that?", "Ask for more detail politely"],
    ["Let me walk you through my approach.", "Start explaining a solution in an interview"],
    ["To build on what Ravi said…", "Add to someone's point in a group discussion"],
    ["I see your point, however…", "Disagree respectfully"],
    ["Let me take a moment to think about that.", "Buy time before answering"],
    ["Could you clarify the requirements?", "Check scope before solving a problem"],
    ["In my previous project, I was responsible for…", "Start a project story (STAR)"],
    ["The key trade-off here is…", "Show engineering judgement"],
    ["I'll follow up by end of day.", "Commit to a clear next step"],
    ["To summarise the discussion…", "Close a GD or meeting strongly"],
    ["I'm not sure, but here's how I'd find out.", "Handle a question you can't answer"],
    ["Thank you for your time today.", "End an interview politely"],
  ],
};

/** Every language as a list of { text, guide, meaning }. */
export function phrasesFor(id) {
  if (id === "en") return ENGLISH_WORKPLACE.items.map(([text, meaning]) => ({ text, guide: "", meaning }));
  const lang = LANGUAGES.find((l) => l.id === id);
  return lang.phrases.map(([text, guide], i) => ({ text, guide, meaning: MEANINGS[i] }));
}

export const ALL_LANGUAGES = [ENGLISH_WORKPLACE, ...LANGUAGES];
