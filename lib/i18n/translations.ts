export type LocaleCode = "en" | "es" | "fr" | "hi" | "ja";

export const LOCALES: Array<{ code: LocaleCode; label: string; flag: string }> = [
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "hi", label: "हिन्दी", flag: "🇮🇳" },
  { code: "ja", label: "日本語", flag: "🇯🇵" },
];

export const TRANSLATIONS: Record<
  LocaleCode,
  {
    explore: string;
    transport: string;
    split: string;
    team: string;
    share: string;
    save: string;
    saved: string;
    weather: string;
    offline: string;
    alerts: string;
    reoptimise: string;
    addActivity: string;
    myTrips: string;
    newTrip: string;
  }
> = {
  en: {
    explore: "Explore",
    transport: "Transport",
    split: "Split",
    team: "Team",
    share: "Share",
    save: "Save",
    saved: "Saved ✓",
    weather: "Weather",
    offline: "Offline",
    alerts: "Alerts",
    reoptimise: "Re-optimise route",
    addActivity: "Add activity",
    myTrips: "My trips",
    newTrip: "New trip",
  },
  es: {
    explore: "Explorar",
    transport: "Transporte",
    split: "Dividir",
    team: "Equipo",
    share: "Compartir",
    save: "Guardar",
    saved: "Guardado ✓",
    weather: "Clima",
    offline: "Sin conexión",
    alerts: "Alertas",
    reoptimise: "Reoptimizar ruta",
    addActivity: "Añadir actividad",
    myTrips: "Mis viajes",
    newTrip: "Nuevo viaje",
  },
  fr: {
    explore: "Explorer",
    transport: "Transport",
    split: "Partager frais",
    team: "Équipe",
    share: "Partager",
    save: "Enregistrer",
    saved: "Enregistré ✓",
    weather: "Météo",
    offline: "Hors ligne",
    alerts: "Alertes",
    reoptimise: "Réoptimiser",
    addActivity: "Ajouter activité",
    myTrips: "Mes voyages",
    newTrip: "Nouveau voyage",
  },
  hi: {
    explore: "खोजें",
    transport: "यातायात",
    split: "खर्च बाँटें",
    team: "टीम",
    share: "शेयर करें",
    save: "सेव करें",
    saved: "सेव हुआ ✓",
    weather: "मौसम",
    offline: "ऑफ़लाइन",
    alerts: "सूचनाएँ",
    reoptimise: "रूट सुधारें",
    addActivity: "गतिविधि जोड़ें",
    myTrips: "मेरी यात्राएँ",
    newTrip: "नई यात्रा",
  },
  ja: {
    explore: "探索",
    transport: "交通",
    split: "割り勘",
    team: "チーム",
    share: "共有",
    save: "保存",
    saved: "保存済 ✓",
    weather: "天気",
    offline: "オフライン",
    alerts: "通知",
    reoptimise: "ルート最適化",
    addActivity: "予定を追加",
    myTrips: "マイトリップ",
    newTrip: "新しい旅行",
  },
};
