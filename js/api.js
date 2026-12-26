import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

/* ---------- AUTH & ROLES ---------- */

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUpPharmacy(payload) {
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: payload.email,
    password: payload.password,
  });
  if (authError) throw authError;

  const user = authData.user;
  if (!user) throw new Error('No se pudo crear el usuario.');

  const { error: insertError } = await supabase.from('pharmacies').insert({
    owner_user_id: user.id,
    name: payload.name,
    tax_id: payload.tax_id,
    email: payload.email,
    whatsapp: payload.whatsapp,
    subtitle: payload.subtitle,
    state: payload.state,
    municipality: payload.municipality,
    parish: payload.parish,
    lat: payload.lat,
    lng: payload.lng,
    status: 'pending',
    plan_code: 'trial',
  });

  if (insertError) throw insertError;
  return authData;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function isMasterUser(userId) {
  if (!userId) return false;
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('role', 'master')
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

/* ---------- BANNERS ---------- */

export async function getBanners(onlyActive = true) {
  let query = supabase
    .from('banners')
    .select('*')
    .order('created_at', { ascending: false });
  if (onlyActive) query = query.eq('is_active', true);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function createBanner({ title, description, image_url = null }) {
  const { data, error } = await supabase
    .from('banners')
    .insert([
      {
        title,
        description: description || null,
        image_url: image_url || null,
        is_active: true,
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function toggleBanner(id, isActive) {
  const { error } = await supabase
    .from('banners')
    .update({ is_active: isActive })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteBanner(id) {
  const { error } = await supabase.from('banners').delete().eq('id', id);
  if (error) throw error;
}

/* ---------- PHARMACIES ---------- */

export async function getPublicPharmacies() {
  const { data, error } = await supabase
    .from('pharmacies')
    .select('*')
    .eq('status', 'active')
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function getAllPharmacies() {
  const { data, error } = await supabase
    .from('pharmacies')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getMyPharmacy(userId) {
  const { data, error } = await supabase
    .from('pharmacies')
    .select('*')
    .eq('owner_user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getPharmacyById(id) {
  const { data, error } = await supabase
    .from('pharmacies')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updatePharmacy(id, fields) {
  const { error } = await supabase
    .from('pharmacies')
    .update(fields)
    .eq('id', id);
  if (error) throw error;
}

export async function deletePharmacy(id) {
  const { error } = await supabase
    .from('pharmacies')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

/* ---------- PROMOTIONS & STORAGE ---------- */

export async function uploadPromotionImage(file, pharmacyId) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const fileName = `${pharmacyId}/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('promotions')
    .upload(fileName, file, { cacheControl: '3600', upsert: false });

  if (error) throw error;

  const { data } = supabase.storage
    .from('promotions')
    .getPublicUrl(fileName);

  return data.publicUrl;
}

export async function uploadBannerImage(file, userId) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const fileName = `banners/${userId}/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('promotions')
    .upload(fileName, file, { cacheControl: '3600', upsert: false });

  if (error) throw error;

  const { data } = supabase.storage
    .from('promotions')
    .getPublicUrl(fileName);

  return data.publicUrl;
}

export async function getPromotionsByPharmacy(pharmacyId) {
  const { data, error } = await supabase
    .from('promotions')
    .select('*')
    .eq('pharmacy_id', pharmacyId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createPromotion(payload) {
  const { error } = await supabase.from('promotions').insert(payload);
  if (error) throw error;
}

export async function deletePromotion(id) {
  const { error } = await supabase.from('promotions').delete().eq('id', id);
  if (error) throw error;
}
```[cite: 6]
