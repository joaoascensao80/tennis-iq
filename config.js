/**
 * Configuracao do modo online (opcional).
 *
 * Deixar vazio mantem a aplicacao em modo local: os dados ficam apenas neste
 * navegador. Para sincronizar entre dispositivos, preencher com o Project URL
 * e a chave publica (publishable / anon) do projeto Supabase.
 *
 * A chave publica e visivel no codigo por desenho; a seguranca depende das
 * politicas RLS em supabase/schema.sql e da autenticacao. NUNCA colocar aqui
 * a service_role, uma secret key ou a palavra-passe.
 */
window.TENNIS_CONFIG = {
  url: '',
  key: '',
};
