import { Injectable } from '@angular/core';

export interface KpiTile {
  id: string;
  label: string;
  value: string;
  deltaText: string;
  deltaType: 'up' | 'down' | 'neutral' | 'alert';
  subLabel: string;
  iconType: 'visitors' | 'occupancy' | 'peak' | 'alerts';
  sparkPoints: string; // SVG polyline points
}

export interface CameraOccupancy {
  code: string;
  name: string;
  zone: string;
  enterNum: number;
  exitNum: number;
  inStore: number;
  status: 'Online' | 'Busy' | 'Check';
}

export interface StoreZone {
  id: string;
  name: string;
  sub?: string;
  code?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vertical?: boolean;
  base?: number;
  trafficScore: number; // 0 - 100 or detected count
  visitors?: number;
  dwellMinutes?: number;
  cameraCover?: string;
  heatLevel?: 'low' | 'med' | 'high' | 'hot';
  actionHint?: string;
}

export interface QueueAlert {
  id: string;
  cameraName: string;
  zone: string;
  queueCount: number;
  threshold: number;
  timeAgo: string;
  severity: 'high' | 'medium' | 'normal';
}

export interface HourlyData {
  hour: string;
  enter: number;
  exit: number;
}

@Injectable({
  providedIn: 'root'
})
export class RetailDataService {

  // Helper to generate smooth SVG sparkline points
  private generateSpark(values: number[], w = 80, h = 30): string {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = (max - min) || 1;
    const step = w / (values.length - 1);
    return values
      .map((v, i) => `${(i * step).toFixed(1)},${(h - ((v - min) / range) * h).toFixed(1)}`)
      .join(' ');
  }

  getKpiTiles(): KpiTile[] {
    return [
      {
        id: 'visitors',
        label: 'Total Visitors Today',
        value: '1,284',
        deltaText: '+14.2%',
        deltaType: 'up',
        subLabel: 'vs. yesterday',
        iconType: 'visitors',
        sparkPoints: this.generateSpark([18, 45, 86, 140, 195, 218, 175, 132, 110, 95])
      },
      {
        id: 'occupancy',
        label: 'Current Occupancy',
        value: '142',
        deltaText: '47% of max cap',
        deltaType: 'neutral',
        subLabel: 'Safe limit: 240 (80%)',
        iconType: 'occupancy',
        sparkPoints: this.generateSpark([14, 33, 51, 65, 85, 142, 130, 115, 120, 142])
      },
      {
        id: 'peak',
        label: 'Peak Hour Today',
        value: '01:00 PM',
        deltaText: '218 visitors/hr',
        deltaType: 'up',
        subLabel: 'Quietest: 09:00 AM (24)',
        iconType: 'peak',
        sparkPoints: this.generateSpark([10, 25, 60, 120, 190, 218, 160, 90, 70, 50])
      },
      {
        id: 'alerts',
        label: 'Queue Alerts Today',
        value: '3',
        deltaText: '+1 vs yesterday',
        deltaType: 'alert',
        subLabel: 'threshold > 5 in line',
        iconType: 'alerts',
        sparkPoints: this.generateSpark([0, 0, 1, 0, 2, 3, 2, 1, 2, 3])
      }
    ];
  }

  getHourlyTraffic(): HourlyData[] {
    const list: HourlyData[] = [];
    // 24-hour distribution matching hourly footfall telemetry schema
    const pattern = [
      { enter: 7, exit: 6 },   // 00:00
      { enter: 7, exit: 5 },   // 01:00
      { enter: 9, exit: 8 },   // 02:00
      { enter: 8, exit: 6 },   // 03:00
      { enter: 8, exit: 6 },   // 04:00
      { enter: 4, exit: 4 },   // 05:00
      { enter: 4, exit: 4 },   // 06:00
      { enter: 7, exit: 7 },   // 07:00
      { enter: 10, exit: 6 },  // 08:00
      { enter: 8, exit: 6 },   // 09:00
      { enter: 12, exit: 9 },  // 10:00
      { enter: 15, exit: 14 }, // 11:00
      { enter: 23, exit: 23 }, // 12:00
      { enter: 26, exit: 24 }, // 13:00
      { enter: 29, exit: 28 }, // 14:00
      { enter: 28, exit: 27 }, // 15:00
      { enter: 27, exit: 26 }, // 16:00
      { enter: 26, exit: 25 }, // 17:00
      { enter: 22, exit: 22 }, // 18:00
      { enter: 24, exit: 22 }, // 19:00
      { enter: 16, exit: 15 }, // 20:00
      { enter: 16, exit: 14 }, // 21:00
      { enter: 7, exit: 7 },   // 22:00
      { enter: 9, exit: 6 }    // 23:00
    ];

    for (let h = 0; h < 24; h++) {
      const hourStr = String(h).padStart(2, '0') + ':00';
      list.push({
        hour: hourStr,
        enter: pattern[h].enter,
        exit: pattern[h].exit
      });
    }
    return list;
  }

  getCameraOccupancy(): CameraOccupancy[] {
    return [
      { code: 'CAM-01', name: 'Main Entrance (Z-01)', zone: 'Main Entrance Lobby', enterNum: 642, exitNum: 580, inStore: 62, status: 'Online' },
      { code: 'CAM-02', name: 'Promo Electronics (Z-02)', zone: 'Promo Electronics Aisle', enterNum: 184, exitNum: 152, inStore: 32, status: 'Online' },
      { code: 'CAM-03', name: 'Cashier Counters (Z-03)', zone: 'Payment Lines 1-3', enterNum: 228, exitNum: 210, inStore: 18, status: 'Busy' },
      { code: 'CAM-04', name: 'North Rear Exit (Z-04)', zone: 'Rear Exit Corridor', enterNum: 230, exitNum: 200, inStore: 30, status: 'Online' }
    ];
  }

  getStoreZones(): StoreZone[] {
    return [
      { 
        id: 'z-entry', 
        code: 'Z-01', 
        name: 'Main Entrance & Welcome Kiosk', 
        sub: 'Speed Gates & Self Check-in', 
        x: 390, y: 440, w: 220, h: 80, 
        base: 48, trafficScore: 82, visitors: 164, dwellMinutes: 1.2, 
        cameraCover: 'CAM-01', heatLevel: 'high',
        actionHint: 'Normal Inflow · Fast Flow'
      },
      { 
        id: 'z-5g', 
        code: 'Z-02', 
        name: '5G Devices & Mobile Showcase', 
        sub: 'Flagship Smartphone Pods', 
        x: 220, y: 305, w: 245, h: 105, 
        base: 36, trafficScore: 68, visitors: 136, dwellMinutes: 5.5, 
        cameraCover: 'CAM-01', heatLevel: 'med',
        actionHint: 'High Engagement · Demo Pods Active'
      },
      { 
        id: 'z-smarthome', 
        code: 'Z-03', 
        name: 'Smart Home & IoT Zone', 
        sub: 'Mesh WiFi & Connected Living', 
        x: 535, y: 305, w: 245, h: 105, 
        base: 28, trafficScore: 54, visitors: 108, dwellMinutes: 6.2, 
        cameraCover: 'CAM-02', heatLevel: 'med',
        actionHint: 'Steady Browsing · IoT Displays'
      },
      { 
        id: 'z-unifi', 
        code: 'Z-04', 
        name: 'Unifi & Fibre Advisory Lounge', 
        sub: 'High-Speed Broadband Consultation', 
        x: 50, y: 285, w: 140, h: 235, 
        base: 24, trafficScore: 46, visitors: 92, dwellMinutes: 8.4, 
        cameraCover: 'CAM-02', heatLevel: 'low',
        actionHint: 'Deep Consultation · Lounge Area'
      },
      { 
        id: 'z-kiosks', 
        code: 'Z-05', 
        name: 'Self-Service Bill Payment Kiosks', 
        sub: 'Express Bill & Top-up', 
        x: 220, y: 155, w: 195, h: 115, 
        base: 32, trafficScore: 58, visitors: 116, dwellMinutes: 2.1, 
        cameraCover: 'CAM-03', heatLevel: 'med',
        actionHint: 'Fast Turnover · 0 Queue'
      },
      { 
        id: 'z-service', 
        code: 'Z-06', 
        name: 'Customer Service Pods', 
        sub: 'Account & Plan Migration', 
        x: 440, y: 155, w: 205, h: 115, 
        base: 42, trafficScore: 74, visitors: 148, dwellMinutes: 9.8, 
        cameraCover: 'CAM-03', heatLevel: 'high',
        actionHint: 'High Staff Attention Needed'
      },
      { 
        id: 'z-cashier', 
        code: 'Z-07', 
        name: 'Cashier & POS Checkout', 
        sub: 'Payment Counters 1-3 Wrap', 
        x: 670, y: 155, w: 165, h: 115, 
        base: 56, trafficScore: 92, visitors: 184, dwellMinutes: 4.2, 
        cameraCover: 'CAM-03', heatLevel: 'hot',
        actionHint: 'Bottleneck (92%) · Open POS #3'
      },
      { 
        id: 'z-support', 
        code: 'Z-08', 
        name: 'Tech Support & Device Pickup', 
        sub: 'Warranty & Diagnostics Desk', 
        x: 860, y: 155, w: 110, h: 175, 
        base: 18, trafficScore: 38, visitors: 76, dwellMinutes: 7.0, 
        cameraCover: 'CAM-04', heatLevel: 'low',
        actionHint: 'Standard Flow · Order Fulfillment'
      },
      { 
        id: 'z-lounge', 
        code: 'Z-09', 
        name: 'Customer Lounge & Facilities', 
        sub: 'Restrooms & Executive Seating', 
        x: 50, y: 65, w: 140, h: 195, 
        base: 14, trafficScore: 24, visitors: 48, dwellMinutes: 3.5, 
        cameraCover: 'CAM-04', heatLevel: 'low',
        actionHint: 'Facilities Clean · Low Traffic'
      },
      { 
        id: 'z-exit', 
        code: 'Z-10', 
        name: 'North Exit Doors & Corridor', 
        sub: 'Secondary Egress Path', 
        x: 860, y: 355, w: 110, h: 165, 
        base: 22, trafficScore: 36, visitors: 72, dwellMinutes: 0.8, 
        cameraCover: 'CAM-04', heatLevel: 'low',
        actionHint: 'Clear Egress · 0 Obstructions'
      }
    ];
  }

  getQueueAlerts(): QueueAlert[] {
    return [
      {
        id: 'ALT-101',
        cameraName: 'CAM-03 (Cashier Counters)',
        zone: 'Lane 1 Express',
        queueCount: 7,
        threshold: 5,
        timeAgo: '2 min ago',
        severity: 'high'
      },
      {
        id: 'ALT-102',
        cameraName: 'CAM-03 (Cashier Counters)',
        zone: 'Lane 2 Bill Payment',
        queueCount: 6,
        threshold: 5,
        timeAgo: '8 min ago',
        severity: 'medium'
      },
      {
        id: 'ALT-103',
        cameraName: 'CAM-02 (Customer Service)',
        zone: 'Inquiry Kiosk',
        queueCount: 5,
        threshold: 4,
        timeAgo: '15 min ago',
        severity: 'medium'
      }
    ];
  }
}
