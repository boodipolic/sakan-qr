export type Property = { id: string; city: string; type: 'rent' | 'sale'; title: string; price: string; unit: string; beds: number; baths: number; area: number; description: string; image: string; gallery: string[]; featured?: boolean; available: boolean };
export type Area = { ar: string; en: string };
