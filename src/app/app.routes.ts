import { Routes } from '@angular/router';
import { TabRouteComponent } from './components/tab-route.component';

export const routes: Routes = [
  { path: '', component: TabRouteComponent, data: { tab: 'todo' } },
  { path: 'usd', component: TabRouteComponent, data: { tab: 'usd' } },
  { path: 'otros', component: TabRouteComponent, data: { tab: 'metales' } },
  { path: 'calculadora', component: TabRouteComponent, data: { tab: 'calculadora' } },
  { path: '**', redirectTo: '' },
];
