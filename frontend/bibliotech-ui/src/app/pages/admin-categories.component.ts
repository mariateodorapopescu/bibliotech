import { FormGuardDirective } from '../shared/form-guard.directive';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { errorMessage } from '../core/api';
import { AdminService } from '../core/admin.service';
import { Category } from '../core/models';
import { fileUrl } from '../core/api';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-admin-categories',
  imports: [FormGuardDirective, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h2 class="h4 mb-3">Categorii</h2>
    @if (error) { <div class="alert alert-danger" role="alert">{{ error }}</div> }
    <form btFormGuard class="row g-2 mb-4" (ngSubmit)="save()" #f="ngForm">
      <div class="col-md-4"><label class="form-label small" for="f-a-categories-name">Nume</label><input id="f-a-categories-name" class="form-control" name="name" [(ngModel)]="name" required /></div>
      <div class="col-md-5"><label class="form-label small" for="f-a-categories-description">Descriere (opțional)</label><input id="f-a-categories-description" class="form-control" name="description" [(ngModel)]="description" /></div>
      <div class="col-md-3 d-flex gap-2">
        <button class="btn btn-primary" type="submit">{{ editingId ? 'Salvează' : 'Adaugă' }}</button>
        @if (editingId) { <button class="btn btn-outline-secondary" type="button" (click)="cancel()">Anulează</button> }
      </div>
    </form>
    <table class="table align-middle">
      <thead><tr><th>Banner</th><th>Nume</th><th>Descriere</th><th class="text-end">Cărți</th><th></th></tr></thead>
      <tbody>
        @for (c of categories; track c.id) {
          <tr>
            <td style="width:150px">
              @if (c.bannerImageId) {
                <img [src]="url(c.bannerImageId)" alt="Banner" class="rounded border" style="width:130px;height:44px;object-fit:cover" />
              } @else {
                <div class="rounded border bg-light text-muted small d-flex align-items-center justify-content-center" style="width:130px;height:44px">Fără banner</div>
              }
            </td>
            <td>{{ c.name }}</td>
            <td class="text-muted">{{ c.description }}</td>
            <td class="text-end">{{ c.bookCount }}</td>
            <td class="text-end text-nowrap">
              <label class="btn btn-sm btn-outline-secondary me-1 mb-0">
                <i class="bi bi-image"></i> {{ c.bannerImageId ? 'Alt banner' : 'Banner' }}
                <input type="file" accept=".jpg,.jpeg,.png" hidden (change)="uploadBanner(c, $event)" />
              </label>
              @if (c.bannerImageId) {
                <button class="btn btn-sm btn-outline-danger me-1" (click)="removeBanner(c)" title="Șterge bannerul"><i class="bi bi-trash"></i></button>
              }
              <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(c)">Editează</button>
              <button class="btn btn-sm btn-outline-danger" (click)="remove(c)">Șterge</button>
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class AdminCategoriesComponent implements OnInit {
  categories: Category[] = [];
  name = '';
  description = '';
  editingId: number | null = null;
  error = '';

  constructor(private admin: AdminService) {}

  ngOnInit(): void { this.load(); }

  url(id: string | null): string | null { return fileUrl(id); }

  uploadBanner(c: Category, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) { return; }
    this.error = '';
    this.admin.uploadCategoryBanner(c.id, file).subscribe({
      next: () => { input.value = ''; this.load(); },
      error: err => { input.value = ''; this.error = errorMessage(err); },
    });
  }

  removeBanner(c: Category): void {
    if (!confirm(`Ștergi bannerul categoriei „${c.name}"?`)) { return; }
    this.error = '';
    this.admin.deleteCategoryBanner(c.id).subscribe({
      next: () => this.load(),
      error: err => (this.error = errorMessage(err)),
    });
  }

  load(): void {
    this.admin.categories().subscribe({
      next: c => (this.categories = c),
      error: err => (this.error = errorMessage(err)),
    });
  }

  edit(c: Category): void {
    this.editingId = c.id;
    this.name = c.name;
    this.description = c.description ?? '';
  }

  cancel(): void {
    this.editingId = null;
    this.name = '';
    this.description = '';
  }

  save(): void {
    this.error = '';
    const body = { name: this.name, description: this.description || null };
    const call = this.editingId ? this.admin.updateCategory(this.editingId, body) : this.admin.createCategory(body);
    call.subscribe({
      next: () => { this.cancel(); this.load(); },
      error: err => (this.error = errorMessage(err)),
    });
  }

  remove(c: Category): void {
    if (!confirm(`Ștergi categoria „${c.name}"?`)) { return; }
    this.error = '';
    this.admin.deleteCategory(c.id).subscribe({
      next: () => this.load(),
      error: err => (this.error = errorMessage(err)),
    });
  }
}
