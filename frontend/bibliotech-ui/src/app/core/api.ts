/** Adresa backend-ului Spring Boot. */
/** Adresa relativa: in dezvoltare o redirectioneaza proxy.conf.json spre :8090, in productie nginx spre backend (acelasi origin). */
export const API = '/api';

/** Url-ul unui fisier salvat in baza de date (coperta, avatar etc.). */
export function fileUrl(id: string | null | undefined): string | null {
  return id ? `${API}/files/${id}` : null;
}

/** Mesajul de eroare trimis de backend ({"message": "..."}) sau unul generic. */
export function errorMessage(err: any): string {
  if (err?.name === 'TimeoutError') {
    return 'Serverul nu a răspuns la timp. Verifică backend-ul și conexiunea la baza de date.';
  }
  if (err?.status === 0) {
    return 'Serverul nu răspunde. Verifică dacă backend-ul rulează.';
  }
  const body = err?.error;
  if (body?.errors) {
    return Object.values(body.errors).join(' ');
  }
  return body?.message ?? 'A apărut o eroare. Încearcă din nou.';
}
