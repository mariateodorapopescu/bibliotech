import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard, staffGuard } from './core/guards';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'books' },
  { path: 'login', loadComponent: () => import('./pages/login.component').then(m => m.LoginComponent), canActivate: [guestGuard] },
  { path: 'register', loadComponent: () => import('./pages/register.component').then(m => m.RegisterComponent), canActivate: [guestGuard] },
  { path: 'forgot-password', loadComponent: () => import('./pages/forgot-password.component').then(m => m.ForgotPasswordComponent), canActivate: [guestGuard] },
  { path: 'verify-email', loadComponent: () => import('./pages/verify-email.component').then(m => m.VerifyEmailComponent), canActivate: [guestGuard] },
  { path: 'books', loadComponent: () => import('./pages/book-list.component').then(m => m.BookListComponent) },
  { path: 'books/:id', loadComponent: () => import('./pages/book-detail.component').then(m => m.BookDetailComponent) },
  { path: 'books/:id/read', loadComponent: () => import('./pages/reader.component').then(m => m.ReaderComponent), canActivate: [authGuard] },
  { path: 'dashboard', loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent), canActivate: [authGuard] },
  { path: 'sheets', loadComponent: () => import('./pages/sheets.component').then(m => m.SheetsComponent), canActivate: [authGuard] },
  { path: 'categories', loadComponent: () => import('./pages/categories.component').then(m => m.CategoriesComponent) },
  { path: 'categories/:id', loadComponent: () => import('./pages/category-detail.component').then(m => m.CategoryDetailComponent) },
  { path: 'libraries', loadComponent: () => import('./pages/libraries.component').then(m => m.LibrariesComponent) },
  { path: 'admin/libraries', loadComponent: () => import('./pages/admin-libraries.component').then(m => m.AdminLibrariesComponent), canActivate: [adminGuard] },
  { path: 'admin/stock', loadComponent: () => import('./pages/admin-stock.component').then(m => m.AdminStockComponent), canActivate: [staffGuard] },
  { path: 'my-loans', loadComponent: () => import('./pages/my-loans.component').then(m => m.MyLoansComponent), canActivate: [authGuard] },
  { path: 'profile', loadComponent: () => import('./pages/profile.component').then(m => m.ProfileComponent), canActivate: [authGuard] },
  { path: 'admin/users', loadComponent: () => import('./pages/admin-users.component').then(m => m.AdminUsersComponent), canActivate: [staffGuard] },
  { path: 'admin/categories', loadComponent: () => import('./pages/admin-categories.component').then(m => m.AdminCategoriesComponent), canActivate: [adminGuard] },
  { path: 'admin/books', loadComponent: () => import('./pages/admin-books.component').then(m => m.AdminBooksComponent), canActivate: [adminGuard] },
  { path: 'admin/loans', loadComponent: () => import('./pages/admin-loans.component').then(m => m.AdminLoansComponent), canActivate: [staffGuard] },
  { path: 'admin/loans/new', loadComponent: () => import('./pages/admin-loan-new.component').then(m => m.AdminLoanNewComponent), canActivate: [staffGuard] },
  { path: 'admin/loans/:id/return', loadComponent: () => import('./pages/admin-loan-return.component').then(m => m.AdminLoanReturnComponent), canActivate: [staffGuard] },
  { path: 'admin/loans/:id/payment', loadComponent: () => import('./pages/admin-loan-payment.component').then(m => m.AdminLoanPaymentComponent), canActivate: [staffGuard] },
  { path: 'admin/requests', loadComponent: () => import('./pages/admin-requests.component').then(m => m.AdminRequestsComponent), canActivate: [staffGuard] },
  { path: 'admin/appointments', loadComponent: () => import('./pages/admin-appointments.component').then(m => m.AdminAppointmentsComponent), canActivate: [staffGuard] },
  { path: '**', redirectTo: 'books' },
];

@NgModule({
  // fiecare pagina e un fisier JS separat, descarcat doar cand intri pe ruta ei (lazy loading)
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
