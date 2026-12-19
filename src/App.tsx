import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, BedDouble, Check, ChevronLeft, ChevronRight, Heart, Home, KeyRound, Languages, MapPin, Maximize2, Menu, Moon, Plus, Search, SlidersHorizontal, Sparkles, Sun, Trash2, Pencil, MessageCircle, X } from 'lucide-react';
import mediaManifest from './media-manifest.json';
import { deleteAreaFromCloud, deletePropertyFromCloud, fetchCloudCatalog, importLocalCatalog, ownerEmail, saveAreaToCloud, savePropertyToCloud, supabase, supabaseEnabled } from './lib/supabase';
import type { Area, Property } from './types';

type Lang = 'en' | 'ar';
type Filter = 'all' | 'rent' | 'sale';
type GalleryImage = { source: string; key: string };
const defaultAreas: Area[] = [{ ar: 'الشيخ زايد', en: 'Sheikh Zayed' }, { ar: 'النيل', en: 'The Nile' }, { ar: 'مدينة نصر', en: 'Nasr City' }];
const imageFiles = Object.entries(mediaManifest).map(([path, url]) => ({ path, url }));
const MEDIA_DB = 'sakan-property-media';
const MEDIA_STORE = 'attachments';
function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(MEDIA_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(MEDIA_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function storeAttachment(key: string, blob: Blob): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(MEDIA_STORE, 'readwrite');
    transaction.objectStore(MEDIA_STORE).put(blob, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}
async function readAttachment(key: string): Promise<Blob | undefined> {
  const db = await openMediaDb();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction(MEDIA_STORE, 'readonly').objectStore(MEDIA_STORE).get(key);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob;
}
async function compressAttachment(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not process this image.')), 'image/webp', 0.82));
}
const seeds: Array<[string, string, string, string]> = [
  ['Q-Z-1', 'الشيخ زايد', 'rent', 'ايجار يومي - شهري'], ['Q-Z-2', 'الشيخ زايد', 'rent', 'ايجار يومي - شهري'], ['Q-Z-3', 'الشيخ زايد', 'rent', 'ايجار يومي - شهري'],
  ['Q-Z-1', 'الشيخ زايد', 'sale', 'بيع'], ['Q-Z-2', 'الشيخ زايد', 'sale', 'بيع'], ['Q-Z-3', 'الشيخ زايد', 'sale', 'بيع'],
  ['Q-N-1', 'النيل', 'rent', 'ايجار يومي - شهري'], ['Q-N-2', 'النيل', 'rent', 'ايجار يومي - شهري'], ['Q-N-3', 'النيل', 'rent', 'ايجار يومي - شهري'], ['Q-N-4', 'النيل', 'rent', 'ايجار يومي - شهري'], ['Q-N-5', 'النيل', 'rent', 'ايجار يومي - شهري'],
  ['Q-M-1', 'مدينة نصر', 'rent', 'ايجار يومي - شهري'], ['Q-M-2', 'مدينة نصر', 'rent', 'ايجار يومي - شهري'], ['Q-M-3', 'مدينة نصر', 'rent', 'ايجار يومي - شهري'], ['Q-M-4', 'مدينة نصر', 'rent', 'ايجار يومي - شهري'], ['Q-M-5', 'مدينة نصر', 'rent', 'ايجار يومي - شهري'],
  ['Q-M-1', 'مدينة نصر', 'sale', 'بيع'], ['Q-M-2', 'مدينة نصر', 'sale', 'بيع'], ['Q-M-3', 'مدينة نصر', 'sale', 'بيع'],
];
const cityEn: Record<string, string> = { 'الشيخ زايد': 'Sheikh Zayed', 'النيل': 'The Nile', 'مدينة نصر': 'Nasr City' };
const en = {
  eyebrow: 'A better kind of home search', headlineA: 'Find your place', headlineB: 'to belong.', intro: 'Thoughtfully selected homes and stays across Cairo. Good spaces, honest details, and a smoother way to move.', explore: 'Explore homes', owner: 'Owner access', search: 'Search by area or property ID', all: 'All homes', rent: 'For rent', sale: 'For sale', curated: 'THE COLLECTION', collection: 'Places with a little more feeling.', collectionSub: 'Real spaces. Real Cairo. Find the one that feels like yours.', viewAll: 'View all homes', perMonth: '/ month', perNight: '/ night', bedrooms: 'beds', area: 'sqm', details: 'View details', listing: 'Curated property', about: 'A home that feels like yours.', aboutText: 'Every listing is hand-picked to make finding your next place feel less like a search, and more like the beginning of something.', locations: 'A few of our favourite places', allCairo: 'Cairo, with room to breathe.', footer: 'Thoughtfully found. Happily lived.', login: 'Owner sign in', loginText: 'Manage your property collection.', username: 'Username', password: 'Password', signIn: 'Sign in', cancel: 'Cancel', wrong: 'That login did not match. Try again.', dashboard: 'Owner studio', manage: 'Manage your properties', add: 'Add a property', edit: 'Edit', remove: 'Remove', save: 'Save property', deleteConfirm: 'Remove this property from your collection?', logout: 'Sign out', propertyName: 'Property ID / name', city: 'Area', transaction: 'Listing type', price: 'Price (EGP)', description: 'Description', bedsField: 'Bedrooms', bathsField: 'Bathrooms', areaField: 'Area (sqm)', photo: 'Photo URL (optional)', empty: 'Nothing here yet. Try another filter.', contact: 'Ask about this home', close: 'Close', month: 'Monthly', day: 'Nightly', saleUnit: 'Total price', noPhoto: 'Your next place is waiting', language: 'العربية', menu: 'Menu', available: 'Available now', results: 'homes to explore', category: 'Find your kind of place', stat1: 'CURATED HOMES', stat2: 'CITY AREAS', stat3: 'YOURS TO DISCOVER', story: 'No endless scrolling. Just considered spaces, clear information, and a little help finding where life happens next.', neighborhood: 'IN THE NEIGHBOURHOOD', meet: 'Your next chapter starts here.', detailTag: 'A place to land', saveLabel: 'Save', searchLabel: 'Find a home', theme: 'Toggle appearance', toast: 'Property saved. Your collection is up to date.'
};
const ar: typeof en = {
  eyebrow: 'طريقة أفضل للعثور على منزلك', headlineA: 'اعثر على مكانك', headlineB: 'لتنتمي إليه.', intro: 'مجموعة مختارة بعناية من المنازل والإقامات في القاهرة. مساحات جميلة وتفاصيل واضحة وبداية أسهل.', explore: 'استكشف المنازل', owner: 'دخول المالك', search: 'ابحث بالمنطقة أو رقم العقار', all: 'كل العقارات', rent: 'للإيجار', sale: 'للبيع', curated: 'المجموعة المختارة', collection: 'أماكن تحمل إحساساً مختلفاً.', collectionSub: 'مساحات حقيقية في القاهرة. اعثر على المكان الذي يشبهك.', viewAll: 'عرض كل العقارات', perMonth: '/ شهرياً', perNight: '/ يومياً', bedrooms: 'غرف', area: 'م²', details: 'عرض التفاصيل', listing: 'عقار مختار', about: 'منزل تشعر أنه لك.', aboutText: 'نختار كل عقار بعناية ليصبح العثور على منزلك القادم أقل شبهاً بالبحث وأكثر شبهاً ببداية جديدة.', locations: 'بعض مناطقنا المفضلة', allCairo: 'القاهرة، بمساحة للتنفس.', footer: 'اختير بعناية. وعاش فيه بسعادة.', login: 'دخول المالك', loginText: 'أدر مجموعة عقاراتك.', username: 'اسم المستخدم', password: 'كلمة المرور', signIn: 'دخول', cancel: 'إلغاء', wrong: 'بيانات الدخول غير صحيحة. حاول مرة أخرى.', dashboard: 'استوديو المالك', manage: 'إدارة عقاراتك', add: 'إضافة عقار', edit: 'تعديل', remove: 'حذف', save: 'حفظ العقار', deleteConfirm: 'هل تريد إزالة هذا العقار من مجموعتك؟', logout: 'تسجيل الخروج', propertyName: 'رقم العقار / الاسم', city: 'المنطقة', transaction: 'نوع العرض', price: 'السعر (جنيه)', description: 'الوصف', bedsField: 'غرف النوم', bathsField: 'الحمامات', areaField: 'المساحة (م²)', photo: 'رابط الصورة (اختياري)', empty: 'لا توجد نتائج. جرّب تغيير التصفية.', contact: 'استفسر عن العقار', close: 'إغلاق', month: 'شهري', day: 'يومي', saleUnit: 'السعر الإجمالي', noPhoto: 'منزلك القادم بانتظارك', language: 'English', menu: 'القائمة', available: 'متاح الآن', results: 'عقار للاستكشاف', category: 'اعثر على المكان المناسب لك', stat1: 'عقارات مختارة', stat2: 'مناطق في المدينة', stat3: 'اكتشفها بنفسك', story: 'لا حاجة للتصفح بلا نهاية. مساحات مدروسة ومعلومات واضحة ومساعدة صغيرة للعثور على بداية جديدة.', neighborhood: 'في الحي', meet: 'فصل جديد يبدأ هنا.', detailTag: 'مكانك الجديد', saveLabel: 'حفظ', searchLabel: 'ابحث عن منزل', theme: 'تغيير المظهر', toast: 'تم حفظ العقار. مجموعتك محدثة.'
};
const tFor = (lang: Lang) => lang === 'ar' ? ar : en;
const filterLabels = {
  en: { area: 'Neighborhood', anyArea: 'All neighborhoods', minPrice: 'Min price', maxPrice: 'Max price', minBeds: 'Bedrooms', anyBeds: 'Any', minArea: 'Min area', clear: 'Clear filters', availability: 'Availability', anyStatus: 'Any status', unavailable: 'Unavailable', availableNow: 'Available now', previous: 'Previous photo', next: 'Next photo', fullscreen: 'View full screen', photoOf: 'of' },
  ar: { area: 'المنطقة', anyArea: 'كل المناطق', minPrice: 'أقل سعر', maxPrice: 'أعلى سعر', minBeds: 'غرف النوم', anyBeds: 'الكل', minArea: 'أقل مساحة', clear: 'مسح التصفية', availability: 'حالة العقار', anyStatus: 'الكل', unavailable: 'غير متاح', availableNow: 'متاح الآن', previous: 'الصورة السابقة', next: 'الصورة التالية', fullscreen: 'عرض بملء الشاشة', photoOf: 'من' },
} as const;
const firstImage = (id: string, city: string, type: string, legacy: string) => {
  const match = imageFiles.find((file) => file.path.includes(`/${city}/${legacy}/`) && (file.path.includes(`/${id}/`) || (city === 'مدينة نصر' && type === 'sale' && file.path.includes(`/${id} بيع/`))));
  return match?.url;
};
function makeSeed(): Property[] {
  return seeds.map(([id, city, type, legacy], index) => {
    const matching = imageFiles.filter((file) => file.path.includes(`/${city}/${legacy}/`) && (file.path.includes(`/${id}/`) || (city === 'مدينة نصر' && type === 'sale' && file.path.includes(`/${id} بيع/`))));
    const photo = matching[0]?.url;
    return { id: `${type}-${city}-${id}-${index}`, city, type: type as 'rent' | 'sale', title: id, price: type === 'sale' ? (index % 2 ? '3,850,000' : '5,200,000') : (index % 3 ? '18,000' : '1,800'), unit: type === 'sale' ? 'sale' : index % 3 ? 'month' : 'day', beds: 2 + (index % 3), baths: 1 + (index % 2), area: 95 + (index % 5) * 18, description: '', image: photo || '', gallery: matching.map((item) => item.url), featured: [1, 11, 16].includes(index), available: true };
  });
}
const formatPrice = (value: string, lang: Lang) => `${Number(value.replace(/,/g, '') || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} ${lang === 'ar' ? 'جنيه مصري' : 'EGP'}`;

export default function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('sakan-lang') as Lang) || 'ar');
  const [dark, setDark] = useState(() => localStorage.getItem('sakan-theme') !== 'light');
  const [areas, setAreas] = useState<Area[]>(() => {
    try { return JSON.parse(localStorage.getItem('sakan-areas') || 'null') || defaultAreas; } catch { return defaultAreas; }
  });
  const [properties, setProperties] = useState<Property[]>(() => { try { const saved = localStorage.getItem('sakan-properties'); return saved ? JSON.parse(saved) as Property[] : makeSeed(); } catch { return makeSeed(); } });
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [minimumPrice, setMinimumPrice] = useState('');
  const [maximumPrice, setMaximumPrice] = useState('');
  const [minimumBedrooms, setMinimumBedrooms] = useState('');
  const [minimumArea, setMinimumArea] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'unavailable'>('all');
  const [loginOpen, setLoginOpen] = useState(false);
  const [owner, setOwner] = useState(false);
  const [cloudReady, setCloudReady] = useState(!supabaseEnabled);
  const [cloudNotice, setCloudNotice] = useState('');
  const [cloudRetry, setCloudRetry] = useState(0);
  const [mediaReady, setMediaReady] = useState(false);
  const migrationAttempted = useRef(false);
  const [dashboard, setDashboard] = useState(false);
  const [active, setActive] = useState<Property | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [fullscreenGallery, setFullscreenGallery] = useState(false);
  const detailGalleryRef = useRef<HTMLDivElement>(null);
  const [editItem, setEditItem] = useState<Property | null | undefined>(undefined);
  const [areaEditor, setAreaEditor] = useState<Area | null | undefined>(undefined);
  const [areasOpen, setAreasOpen] = useState(false);
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const [selectedAttachments, setSelectedAttachments] = useState<File[]>([]);
  const [attachmentPreviews, setAttachmentPreviews] = useState<string[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [attachmentError, setAttachmentError] = useState('');
  const attachmentInput = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState(ownerEmail);
  const [password, setPassword] = useState('');
    const [error, setError] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [toast, setToast] = useState(false);
  const t = tFor(lang);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => { localStorage.setItem('sakan-properties', JSON.stringify(properties)); }, [properties]);
  useEffect(() => { localStorage.setItem('sakan-areas', JSON.stringify(areas)); }, [areas]);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    fetchCloudCatalog().then((catalog) => {
      if (!active) return;
      if (catalog.properties.length) {
        setProperties(catalog.properties);
        if (catalog.areas.length) setAreas(catalog.areas);
      }
      setCloudReady(true);
      setCloudNotice('');
    }).catch((cause: unknown) => {
      if (!active) return;
      console.error('Could not load SakanQR Supabase catalog', cause);
      setCloudNotice(lang === 'ar' ? 'قاعدة البيانات لم تُجهّز بعد. شغّل ملف إعداد Supabase الموجود في مجلد المشروع.' : 'Supabase is not set up yet. Run the setup SQL file in the project’s supabase folder.');
    });
    return () => { active = false; };
  }, [lang, cloudRetry]);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setOwner(data.session?.user.email?.toLowerCase() === ownerEmail);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setOwner(session?.user.email?.toLowerCase() === ownerEmail);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    setMediaReady(false);
    let cancelled = false;
    const urls: string[] = [];
    const keys = [...new Set(properties.flatMap((property) => [property.image, ...property.gallery]).filter((item) => item.startsWith('attachment:')))];
    Promise.all(keys.map(async (reference) => {
      try {
        const blob = await readAttachment(reference.slice('attachment:'.length));
        if (blob) return [reference, URL.createObjectURL(blob)] as const;
      } catch { /* Missing browser media is handled with the listing's no-photo fallback. */ }
        return null;
    })).then((entries) => {
      if (cancelled) { entries.forEach((entry) => { if (entry) URL.revokeObjectURL(entry[1]); }); return; }
      const next = Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => entry !== null));
      urls.push(...Object.values(next));
      setMediaUrls(next);
      setMediaReady(true);
    });
    return () => { cancelled = true; urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [properties]);
  useEffect(() => {
    if (!owner || !cloudReady || !mediaReady || !supabase || migrationAttempted.current) return;
    migrationAttempted.current = true;
    let cancelled = false;
    fetchCloudCatalog().then(async (catalog) => {
      if (catalog.properties.length || cancelled) return;
      const mergedAreas = [...catalog.areas, ...areas.filter((area) => !catalog.areas.some((savedArea) => savedArea.ar === area.ar))];
      await importLocalCatalog(properties, mergedAreas, mediaUrls);
      const imported = await fetchCloudCatalog();
      if (!cancelled) {
        setProperties(imported.properties);
        if (imported.areas.length) setAreas(imported.areas);
      }
    }).catch((cause: unknown) => {
      console.error('Could not import this browser’s catalog to Supabase', cause);
      if (!cancelled) setCloudNotice(lang === 'ar' ? 'تعذر نقل العقارات الحالية إلى قاعدة البيانات. تحقق من إعداد الجداول والتخزين.' : 'Could not migrate the existing listings. Check the Supabase table and storage setup.');
    });
    return () => { cancelled = true; };
  }, [owner, cloudReady, mediaReady, mediaUrls]);
  useEffect(() => { setSelectedAttachments([]); setAttachmentError(''); }, [editItem]);
  useEffect(() => {
    const urls = selectedAttachments.map((file) => URL.createObjectURL(file));
    setAttachmentPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [selectedAttachments]);
  useEffect(() => { localStorage.setItem('sakan-lang', lang); document.documentElement.lang = lang; document.documentElement.dir = dir; }, [lang, dir]);
  useEffect(() => { localStorage.setItem('sakan-theme', dark ? 'dark' : 'light'); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(false), 3000); return () => window.clearTimeout(timer); }, [toast]);
  useEffect(() => { setGalleryIndex(0); setFullscreenGallery(false); }, [active?.id]);
  useEffect(() => {
    if (!active) return;
    const handleGalleryKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setGalleryIndex((index) => (index + 1) % Math.max(activeGallery.length, 1));
      if (event.key === 'ArrowLeft') setGalleryIndex((index) => (index - 1 + Math.max(activeGallery.length, 1)) % Math.max(activeGallery.length, 1));
    };
    window.addEventListener('keydown', handleGalleryKey);
    return () => window.removeEventListener('keydown', handleGalleryKey);
  }, [active]);
  useEffect(() => {
    const syncFullscreen = () => setFullscreenGallery(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const areaName = (city: string) => areas.find((area) => area.ar === city)?.[lang] || (lang === 'ar' ? city : cityEn[city] || city);
  const activeGallery: GalleryImage[] = active ? [...new Set(active.gallery.length ? active.gallery : [active.image].filter(Boolean))].map((source) => ({ source, key: source })) : [];
  const filtered = useMemo(() => properties.filter((property) => {
    const area = areas.find((item) => item.ar === property.city);
    const searchable = `${property.title} ${property.city} ${area?.ar || ''} ${area?.en || cityEn[property.city] || ''}`.toLowerCase();
    const price = Number(property.price.replace(/,/g, '')) || 0;
    return (filter === 'all' || property.type === filter)
      && searchable.includes(search.trim().toLowerCase())
      && (!areaFilter || property.city === areaFilter)
      && (!minimumPrice || price >= Number(minimumPrice))
      && (!maximumPrice || price <= Number(maximumPrice))
      && (!minimumBedrooms || property.beds >= Number(minimumBedrooms))
        && (!minimumArea || property.area >= Number(minimumArea))
        && (availabilityFilter === 'all' || property.available === (availabilityFilter === 'available'));
      }), [properties, filter, search, areas, lang, areaFilter, minimumPrice, maximumPrice, minimumBedrooms, minimumArea, availabilityFilter]);
  const listingTitle = (property: Property) => `${property.title} · ${areaName(property.city)}`;
  const mediaSource = (reference: string) => reference.startsWith('attachment:') ? mediaUrls[reference] || '' : reference;
  const priceUnit = (property: Property) => property.type === 'sale' ? t.saleUnit : property.unit === 'day' ? t.perNight : t.perMonth;
  const scrollToListings = () => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
  const whatsappUrl = (property: Property) => {
    const message = lang === 'ar'
      ? `مرحباً، وصلت إليكم من إعلان الشقة ${property.title} وأرغب في معرفة المزيد من التفاصيل.`
      : `Hello, I came from apartment ${property.title} and would like more details.`;
    return `https://wa.me/966537177058?text=${encodeURIComponent(message)}`;
  };
  const handleAttachmentSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files || []);
    const valid = files.filter((file) => file.type.startsWith('image/'));
    const total = selectedAttachments.length + valid.length;
    if (files.length !== valid.length || total > 12) {
      setAttachmentError(lang === 'ar' ? 'اختر صوراً فقط، بحد أقصى ١٢ صورة للعقار.' : 'Choose images only, with a maximum of 12 photos per property.');
    } else {
      setAttachmentError('');
      setSelectedAttachments((current) => [...current, ...valid]);
    }
    event.currentTarget.value = '';
  };
  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) { setError(lang === 'ar' ? 'إعداد Supabase غير مكتمل.' : 'Supabase configuration is missing.'); return; }
    if (!cloudReady) { setError(cloudNotice || (lang === 'ar' ? 'قاعدة البيانات غير جاهزة بعد.' : 'The shared database is not ready yet.')); return; }
    const { error: authError } = await supabase.auth.signInWithPassword({ email: username.trim(), password });
    if (authError) { setError(t.wrong); return; }
    if (username.trim().toLowerCase() !== ownerEmail) {
      await supabase.auth.signOut();
      setError(t.wrong);
      return;
    }
    setOwner(true); setLoginOpen(false); setDashboard(true); setError(''); setPassword('');
  };
  const saveProperty = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const required = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-required="true"]'));
    const missing = required.filter((field) => !field.value.trim() || (field.name === 'price' && Number(field.value) <= 0)).map((field) => field.name);
    if (missing.length) {
      setInvalidFields(missing);
      const target = required.find((field) => missing.includes(field.name));
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.focus({ preventScroll: true });
      return;
    }
    setInvalidFields([]);
    setAttachmentError('');
    if (supabaseEnabled && !cloudReady) {
      setAttachmentError(lang === 'ar' ? 'قاعدة البيانات غير متاحة حالياً. لم يتم حفظ التعديلات.' : 'The shared database is unavailable. Changes were not saved.');
      return;
    }
    const data = new FormData(form);
    const id = String(data.get('id')).trim();
    const city = String(data.get('city') || areas[0]?.ar || 'مدينة نصر');
    const type = String(data.get('type') || 'rent') as 'rent' | 'sale';
    const image = String(data.get('image') || '');
    let uploaded: string[] = [];
    let cloudFiles: File[] = [];
    try {
      if (supabaseEnabled) {
        cloudFiles = await Promise.all(selectedAttachments.map(async (file, index) => {
          const blob = await compressAttachment(file);
          return new File([blob], `${id}-${index + 1}.webp`, { type: 'image/webp' });
        }));
      } else {
        uploaded = await Promise.all(selectedAttachments.map(async (file) => {
          const key = crypto.randomUUID();
          await storeAttachment(key, await compressAttachment(file));
          return `attachment:${key}`;
        }));
      }
    } catch {
      setAttachmentError(lang === 'ar' ? 'تعذر تجهيز الصور. حاول اختيار صور أصغر.' : 'Could not prepare the photos. Try choosing smaller images.');
      return;
    }
    const gallery = [...(editItem?.gallery || []), ...(image ? [image] : []), ...uploaded];
    const next: Property = { id: editItem?.id || `custom-${Date.now()}`, title: id, city, type, price: String(data.get('price')), unit: type === 'sale' ? 'sale' : String(data.get('unit') || 'month'), beds: Number(data.get('beds') || 0), baths: Number(data.get('baths') || 0), area: Number(data.get('area') || 0), description: String(data.get('description') || ''), image: uploaded[0] || image || editItem?.image || '', gallery, available: data.get('available') !== 'false' };
    try {
      const saved = supabaseEnabled ? await savePropertyToCloud(next, cloudFiles) : next;
      setProperties((items) => editItem ? items.map((item) => item.id === editItem.id ? saved : item) : [saved, ...items]);
    } catch (cause) {
      console.error('Could not save SakanQR property', cause);
      setAttachmentError(lang === 'ar' ? 'تعذر الحفظ في قاعدة البيانات. تحقق من اتصالك وصلاحيات المالك.' : 'Could not save to the shared database. Check your connection and owner permissions.');
      return;
    }
    setSelectedAttachments([]); setEditItem(undefined); setToast(true);
  };
  const saveArea = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = { ar: String(data.get('ar') || '').trim(), en: String(data.get('en') || '').trim() };
    if (!next.ar || !next.en) return;
    if (supabaseEnabled && !cloudReady) { setCloudNotice(lang === 'ar' ? 'قاعدة البيانات غير جاهزة؛ لم يتم حفظ المنطقة.' : 'The shared database is unavailable; this area was not saved.'); return; }
    try { if (supabaseEnabled) await saveAreaToCloud(next, areaEditor?.ar); }
    catch (cause) {
      console.error('Could not save SakanQR area', cause);
      setCloudNotice(lang === 'ar' ? 'تعذر حفظ المنطقة في قاعدة البيانات.' : 'Could not save the area to the shared database.');
      return;
    }
    setAreas((items) => areaEditor ? items.map((item) => item.ar === areaEditor.ar ? next : item) : [...items, next]);
    if (areaEditor && areaEditor.ar !== next.ar) setProperties((items) => items.map((item) => item.city === areaEditor.ar ? { ...item, city: next.ar } : item));
    setAreaEditor(undefined); setToast(true);
  };
  const removeArea = async (area: Area) => {
    const hasProperties = properties.some((property) => property.city === area.ar);
    const message = lang === 'ar' ? `سيتم حذف المنطقة وكل العقارات المرتبطة بها. هل تريد المتابعة؟` : `This will also remove all ${hasProperties ? 'properties in ' : ''}${areaName(area.ar)}. Continue?`;
    if (!window.confirm(message)) return;
    try { if (supabaseEnabled) await deleteAreaFromCloud(area.ar); }
    catch (cause) {
      console.error('Could not remove SakanQR area', cause);
      setCloudNotice(lang === 'ar' ? 'تعذر حذف المنطقة من قاعدة البيانات.' : 'Could not remove the area from the shared database.');
      return;
    }
    setAreas((items) => items.filter((item) => item.ar !== area.ar));
    setProperties((items) => items.filter((item) => item.city !== area.ar));
    if (areas.length === 1) setAreas([{ ar: 'مناطق أخرى', en: 'Other areas' }]);
  };
  const removeProperty = async (property: Property) => {
    if (!window.confirm(t.deleteConfirm)) return;
    try { if (supabaseEnabled) await deletePropertyFromCloud(property.id); }
    catch (cause) {
      console.error('Could not remove SakanQR property', cause);
      setCloudNotice(lang === 'ar' ? 'تعذر حذف العقار من قاعدة البيانات.' : 'Could not remove the listing from the shared database.');
      return;
    }
    setProperties((items) => items.filter((item) => item.id !== property.id));
  };
  const toggleFavorite = (id: string) => setFavorites((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
  const closeModals = () => { setLoginOpen(false); setActive(null); setEditItem(undefined); setAreaEditor(undefined); };

  return <div className="app-shell" dir={dir}>
    <header className="topbar"><a className="wordmark" href="#top" aria-label="SakanQR home"><span className="brand-mark"><Home size={17} strokeWidth={2.2} /></span><span>SakanQR<span className="brand-period">.</span></span></a><nav className={`main-nav ${mobileMenu ? 'nav-open' : ''}`}><a href="#collection" onClick={() => setMobileMenu(false)}>{t.explore}</a><a href="#story" onClick={() => setMobileMenu(false)}>{t.about}</a><a href="#locations" onClick={() => setMobileMenu(false)}>{t.locations}</a></nav><div className="nav-actions"><button className="icon-btn theme-toggle" onClick={() => setDark(!dark)} aria-label={t.theme}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button><button className="lang-btn" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}><Languages size={16} /><span>{t.language}</span></button>{owner ? <button className="owner-pill" onClick={() => setDashboard(true)}>{t.dashboard}<span className="owner-dot" /></button> : <button className="owner-link" onClick={() => setLoginOpen(true)}><KeyRound size={15} />{t.owner}</button>}<button className="icon-btn menu-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label={t.menu}>{mobileMenu ? <X size={20} /> : <Menu size={20} />}</button></div></header>
    {supabaseEnabled && (cloudNotice || cloudReady) && <div className={`cloud-status ${cloudNotice ? 'cloud-warning' : 'cloud-connected'}`} role="status"><span>{cloudNotice || (lang === 'ar' ? 'الموقع متصل بقاعدة البيانات المشتركة' : 'Connected to the shared SakanQR database')}</span>{cloudNotice && <button type="button" onClick={() => { migrationAttempted.current = false; setCloudReady(false); setCloudNotice(''); setCloudRetry((attempt) => attempt + 1); }}>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</button>}</div>}
    <main id="top">
      <section className="hero"><div className="hero-content"><div className="eyebrow"><span className="eyebrow-line" />{t.eyebrow}</div><h1>{t.headlineA}<br/><span>{t.headlineB}</span></h1><p className="hero-copy">{t.intro}</p><div className="hero-cta"><button className="button button-dark" onClick={scrollToListings}>{t.explore}<ArrowUpRight size={17}/></button><span className="hero-footnote"><Sparkles size={14}/>{t.available}</span></div></div><div className="hero-visual"><div className="hero-image" style={{ backgroundImage: `url("${imageFiles.find((file) => file.path.includes('Q-N-5'))?.url || imageFiles[0]?.url || 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85'}")` }} /><div className="hero-image-shade"/><div className="hero-caption"><span className="caption-kicker">{t.listing}</span><strong>Q-N-5 <span>·</span> {lang === 'ar' ? 'النيل' : 'The Nile'}</strong><span className="caption-meta"><MapPin size={13}/> {lang === 'ar' ? 'القاهرة، مصر' : 'Cairo, Egypt'}</span></div><div className="hero-index"><span>01</span><i/>03</div><div className="hero-stamp"><span>{lang === 'ar' ? 'مساحة لـ' : 'SPACE TO'}</span><strong>{lang === 'ar' ? 'تنتمي.' : 'be.'}</strong></div></div><div className="hero-scroll"><span>{lang === 'ar' ? 'مرر لاستكشاف المكان' : 'SCROLL TO EXPLORE'}</span><ArrowDown size={14}/></div></section>
      <section className="search-strip"><div className="search-intro"><span className="mini-label">{t.category}</span><strong>{t.allCairo}</strong></div><div className="search-control"><Search size={18}/><input aria-label={t.searchLabel} placeholder={t.search} value={search} onChange={(event) => { setSearch(event.target.value); document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }); }}/><button onClick={scrollToListings} aria-label={t.searchLabel}><ArrowUpRight size={18}/></button></div></section>
      <section className="stats-row"><div><strong>{properties.length}<span>+</span></strong><small>{t.stat1}</small></div><div><strong>{String(areas.length).padStart(2, '0')}</strong><small>{t.stat2}</small></div><div><strong>∞</strong><small>{t.stat3}</small></div><p>{t.story}</p></section>
      <section className="collection section-wrap" id="collection"><div className="section-heading"><div><span className="eyebrow"><span className="eyebrow-line"/>{t.curated}</span><h2>{t.collection}</h2><p>{t.collectionSub}</p></div><button className="text-link" onClick={() => { setFilter('all'); setSearch(''); setAreaFilter(''); setMinimumPrice(''); setMaximumPrice(''); setMinimumBedrooms(''); setMinimumArea(''); setAvailabilityFilter('all'); }}>{t.viewAll}<ArrowRight size={16}/></button></div><div className="listing-controls"><div className="filter-tabs">{(['all', 'rent', 'sale'] as Filter[]).map((value) => <button key={value} className={filter === value ? 'filter-active' : ''} onClick={() => setFilter(value)}>{t[value]}</button>)}</div><span className="result-count"><SlidersHorizontal size={14}/>{filtered.length} {t.results}</span></div><div className="advanced-filters" aria-label={lang === 'ar' ? 'تصفية العقارات' : 'Property filters'}><label><MapPin size={14}/><select aria-label={filterLabels[lang].area} value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)}><option value="">{filterLabels[lang].anyArea}</option>{areas.map((area) => <option value={area.ar} key={area.ar}>{areaName(area.ar)}</option>)}</select></label><label><span>{filterLabels[lang].minPrice}</span><input type="number" min="0" inputMode="numeric" placeholder="0" value={minimumPrice} onChange={(event) => setMinimumPrice(event.target.value)} aria-label={filterLabels[lang].minPrice}/></label><label><span>{filterLabels[lang].maxPrice}</span><input type="number" min="0" inputMode="numeric" placeholder="∞" value={maximumPrice} onChange={(event) => setMaximumPrice(event.target.value)} aria-label={filterLabels[lang].maxPrice}/></label><label><BedDouble size={14}/><select aria-label={filterLabels[lang].minBeds} value={minimumBedrooms} onChange={(event) => setMinimumBedrooms(event.target.value)}><option value="">{filterLabels[lang].anyBeds}</option>{[1,2,3,4,5].map((beds) => <option value={beds} key={beds}>{beds}+</option>)}</select></label><label><span>{filterLabels[lang].minArea}</span><input type="number" min="0" inputMode="numeric" placeholder={lang === 'ar' ? 'م²' : 'sqm'} value={minimumArea} onChange={(event) => setMinimumArea(event.target.value)} aria-label={filterLabels[lang].minArea}/></label><label><span>{filterLabels[lang].availability}</span><select aria-label={filterLabels[lang].availability} value={availabilityFilter} onChange={(event) => setAvailabilityFilter(event.target.value as 'all' | 'available' | 'unavailable')}><option value="all">{filterLabels[lang].anyStatus}</option><option value="available">{filterLabels[lang].availableNow}</option><option value="unavailable">{filterLabels[lang].unavailable}</option></select></label>{(areaFilter || minimumPrice || maximumPrice || minimumBedrooms || minimumArea || availabilityFilter !== 'all') && <button type="button" className="clear-filters" onClick={() => { setAreaFilter(''); setMinimumPrice(''); setMaximumPrice(''); setMinimumBedrooms(''); setMinimumArea(''); setAvailabilityFilter('all'); }}>{filterLabels[lang].clear}<X size={13}/></button>}</div><div className="property-grid">{filtered.slice(0, 9).map((property, index) => <article className={`property-card card-${index % 3}`} key={property.id} style={{ '--card-index': index } as React.CSSProperties}><div className="property-photo" role="button" tabIndex={0} onClick={() => setActive(property)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setActive(property); } }} style={mediaSource(property.image) ? { backgroundImage: `url("${mediaSource(property.image)}")` } : undefined} aria-label={t.details}>{!mediaSource(property.image) && <span className="no-image"><Home size={29}/>{t.noPhoto}</span>}<span className={`type-badge ${property.type === 'sale' ? 'sale-badge' : ''}`}>{property.type === 'sale' ? t.sale : property.unit === 'day' ? t.perNight : t.rent}</span><button className={`favorite-btn ${favorites.includes(property.id) ? 'is-favorite' : ''}`} onClick={(event) => { event.stopPropagation(); toggleFavorite(property.id); }} aria-label={t.saveLabel}><Heart size={17} fill={favorites.includes(property.id) ? 'currentColor' : 'none'}/></button>{property.gallery.length > 1 && <span className="photo-count">{property.gallery.length} <Sparkles size={11}/></span>}<span className={`availability-pill ${property.available ? 'is-available' : 'is-unavailable'}`}>{property.available ? filterLabels[lang].availableNow : filterLabels[lang].unavailable}</span></div><div className="property-info"><div className="property-heading"><div><h3>{listingTitle(property)}</h3><span className="property-location"><MapPin size={13}/>{areaName(property.city)}</span></div><button className="card-arrow" onClick={() => setActive(property)} aria-label={t.details}><ArrowUpRight size={16}/></button></div><div className="property-specs"><span><BedDouble size={15}/>{property.beds} {t.bedrooms}</span><span>{property.area} {t.area}</span></div><div className="property-price"><strong>{formatPrice(property.price, lang)}</strong><span>{priceUnit(property)}</span></div></div></article>)}</div>{filtered.length === 0 && <div className="empty-state"><Home size={29}/><p>{t.empty}</p></div>}</section>
      <section className="story-section" id="story"><div className="story-image" style={{ backgroundImage: `url("${imageFiles.find((file) => file.path.includes('Q-M-2'))?.url || imageFiles[0]?.url || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85'}")` }}><span className="story-image-note"><Sparkles size={14}/> {t.detailTag}</span></div><div className="story-copy"><span className="eyebrow"><span className="eyebrow-line"/>{t.neighborhood}</span><h2>{t.about}</h2><p>{t.aboutText}</p><button className="button button-outline" onClick={scrollToListings}>{t.explore}<ArrowUpRight size={17}/></button><div className="story-signature">S<span>.</span></div></div></section>
      <section className="locations section-wrap" id="locations"><div className="locations-head"><div><span className="eyebrow"><span className="eyebrow-line"/>{t.locations}</span><h2>{t.allCairo}</h2></div><span className="location-caption">30°02'40.8"N<br/>31°14'08.4"E</span></div><div className="location-cards">{areas.map((area, i) => <button className={`location-card location-${i % 3}`} key={area.ar} onClick={() => { setSearch(''); setFilter('all'); setAreaFilter(area.ar); setMinimumPrice(''); setMaximumPrice(''); setMinimumBedrooms(''); setMinimumArea(''); setAvailabilityFilter('all'); scrollToListings(); }}><span>{String(i + 1).padStart(2, '0')}</span><strong>{areaName(area.ar)}</strong><ArrowUpRight size={18}/></button>)}</div></section>
      <section className="closing-cta"><span className="eyebrow"><span className="eyebrow-line"/>{t.detailTag}</span><h2>{t.meet}</h2><button className="button button-light" onClick={scrollToListings}>{t.explore}<ArrowUpRight size={17}/></button><span className="closing-orbit orbit-one"/><span className="closing-orbit orbit-two"/></section>
    </main>
    <footer className="footer"><a className="wordmark" href="#top"><span className="brand-mark"><Home size={16}/></span><span>SakanQR<span className="brand-period">.</span></span></a><span>{t.footer}</span><span>© SAKANQR 2026</span></footer>

    {loginOpen && <div className="modal-backdrop" onClick={closeModals}><div className="auth-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={closeModals} aria-label={t.close}><X size={18}/></button><span className="modal-mark"><KeyRound size={21}/></span><span className="eyebrow"><span className="eyebrow-line"/>{t.owner}</span><h2>{t.login}</h2><p>{t.loginText}</p><form onSubmit={handleLogin}><label>{lang === 'ar' ? 'البريد الإلكتروني' : 'Email address'}<input type="email" autoFocus value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required/></label><label>{t.password}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required/></label>{error && <span className="form-error">{error}</span>}<button className="button button-dark form-submit" type="submit">{t.signIn}<ArrowRight size={16}/></button></form><small className="demo-note">{lang === 'ar' ? 'استخدم حساب المالك الذي أُنشئ في لوحة Supabase.' : 'Use the owner account created in the Supabase dashboard.'}</small></div></div>}
    {active && <div className="modal-backdrop" onClick={closeModals}><div className={`detail-modal ${fullscreenGallery ? 'modal-fullscreen' : ''}`} onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={closeModals} aria-label={t.close}><X size={18}/></button><div className={`detail-media ${fullscreenGallery ? 'gallery-fullscreen' : ''}`} ref={detailGalleryRef}>{activeGallery[galleryIndex] ? (activeGallery[galleryIndex].source.toLowerCase().endsWith('.mp4') || activeGallery[galleryIndex].source.toLowerCase().endsWith('.mov') ? <video src={mediaSource(activeGallery[galleryIndex].source)} controls /> : <img className="gallery-main-image" src={mediaSource(activeGallery[galleryIndex].source)} alt={`${active.title} ${galleryIndex + 1}`}/>) : <div className="no-image"><Home size={34}/>{t.noPhoto}</div>}{activeGallery.length > 1 && <><div className="gallery-controls"><button type="button" aria-label={filterLabels[lang].previous} onClick={() => setGalleryIndex((index) => (index - 1 + activeGallery.length) % activeGallery.length)}><ChevronLeft size={20}/></button><span>{galleryIndex + 1} {filterLabels[lang].photoOf} {activeGallery.length}</span><button type="button" aria-label={filterLabels[lang].next} onClick={() => setGalleryIndex((index) => (index + 1) % activeGallery.length)}><ChevronRight size={20}/></button></div><div className="gallery-strip">{activeGallery.map((image, index) => <button type="button" className={index === galleryIndex ? 'gallery-thumb-active' : ''} aria-label={`${filterLabels[lang].photoOf} ${index + 1}`} key={image.key} onClick={() => setGalleryIndex(index)}><img src={mediaSource(image.source)} alt={`${active.title} ${index + 1}`}/></button>)}</div></>}{activeGallery.length > 0 && <button type="button" className="gallery-fullscreen-button" aria-label={fullscreenGallery ? t.close : filterLabels[lang].fullscreen} onClick={async () => { if (!fullscreenGallery) { try { await detailGalleryRef.current?.requestFullscreen?.(); } catch { /* The in-app full-screen mode remains available as a fallback. */ } setFullscreenGallery(true); } else { try { if (document.fullscreenElement) await document.exitFullscreen?.(); } finally { setFullscreenGallery(false); } } }}><Maximize2 size={17}/></button>}</div><div className="detail-content"><span className="eyebrow"><span className="eyebrow-line"/>{t.listing}</span><h2>{listingTitle(active)}</h2><span className="property-location"><MapPin size={14}/>{lang === 'ar' ? active.city : cityEn[active.city]}</span><div className="detail-price"><strong>{formatPrice(active.price, lang)}</strong><span>{priceUnit(active)}</span></div><div className="detail-specs"><span><BedDouble size={17}/>{active.beds} {t.bedrooms}</span><span>{active.baths} {t.bathsField}</span><span>{active.area} {t.area}</span></div><p>{active.description || t.aboutText}</p><span className={`detail-availability ${active.available ? 'is-available' : 'is-unavailable'}`}>{active.available ? filterLabels[lang].availableNow : filterLabels[lang].unavailable}</span>{active.available ? <a className="button button-whatsapp form-submit" href={whatsappUrl(active)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/>{t.contact}<ArrowUpRight size={17}/></a> : <button className="button button-unavailable form-submit" type="button" disabled>{filterLabels[lang].unavailable}</button>}</div></div></div>}
    {dashboard && owner && <div className="dashboard-overlay"><header className="dashboard-top"><a className="wordmark" href="#top" onClick={() => setDashboard(false)}><span className="brand-mark"><Home size={16}/></span><span>SakanQR<span className="brand-period">.</span></span></a><div className="dashboard-top-right"><span className="owner-status"><i/> {lang === 'ar' ? 'وضع المالك' : 'OWNER MODE'}</span><button className="dashboard-area-toggle" onClick={() => setAreasOpen(!areasOpen)}><MapPin size={15}/>{areasOpen ? (lang === 'ar' ? 'إخفاء المناطق' : 'Hide areas') : (lang === 'ar' ? 'إدارة المناطق' : 'Manage areas')}</button><button className="icon-btn" onClick={async () => { await supabase?.auth.signOut(); setOwner(false); setDashboard(false); setAreasOpen(false); }}>{t.logout}<ArrowRight size={15}/></button><button className="icon-btn" onClick={() => { setDashboard(false); setAreasOpen(false); window.scrollTo({ top: 0 }); }} aria-label={t.close}><X size={20}/></button></div></header><main className="dashboard-main"><div className="dashboard-heading"><div><span className="eyebrow"><span className="eyebrow-line"/>{t.dashboard}</span><h1>{t.manage}</h1><p>{properties.length} {t.results}</p></div><button className="button button-dark" onClick={() => setEditItem(null)}><Plus size={17}/>{t.add}</button></div><div className="dashboard-list">{properties.map((property) => <article className="dashboard-item" key={property.id}><div className="dashboard-thumb" style={property.image ? { backgroundImage: `url("${mediaSource(property.image)}")` } : undefined}><Home size={18}/></div><div className="dashboard-item-name"><strong>{property.title}</strong><span>{lang === 'ar' ? property.city : cityEn[property.city]} · {property.type === 'rent' ? t.rent : t.sale}</span></div><div className="dashboard-item-price">{formatPrice(property.price, lang)}</div><button className="dashboard-action" onClick={() => setEditItem(property)}>{t.edit}</button><button className="dashboard-action remove-action" onClick={() => removeProperty(property)}>{t.remove}</button></article>)}</div></main></div>}
    {editItem !== undefined && owner && <div className="modal-backdrop form-backdrop" onClick={() => setEditItem(undefined)}><div className="property-form-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setEditItem(undefined)} aria-label={t.close}><X size={18}/></button><span className="eyebrow"><span className="eyebrow-line"/>{t.dashboard}</span><h2>{editItem ? t.edit : t.add}</h2><form onSubmit={saveProperty} className="property-form" noValidate onChange={(event) => { const name = (event.target as HTMLInputElement).name; setInvalidFields((items) => items.filter((item) => item !== name)); }}>
<label className={invalidFields.includes('id') ? 'invalid-field' : ''}>{t.propertyName} <b className="required-star">*</b><input name="id" data-required="true" defaultValue={editItem?.title || ''} placeholder="Q-Z-1" aria-invalid={invalidFields.includes('id')} /></label><div className="form-row"><label className={invalidFields.includes('city') ? 'invalid-field' : ''}>{t.city} <b className="required-star">*</b><select name="city" data-required="true" defaultValue={editItem?.city || areas[0]?.ar || ''} aria-invalid={invalidFields.includes('city')}>{areas.map((area) => <option value={area.ar} key={area.ar}>{areaName(area.ar)}</option>)}</select></label><label className={invalidFields.includes('transaction') ? 'invalid-field' : ''}>{t.transaction} <b className="required-star">*</b><select name="type" data-required="true" defaultValue={editItem?.type || 'rent'} aria-invalid={invalidFields.includes('transaction')}><option value="rent">{t.rent}</option><option value="sale">{t.sale}</option></select></label></div><div className="form-row"><label className={invalidFields.includes('price') ? 'invalid-field' : ''}>{t.price} <b className="required-star">*</b><input name="price" type="number" min="1" data-required="true" defaultValue={editItem?.price.replace(/,/g, '') || ''} aria-invalid={invalidFields.includes('price')} /></label><label>{t.areaField}<input name="area" type="number" min="0" defaultValue={editItem?.area || ''}/></label></div><div className="form-row"><label>{t.bedsField}<input name="beds" type="number" min="0" defaultValue={editItem?.beds || 2}/></label><label>{t.bathsField}<input name="baths" type="number" min="0" defaultValue={editItem?.baths || 1}/></label></div><label>{t.description}<textarea name="description" rows={3} defaultValue={editItem?.description || ''}/></label><label>{t.photo}<input name="image" type="url" placeholder="https://…" defaultValue={editItem?.image && !editItem.image.startsWith('/Files/') && !editItem.image.startsWith('attachment:') ? editItem.image : ''}/></label><div className="attachment-picker"><input ref={attachmentInput} className="attachment-input" type="file" accept="image/*" multiple onChange={handleAttachmentSelection} aria-label={lang === 'ar' ? 'اختيار صور من الجهاز' : 'Choose photos from your device'}/><button type="button" className="button button-attach" onClick={() => attachmentInput.current?.click()}><Plus size={17}/>{lang === 'ar' ? 'إضافة صور من الجهاز' : 'Add photos from device'}</button><span className="attachment-hint">{lang === 'ar' ? 'يفتح المعرض على الهاتف أو مستكشف الملفات على الكمبيوتر · حتى ١٢ صورة' : 'Opens your photo gallery on mobile or file explorer on desktop · up to 12 photos'}</span>{attachmentError && <span className="form-error">{attachmentError}</span>}<div className="attachment-thumbnails">{(editItem?.gallery || []).map((reference, index) => <div className="attachment-thumb" key={`${reference}-${index}`}><img src={mediaSource(reference)} alt={`${editItem?.title || ''} ${index + 1}`}/><span>{lang === 'ar' ? 'مضافة' : 'Saved'}</span></div>)}{attachmentPreviews.map((src, index) => <div className="attachment-thumb attachment-pending" key={`${src}-${index}`}><img src={src} alt={selectedAttachments[index]?.name || ''}/><button type="button" aria-label={lang === 'ar' ? 'إزالة الصورة' : 'Remove photo'} onClick={() => setSelectedAttachments((files) => files.filter((_, fileIndex) => fileIndex !== index))}><X size={14}/></button><span>{lang === 'ar' ? 'جديدة' : 'New'}</span></div>)}</div></div><label className="select-label">{lang === 'ar' ? 'نظام الإيجار' : 'Price frequency'}<select name="unit" defaultValue={editItem?.unit || 'month'}><option value="month">{t.month}</option><option value="day">{t.day}</option></select></label><label className="select-label">{lang === 'ar' ? 'حالة العقار' : 'Availability'}<select name="available" defaultValue={editItem?.available === false ? 'false' : 'true'}><option value="true">{filterLabels[lang].availableNow}</option><option value="false">{filterLabels[lang].unavailable}</option></select></label><button className="button button-dark form-submit" type="submit">{t.save}<Check size={17}/></button></form></div></div>}
    {dashboard && owner && <div className="dashboard-overlay"><header className="dashboard-top"><a className="wordmark" href="#top" onClick={() => setDashboard(false)}><span className="brand-mark"><Home size={16}/></span><span>SakanQR<span className="brand-period">.</span></span></a><div className="dashboard-top-right"><span className="owner-status"><i/> {lang === 'ar' ? 'وضع المالك' : 'OWNER MODE'}</span><button className="dashboard-area-toggle" onClick={() => setAreasOpen(!areasOpen)}><MapPin size={15}/>{areasOpen ? (lang === 'ar' ? 'إخفاء المناطق' : 'Hide areas') : (lang === 'ar' ? 'إدارة المناطق' : 'Manage areas')}</button><button className="icon-btn" onClick={async () => { await supabase?.auth.signOut(); setOwner(false); setDashboard(false); setAreasOpen(false); }}>{t.logout}<ArrowRight size={15}/></button><button className="icon-btn" onClick={() => { setDashboard(false); setAreasOpen(false); window.scrollTo({ top: 0 }); }} aria-label={t.close}><X size={20}/></button></div></header><main className="dashboard-main"><div className="dashboard-heading"><div><span className="eyebrow"><span className="eyebrow-line"/>{t.dashboard}</span><h1>{t.manage}</h1><p>{properties.length} {t.results}</p></div><button className="button button-dark" onClick={() => setEditItem(null)}><Plus size={17}/>{t.add}</button></div><div className="dashboard-list">{properties.map((property) => <article className="dashboard-item" key={property.id}><div className="dashboard-thumb" style={property.image ? { backgroundImage: `url("${mediaSource(property.image)}")` } : undefined}><Home size={18}/></div><div className="dashboard-item-name"><strong>{property.title}</strong><span>{lang === 'ar' ? property.city : cityEn[property.city]} · {property.type === 'rent' ? t.rent : t.sale}</span></div><div className="dashboard-item-price">{formatPrice(property.price, lang)}</div><button className="dashboard-action" onClick={() => setEditItem(property)}>{t.edit}</button><button className="dashboard-action remove-action" onClick={() => removeProperty(property)}>{t.remove}</button></article>)}</div></main></div>}
    {editItem !== undefined && owner && <div className="modal-backdrop form-backdrop" onClick={() => setEditItem(undefined)}><div className="property-form-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setEditItem(undefined)} aria-label={t.close}><X size={18}/></button><span className="eyebrow"><span className="eyebrow-line"/>{t.dashboard}</span><h2>{editItem ? t.edit : t.add}</h2><form onSubmit={saveProperty} className="property-form" noValidate onChange={(event) => { const name = (event.target as HTMLInputElement).name; setInvalidFields((items) => items.filter((item) => item !== name)); }}>
<label className={invalidFields.includes('id') ? 'invalid-field' : ''}>{t.propertyName} <b className="required-star">*</b><input name="id" data-required="true" defaultValue={editItem?.title || ''} placeholder="Q-Z-1" aria-invalid={invalidFields.includes('id')} /></label><div className="form-row"><label className={invalidFields.includes('city') ? 'invalid-field' : ''}>{t.city} <b className="required-star">*</b><select name="city" data-required="true" defaultValue={editItem?.city || areas[0]?.ar || ''} aria-invalid={invalidFields.includes('city')}>{areas.map((area) => <option value={area.ar} key={area.ar}>{areaName(area.ar)}</option>)}</select></label><label className={invalidFields.includes('transaction') ? 'invalid-field' : ''}>{t.transaction} <b className="required-star">*</b><select name="type" data-required="true" defaultValue={editItem?.type || 'rent'} aria-invalid={invalidFields.includes('transaction')}><option value="rent">{t.rent}</option><option value="sale">{t.sale}</option></select></label></div><div className="form-row"><label className={invalidFields.includes('price') ? 'invalid-field' : ''}>{t.price} <b className="required-star">*</b><input name="price" type="number" min="1" data-required="true" defaultValue={editItem?.price.replace(/,/g, '') || ''} aria-invalid={invalidFields.includes('price')} /></label><label>{t.areaField}<input name="area" type="number" min="0" defaultValue={editItem?.area || ''}/></label></div><div className="form-row"><label>{t.bedsField}<input name="beds" type="number" min="0" defaultValue={editItem?.beds || 2}/></label><label>{t.bathsField}<input name="baths" type="number" min="0" defaultValue={editItem?.baths || 1}/></label></div><label>{t.description}<textarea name="description" rows={3} defaultValue={editItem?.description || ''}/></label><label>{t.photo}<input name="image" type="url" placeholder="https://…" defaultValue={editItem?.image && !editItem.image.startsWith('/Files/') && !editItem.image.startsWith('attachment:') ? editItem.image : ''}/></label><div className="attachment-picker"><input ref={attachmentInput} className="attachment-input" type="file" accept="image/*" multiple onChange={handleAttachmentSelection} aria-label={lang === 'ar' ? 'اختيار صور من الجهاز' : 'Choose photos from your device'}/><button type="button" className="button button-attach" onClick={() => attachmentInput.current?.click()}><Plus size={17}/>{lang === 'ar' ? 'إضافة صور من الجهاز' : 'Add photos from device'}</button><span className="attachment-hint">{lang === 'ar' ? 'يفتح المعرض على الهاتف أو مستكشف الملفات على الكمبيوتر · حتى ١٢ صورة' : 'Opens your photo gallery on mobile or file explorer on desktop · up to 12 photos'}</span>{attachmentError && <span className="form-error">{attachmentError}</span>}<div className="attachment-thumbnails">{(editItem?.gallery || []).map((reference, index) => <div className="attachment-thumb" key={`${reference}-${index}`}><img src={mediaSource(reference)} alt={`${editItem?.title || ''} ${index + 1}`}/><span>{lang === 'ar' ? 'مضافة' : 'Saved'}</span></div>)}{attachmentPreviews.map((src, index) => <div className="attachment-thumb attachment-pending" key={`${src}-${index}`}><img src={src} alt={selectedAttachments[index]?.name || ''}/><button type="button" aria-label={lang === 'ar' ? 'إزالة الصورة' : 'Remove photo'} onClick={() => setSelectedAttachments((files) => files.filter((_, fileIndex) => fileIndex !== index))}><X size={14}/></button><span>{lang === 'ar' ? 'جديدة' : 'New'}</span></div>)}</div></div><label className="select-label">{lang === 'ar' ? 'نظام الإيجار' : 'Price frequency'}<select name="unit" defaultValue={editItem?.unit || 'month'}><option value="month">{t.month}</option><option value="day">{t.day}</option></select></label><label className="select-label">{lang === 'ar' ? 'حالة العقار' : 'Availability'}<select name="available" defaultValue={editItem?.available === false ? 'false' : 'true'}><option value="true">{filterLabels[lang].availableNow}</option><option value="false">{filterLabels[lang].unavailable}</option></select></label><button className="button button-dark form-submit" type="submit">{t.save}<Check size={17}/></button></form></div></div>}
  </div>;
}