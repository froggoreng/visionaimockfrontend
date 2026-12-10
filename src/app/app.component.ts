import { Component } from '@angular/core';
import { RetailDashboardComponent } from './components/retail-dashboard/retail-dashboard.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RetailDashboardComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'VisionAI Retail Monitoring Dashboard';
}
