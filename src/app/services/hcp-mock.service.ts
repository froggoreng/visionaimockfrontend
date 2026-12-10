import { Injectable } from '@angular/core';

export interface HourlyTraffic {
  time: string; // ISO or 'HH:00'
  timeLabel: string;
  enterNum: number;
  exitNum: number;
}

export interface GateTraffic {
  gateId: string;
  gateName: string;
  cameraCode: string;
  enterNum: number;
  exitNum: number;
  percentage: number;
  status: 'Online' | 'Warning' | 'Offline';
}

export interface LiveCameraEvent {
  id: string;
  time: string;
  cameraName: string;
  direction: 'In' | 'Out';
  count: number;
  confidence: number;
}

export interface DashboardSummary {
  storeName: string;
  storeCode: string;
  maxCapacity: number;
  liveOccupancy: number;
  totalEnterToday: number;
  totalExitToday: number;
  peakHour: string;
  peakCount: number;
  vsYesterdayPercent: number;
}

@Injectable({
  providedIn: 'root'
})
export class HcpMockService {

  // Mock data structure aligned with Retail People-Counting Telemetry Schema
  getStoreSummary(): DashboardSummary {
    return {
      storeName: 'RetailVision Flagship Store',
      storeCode: 'SHP-KUL-001',
      maxCapacity: 350,
      liveOccupancy: 142,
      totalEnterToday: 1284,
      totalExitToday: 1142,
      peakHour: '01:00 PM - 02:00 PM',
      peakCount: 218,
      vsYesterdayPercent: 12.8
    };
  }

  // Hourly statistics aligned with POST /api/v1/analytics/hourly-footfall
  getHourlyTraffic(): HourlyTraffic[] {
    return [
      { time: '2026-11-16T08:00:00+08:00', timeLabel: '08:00', enterNum: 18, exitNum: 4 },
      { time: '2026-11-16T09:00:00+08:00', timeLabel: '09:00', enterNum: 45, exitNum: 12 },
      { time: '2026-11-16T10:00:00+08:00', timeLabel: '10:00', enterNum: 86, exitNum: 35 },
      { time: '2026-11-16T11:00:00+08:00', timeLabel: '11:00', enterNum: 140, exitNum: 75 },
      { time: '2026-11-16T12:00:00+08:00', timeLabel: '12:00', enterNum: 195, exitNum: 130 },
      { time: '2026-11-16T13:00:00+08:00', timeLabel: '13:00', enterNum: 218, exitNum: 165 },
      { time: '2026-11-16T14:00:00+08:00', timeLabel: '14:00', enterNum: 175, exitNum: 160 },
      { time: '2026-11-16T15:00:00+08:00', timeLabel: '15:00', enterNum: 132, exitNum: 145 },
      { time: '2026-11-16T16:00:00+08:00', timeLabel: '16:00', enterNum: 110, exitNum: 120 },
      { time: '2026-11-16T17:00:00+08:00', timeLabel: '17:00', enterNum: 95, exitNum: 110 },
      { time: '2026-11-16T18:00:00+08:00', timeLabel: '18:00', enterNum: 70, exitNum: 86 }
    ];
  }

  // Gates breakdown aligned with POST .../people/advance/resourceGroupList
  getGatesTraffic(): GateTraffic[] {
    return [
      {
        gateId: 'gate-01',
        gateName: 'Main Entrance (Pintu Utama)',
        cameraCode: 'CAM-PDC-01',
        enterNum: 642,
        exitNum: 580,
        percentage: 50,
        status: 'Online'
      },
      {
        gateId: 'gate-02',
        gateName: 'North Lobby Entrance',
        cameraCode: 'CAM-PDC-02',
        enterNum: 411,
        exitNum: 362,
        percentage: 32,
        status: 'Online'
      },
      {
        gateId: 'gate-03',
        gateName: 'Basement Parking Access',
        cameraCode: 'CAM-PDC-03',
        enterNum: 231,
        exitNum: 200,
        percentage: 18,
        status: 'Online'
      }
    ];
  }

  // Real-time camera event push simulation
  getRecentEvents(): LiveCameraEvent[] {
    return [
      { id: 'EVT-901', time: '12:28:45', cameraName: 'CAM-PDC-01 (Main)', direction: 'In', count: 2, confidence: 98 },
      { id: 'EVT-902', time: '12:27:12', cameraName: 'CAM-PDC-02 (North)', direction: 'Out', count: 1, confidence: 96 },
      { id: 'EVT-903', time: '12:26:04', cameraName: 'CAM-PDC-01 (Main)', direction: 'In', count: 1, confidence: 99 },
      { id: 'EVT-904', time: '12:24:50', cameraName: 'CAM-PDC-03 (Basement)', direction: 'In', count: 3, confidence: 95 },
      { id: 'EVT-905', time: '12:22:18', cameraName: 'CAM-PDC-02 (North)', direction: 'Out', count: 2, confidence: 97 }
    ];
  }
}
