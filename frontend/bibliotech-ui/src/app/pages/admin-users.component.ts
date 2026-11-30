import { FormGuardDirective } from '../shared/form-guard.directive';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { errorMessage } from '../core/api';
import { AdminService } from '../core/admin.service';
import { AdminUser, NewUser } from '../core/models';
import { generateStrongPassword, isStrong } from '../core/password-policy';
import { FormsModule } from '@angular/forms';
import { PasswordStrengthComponent } from '../shared/password-strength.component';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-admin-users',
  imports: [FormGuardDirective, FormsModule, PasswordStrengthComponent, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h2 class="h4 mb-0">Utilizatori</h2>
      <button class="btn btn-primary" (click)="adding = !adding; info = ''"><i class="bi bi-person-plus me-1"></i> Adaugă utilizator</button>
    </div>
    @if (info) { <div class="alert alert-success" role="status">{{ info }}</div> }
    @if (tempPassword) {
      <div class="alert alert-warning" role="alert">
        <div class="fw-semibold mb-1"><i class="bi bi-key me-1"></i>Parolă temporară pentru „{{ tempFor }}”</div>
        <code class="fs-5 user-select-all">{{ tempPassword }}</code>
        <div class="small mt-2">Comunic-o utilizatorului acum: nu se mai poate afișa a doua oară. Parola veche nu mai funcționează; utilizatorul o poate schimba din profil.</div>
        <button class="btn btn-sm btn-outline-secondary mt-2" (click)="tempPassword = ''">Am notat-o</button>
      </div>
    }

    @if (editing) {
      <div class="card shadow-sm mb-4"><div class="card-body">
        <h3 class="h6">Editează „{{ editing.username }}”</h3>
        <form btFormGuard (ngSubmit)="saveEdit()" class="row g-2">
          <div class="col-md-3"><label class="form-label small" for="f-a-users-efn">Prenume</label><input id="f-a-users-efn" class="form-control" name="efn" [(ngModel)]="edit.firstName" required></div>
          <div class="col-md-3"><label class="form-label small" for="f-a-users-eln">Nume</label><input id="f-a-users-eln" class="form-control" name="eln" [(ngModel)]="edit.lastName" required></div>
          <div class="col-md-3"><label class="form-label small" for="f-a-users-eem">Email</label><input spellcheck="false" id="f-a-users-eem" class="form-control" name="eem" type="email" [(ngModel)]="edit.email" required></div>
          <div class="col-md-3"><label class="form-label small" for="f-a-users-eph">Telefon</label><input id="f-a-users-eph" class="form-control" name="eph" [(ngModel)]="edit.phone" required></div>
          <div class="col-md-3">
            <select class="form-select" name="est" [(ngModel)]="edit.status">
              <option value="ACTIVE">Activ</option>
              <option value="INACTIVE">Inactiv</option>
            </select>
          </div>
          <div class="col-12">
            <button class="btn btn-primary btn-sm me-2" type="submit" [disabled]="saving">Salvează</button>
            <button class="btn btn-outline-secondary btn-sm" type="button" (click)="editing = null">Renunță</button>
          </div>
        </form>
      </div></div>
    }

    @if (adding) {
      <div class="card shadow-sm mb-4"><div class="card-body">
        <h3 class="h6">Utilizator nou</h3>
        <p class="text-muted small">Contul creat de administrator este activ imediat (identitatea se verifică la sediul bibliotecii),
          fără act de identitate și fără cod pe email. Comunică-i utilizatorului parola; o poate schimba din profil.</p>
        <form [btFormGuard]="!strong()" btFormGuardMessage="Verifică câmpurile marcate și cerințele parolei, apoi încearcă din nou." (ngSubmit)="create()" #f="ngForm" class="row g-2">
          <div class="col-md-6"><label class="form-label small">Prenume</label>
            <input class="form-control" name="firstName" [(ngModel)]="model.firstName" required maxlength="80" /></div>
          <div class="col-md-6"><label class="form-label small">Nume</label>
            <input class="form-control" name="lastName" [(ngModel)]="model.lastName" required maxlength="80" /></div>
          <div class="col-md-4"><label class="form-label small">Username</label>
            <input spellcheck="false" class="form-control" name="username" [(ngModel)]="model.username" required minlength="3" maxlength="50" pattern="[A-Za-z0-9._\\-]+" /></div>
          <div class="col-md-4"><label class="form-label small">Email</label>
            <input spellcheck="false" class="form-control" type="email" name="email" [(ngModel)]="model.email" required /></div>
          <div class="col-md-4"><label class="form-label small">Telefon</label>
            <input class="form-control" name="phone" [(ngModel)]="model.phone" required pattern="[0-9+ ()\\-]{6,20}" /></div>
          <div class="col-md-8"><label class="form-label small">Parolă</label>
            <div class="input-group">
              <input class="form-control" [type]="showPass ? 'text' : 'password'" name="password" [(ngModel)]="model.password" required maxlength="72" autocomplete="new-password" />
              <button class="btn btn-outline-secondary" type="button" (click)="showPass = !showPass"><i class="bi" [class.bi-eye]="!showPass" [class.bi-eye-slash]="showPass"></i></button>
              <button class="btn btn-outline-secondary" type="button" (click)="generate()">Generează</button>
            </div>
            <app-password-strength [password]="model.password" [hints]="[model.username, model.email]" /></div>
          <div class="col-12 d-flex gap-2 mt-2">
            <button class="btn btn-primary" type="submit" [disabled]="saving">{{ saving ? 'Se creează…' : 'Creează contul' }}</button>
            <button class="btn btn-outline-secondary" type="button" (click)="adding = false">Anulează</button>
          </div>
        </form>
      </div></div>
    }

    <div class="btn-group mb-3">
      @for (s of statuses; track s.value) {
        <button class="btn btn-outline-primary" [class.active]="status === s.value" (click)="setStatus(s.value)">{{ s.label }}</button>
      }
    </div>
    <div class="input-group mb-3" style="max-width: 28rem">
      <span class="input-group-text"><i class="bi bi-search"></i></span>
      <input aria-label="Caută după nume, username sau email" class="form-control" placeholder="Caută după nume, username sau email" [(ngModel)]="q" name="q" (keyup.enter)="search()" />
      <button class="btn btn-outline-primary" type="button" (click)="search()">Caută</button>
    </div>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
    @if (users.length === 0) {
      <p class="text-muted">Niciun utilizator în această listă.</p>
    } @else {
      <div class="table-responsive">
        <table class="table align-middle">
          <thead><tr><th>Utilizator</th><th>Email</th><th>Telefon</th><th>Adresă / bibliotecă</th><th>Înregistrat</th><th>Email confirmat</th><th></th></tr></thead>
          <tbody>
            @for (u of users; track u.id) {
              <tr>
                <td>{{ u.firstName }} {{ u.lastName }}<div class="text-muted small">{{ u.username }}</div></td>
                <td>{{ u.email }}</td>
                <td>{{ u.phone }}</td>
                <td class="small">
                  @if (u.role === 'LIBRARIAN') {
                    <span class="badge text-bg-secondary"><i class="bi bi-building"></i> {{ u.libraryName }}</span>
                  } @else {
                    {{ u.address || '—' }}
                    @if (u.homeLibraryName) { <div class="text-muted"><i class="bi bi-geo-alt"></i> {{ u.homeLibraryName }}</div> }
                  }
                </td>
                <td>{{ u.createdAt | date: 'dd.MM.yyyy HH:mm' }}</td>
                <td>{{ u.emailVerified ? 'Da' : 'Nu' }}</td>
                <td class="text-end text-nowrap">
                  @if (u.idDocumentId) {
                    <a class="btn btn-sm btn-outline-secondary me-1" [href]="docUrl(u.id)" target="_blank" rel="noopener">Act de identitate</a>
                  }
                  @if (u.status === 'ACTIVE') {
                    <button class="btn btn-sm btn-outline-warning" (click)="resetPassword(u)" title="Generează o parolă temporară"><i class="bi bi-key"></i> Resetează parola</button>
                  }
                  @if (u.status === 'INACTIVE') {
                    <button class="btn btn-sm btn-success" [disabled]="!u.emailVerified" (click)="activate(u)">Activează</button>
                  }
                  @if (u.status !== 'DELETED' && u.role !== 'ADMIN') {
                    <button class="btn btn-sm btn-outline-primary ms-1" (click)="startEdit(u)"><i class="bi bi-pencil"></i> Editează</button>
                    <button class="btn btn-sm btn-outline-danger ms-1" (click)="remove(u)"><i class="bi bi-trash"></i> Șterge</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (totalPages > 1) {
        <nav class="d-flex justify-content-between align-items-center">
          <span class="text-muted small">{{ total }} utilizatori · pagina {{ page + 1 }} din {{ totalPages }}</span>
          <div class="btn-group">
            <button class="btn btn-outline-primary btn-sm" [disabled]="page === 0" (click)="goTo(page - 1)">‹ Înapoi</button>
            <button class="btn btn-outline-primary btn-sm" [disabled]="page + 1 >= totalPages" (click)="goTo(page + 1)">Înainte ›</button>
          </div>
        </nav>
      }
    }
  `,
})
export class AdminUsersComponent implements OnInit {
  statuses = [
    { value: 'INACTIVE', label: 'În așteptare' },
    { value: 'ACTIVE', label: 'Activi' },
    { value: 'DELETED', label: 'Șterși' },
  ];
  status = 'INACTIVE';
  users: AdminUser[] = [];
  q = '';
  page = 0;
  total = 0;
  totalPages = 0;
  error = '';
  info = '';
  adding = false;
  saving = false;
  showPass = false;
  model: NewUser = this.emptyUser();

  private emptyUser(): NewUser {
    return { username: '', password: '', firstName: '', lastName: '', email: '', phone: '' };
  }

  generate(): void {
    this.model.password = generateStrongPassword(14);
    this.showPass = true;
  }

  strong(): boolean { return isStrong(this.model.password, [this.model.username, this.model.email]); }

  create(): void {
    this.error = ''; this.info = ''; this.saving = true;
    const body: NewUser = {
      ...this.model,
      username: this.model.username.trim(), email: this.model.email.trim(),
      firstName: this.model.firstName.trim(), lastName: this.model.lastName.trim(), phone: this.model.phone.trim(),
    };
    this.admin.createUser(body).subscribe({
      next: u => {
        this.saving = false; this.adding = false; this.showPass = false;
        this.info = `Contul „${u.username}” a fost creat și este activ.`;
        this.model = this.emptyUser();
        this.status = 'ACTIVE';
        this.load();
      },
      error: err => { this.saving = false; this.error = errorMessage(err); },
    });
  }

  constructor(private admin: AdminService) {}

  ngOnInit(): void { this.load(); }

  setStatus(s: string): void { this.status = s; this.page = 0; this.load(); }

  search(): void { this.page = 0; this.load(); }

  goTo(p: number): void { this.page = p; this.load(); }

  load(): void {
    this.error = '';
    this.admin.users(this.status, this.q.trim(), this.page).subscribe({
      next: r => { this.users = r.content; this.total = r.totalElements; this.totalPages = r.totalPages; },
      error: err => (this.error = errorMessage(err)),
    });
  }

  docUrl(id: number): string { return this.admin.idDocumentUrl(id); }

  tempPassword = '';
  tempFor = '';

  resetPassword(u: AdminUser): void {
    if (!confirm(`Resetezi parola utilizatorului „${u.username}”? Parola actuală nu va mai funcționa.`)) { return; }
    this.error = ''; this.info = '';
    this.admin.resetPassword(u.id).subscribe({
      next: r => { this.tempPassword = r.temporaryPassword; this.tempFor = u.username; },
      error: err => (this.error = errorMessage(err)),
    });
  }

  editing: AdminUser | null = null;
  edit = { firstName: '', lastName: '', email: '', phone: '', status: 'ACTIVE' };

  startEdit(u: AdminUser): void {
    this.editing = u;
    this.edit = { firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone, status: u.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE' };
  }

  saveEdit(): void {
    if (!this.editing) { return; }
    this.error = ''; this.info = ''; this.saving = true;
    this.admin.updateUser(this.editing.id, this.edit).subscribe({
      next: u => { this.saving = false; this.editing = null; this.info = `Contul „${u.username}” a fost actualizat.`; this.load(); },
      error: err => { this.saving = false; this.error = errorMessage(err); },
    });
  }

  remove(u: AdminUser): void {
    if (!confirm(`Ștergi contul „${u.username}”? Datele personale se anonimizează, istoricul împrumuturilor rămâne. Nu se poate anula.`)) { return; }
    this.error = ''; this.info = '';
    this.admin.deleteUser(u.id).subscribe({
      next: () => { this.info = `Contul „${u.username}” a fost șters.`; this.load(); },
      error: err => (this.error = errorMessage(err)),
    });
  }

  activate(u: AdminUser): void {
    this.admin.activate(u.id).subscribe({
      next: () => this.load(),
      error: err => (this.error = errorMessage(err)),
    });
  }
}
