import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { NgModule, provideBrowserGlobalErrorListeners } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BrowserModule } from '@angular/platform-browser';
import { App } from './app';
import { AppRoutingModule } from './app-routing-module';
import { apiInterceptor } from './core/api.interceptor';
import { AccentPickerComponent } from './shared/accent-picker.component';
import { ToastContainerComponent } from './shared/toast-container.component';

@NgModule({
  declarations: [App],
  // componentele din bara de sus sunt standalone: se importa aici; paginile se incarca lazy din rute
  imports: [BrowserModule, FormsModule, AppRoutingModule, ToastContainerComponent, AccentPickerComponent],
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([apiInterceptor])),
  ],
  bootstrap: [App],
})
export class AppModule {}
