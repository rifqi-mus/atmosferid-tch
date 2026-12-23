// Isi URL project dan publishable/anon key dari Supabase. Jangan pernah menaruh service_role di browser.
window.ATM_SUPABASE_URL = "https://erydceysvytnggkloiac.supabase.co";
window.ATM_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_izDvJLc59tt_47RiVgxp-A_2b_xqLzr";

window.portalDb = window.supabase && window.ATM_SUPABASE_URL && window.ATM_SUPABASE_PUBLISHABLE_KEY
  ? window.supabase.createClient(window.ATM_SUPABASE_URL, window.ATM_SUPABASE_PUBLISHABLE_KEY)
  : null;
