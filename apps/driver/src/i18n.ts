const en = {
  title: "Share location",
  loading: "Checking your link…",
  vehicle: "Vehicle",
  destination: "Going to",
  consent: "Your phone's location and battery level will be shared with the transporter for this trip only, while this page stays open. The transporter may show the truck on a live map to the load's customer, without your name or number.",
  until: "Link valid until",
  promise: "Only for this trip. This page stops sharing when you close it.",
  appOffer: "Have the Spark Driven app on this phone? Open it once: it keeps sharing after you close this page.",
  appOpen: "Continue in the app",
  appMissing: "The app did not open on this phone. Keep this page open instead.",
  appActive: "The app on your phone is sending the location. You can close this page.",
  start: "Start sharing",
  sharing: "Sharing location",
  keepOpen: "Keep this page open while you drive. Keep the phone on charge if you can.",
  lastSent: "Last sent",
  waiting: "waiting to send",
  accuracy: "GPS accuracy",
  resume: "Start again",
  finished: "Trip finished. Thank you!",
  expired: "This link has expired. Ask your dispatcher for a new one.",
  noLink: "This link is incomplete. Open it again from the message you received.",
  denied: "Location permission is off. Open your browser settings, allow location for this site, then tap Start again.",
  noGps: "This phone cannot share location from the browser.",
  offline: "No network — fixes are saved and will be sent automatically.",
  never: "not yet",
  justNow: "just now",
  minAgo: "min ago",
  lang: "हिंदी",
  theme: { light: "Light", dark: "Dark", system: "Auto" },
  themeLabel: "Theme",
};

type Strings = typeof en;

const hi: Strings = {
  title: "लोकेशन शेयर करें",
  loading: "आपका लिंक जाँचा जा रहा है…",
  vehicle: "गाड़ी",
  destination: "जा रहे हैं",
  consent: "इस यात्रा के लिए, जब तक यह पेज खुला है, आपके फ़ोन की लोकेशन और बैटरी का स्तर ट्रांसपोर्टर के साथ शेयर होगा। ट्रांसपोर्टर माल के ग्राहक को लाइव मैप पर ट्रक दिखा सकता है, आपके नाम या नंबर के बिना।",
  until: "लिंक मान्य है",
  promise: "सिर्फ़ इस यात्रा के लिए। बंद करने पर यह पेज शेयर करना रोक देता है।",
  appOffer: "इस फ़ोन में Spark Driven ऐप है? एक बार खोल दें: यह पेज बंद होने के बाद भी लोकेशन जाती रहेगी।",
  appOpen: "ऐप में जारी रखें",
  appMissing: "इस फ़ोन में ऐप नहीं खुला। यह पेज खुला रखें।",
  appActive: "आपके फ़ोन का ऐप लोकेशन भेज रहा है। आप यह पेज बंद कर सकते हैं।",
  start: "शेयर करना शुरू करें",
  sharing: "लोकेशन शेयर हो रही है",
  keepOpen: "यह पेज खुला रखें। फ़ोन चार्जिंग पर रखें तो बेहतर है।",
  lastSent: "आख़िरी बार भेजा",
  waiting: "भेजना बाकी",
  accuracy: "GPS सटीकता",
  resume: "फिर से शुरू करें",
  finished: "यात्रा पूरी हुई। धन्यवाद!",
  expired: "यह लिंक समाप्त हो गया है। डिस्पैचर से नया लिंक माँगें।",
  noLink: "यह लिंक अधूरा है। जो मैसेज मिला था, उससे दोबारा खोलें।",
  denied: "लोकेशन की अनुमति बंद है। ब्राउज़र सेटिंग में इस साइट को लोकेशन दें, फिर 'फिर से शुरू करें' दबाएँ।",
  noGps: "यह फ़ोन ब्राउज़र से लोकेशन नहीं भेज सकता।",
  offline: "नेटवर्क नहीं है — लोकेशन सेव है, नेटवर्क आते ही अपने-आप जाएगी।",
  never: "अभी नहीं",
  justNow: "अभी",
  minAgo: "मिनट पहले",
  lang: "English",
  theme: { light: "लाइट", dark: "डार्क", system: "ऑटो" },
  themeLabel: "थीम",
};

const LANG_KEY = "spark.lang";

export function initialLang(): "en" | "hi" {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === "en" || saved === "hi") return saved;
  return navigator.language.toLowerCase().startsWith("hi") ? "hi" : "en";
}

export function strings(lang: "en" | "hi"): Strings {
  localStorage.setItem(LANG_KEY, lang);
  return lang === "hi" ? hi : en;
}

export type { Strings };
