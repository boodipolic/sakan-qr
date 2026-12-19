import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Area, Property } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const ownerEmail = (import.meta.env.VITE_OWNER_EMAIL as string | undefined)?.trim().toLowerCase() || '';
export const supabaseEnabled = Boolean(supabaseUrl && publishableKey);
export const supabase: SupabaseClient | null = supabaseEnabled
  ? createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export type PropertyRow = {
  id: string;
  title: string;
  city: string;
  listing_type: 'rent' | 'sale';
  price: number | string;
  price_unit: string;
  bedrooms: number;
  bathrooms: number;
  area_sqm: number | string;
  description: string;
  image_url: string;
  gallery_urls: string[];
  featured: boolean;
  available: boolean;
};

export const fromPropertyRow = (row: PropertyRow): Property => ({
  id: row.id,
  title: row.title,
  city: row.city,
  type: row.listing_type,
  price: String(row.price),
  unit: row.price_unit,
  beds: row.bedrooms,
  baths: row.bathrooms,
  area: Number(row.area_sqm),
  description: row.description || '',
  image: row.image_url || '',
  gallery: row.gallery_urls || [],
  featured: row.featured,
  available: row.available,
});

export const toPropertyRow = (property: Property): PropertyRow => ({
  id: property.id,
  title: property.title,
  city: property.city,
  listing_type: property.type,
  price: Number(property.price.replace(/,/g, '')) || 0,
  price_unit: property.type === 'sale' ? 'sale' : property.unit === 'day' ? 'day' : 'month',
  bedrooms: property.beds,
  bathrooms: property.baths,
  area_sqm: property.area,
  description: property.description,
  image_url: property.image,
  gallery_urls: property.gallery,
  featured: property.featured || false,
  available: property.available,
});

export async function uploadPropertyImage(file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const extension = file.type === 'image/png' ? 'png' : file.type === 'image/avif' ? 'avif' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from('property-images').upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from('property-images').getPublicUrl(path).data.publicUrl;
}

export async function savePropertyToCloud(property: Property, imageFiles: File[]): Promise<Property> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const uploadedUrls = await Promise.all(imageFiles.map(uploadPropertyImage));
  const gallery = [...property.gallery.filter((url) => !url.startsWith('attachment:')), ...uploadedUrls];
  const next = { ...property, gallery, image: uploadedUrls[0] || (property.image.startsWith('attachment:') ? gallery[0] || '' : property.image) };
  const { data, error } = await supabase.from('properties').upsert(toPropertyRow(next)).select('*').single();
  if (error) throw error;
  return fromPropertyRow(data as PropertyRow);
}

export async function deletePropertyFromCloud(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('properties').delete().eq('id', id);
  if (error) throw error;
}

export async function saveAreaToCloud(area: Area, previousName?: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (previousName && previousName !== area.ar) {
    const { error: renameError } = await supabase.from('areas').update({ name_ar: area.ar, name_en: area.en }).eq('name_ar', previousName);
    if (renameError) throw renameError;
    const { error: propertiesError } = await supabase.from('properties').update({ city: area.ar }).eq('city', previousName);
    if (propertiesError) throw propertiesError;
    return;
  }
  const { error } = await supabase.from('areas').upsert({ name_ar: area.ar, name_en: area.en }, { onConflict: 'name_ar' });
  if (error) throw error;
}

export async function deleteAreaFromCloud(name: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error: propertiesError } = await supabase.from('properties').delete().eq('city', name);
  if (propertiesError) throw propertiesError;
  const { error } = await supabase.from('areas').delete().eq('name_ar', name);
  if (error) throw error;
}

export async function importLocalCatalog(properties: Property[], areas: Area[], media: Record<string, string>): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  for (const area of areas) await saveAreaToCloud(area);
  for (const property of properties) {
    const files: File[] = [];
    for (const reference of [...new Set([property.image, ...property.gallery])]) {
      if (!reference.startsWith('attachment:')) continue;
      const source = media[reference];
      if (!source) continue;
      const response = await fetch(source);
      const blob = await response.blob();
      files.push(new File([blob], `${property.title}-${files.length + 1}.webp`, { type: blob.type || 'image/webp' }));
    }
    await savePropertyToCloud(property, files);
  }
}

export async function fetchCloudCatalog(): Promise<{ properties: Property[]; areas: Area[] }> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const [{ data: properties, error: propertyError }, { data: areas, error: areaError }] = await Promise.all([
    supabase.from('properties').select('*').order('created_at', { ascending: false }),
    supabase.from('areas').select('name_ar,name_en').order('created_at', { ascending: true }),
  ]);
  if (propertyError) throw propertyError;
  if (areaError) throw areaError;
  return {
    properties: ((properties || []) as PropertyRow[]).map(fromPropertyRow),
    areas: (areas || []).map((area: { name_ar: string; name_en: string }) => ({ ar: area.name_ar, en: area.name_en })),
  };
}
