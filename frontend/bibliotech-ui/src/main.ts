import { provideZoneChangeDetection } from '@angular/core';
import { platformBrowser } from '@angular/platform-browser';
import { AppModule } from './app/app-module';

// Din Angular 21 aplicatiile merg implicit fara zone.js. Proiectul foloseste zone.js,
// deci detectarea schimbarilor (redesenarea ecranului dupa raspunsurile HTTP) se activeaza aici.
platformBrowser()
  .bootstrapModule(AppModule, {
    applicationProviders: [provideZoneChangeDetection({ eventCoalescing: true })],
  })
  .catch(err => console.error(err));
