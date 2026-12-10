import { Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { 
  RetailDataService, 
  KpiTile, 
  HourlyData, 
  CameraOccupancy, 
  StoreZone, 
  QueueAlert 
} from '../../services/retail-data.service';

Chart.register(...registerables);

@Component({
  selector: 'app-retail-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './retail-dashboard.component.html',
  styleUrl: './retail-dashboard.component.scss'
})
export class RetailDashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('hourlyCanvas') hourlyCanvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('chartContainer') chartContainerRef!: ElementRef<HTMLDivElement>;
  @ViewChild('thermalCanvas') thermalCanvasRef!: ElementRef<HTMLCanvasElement>;

  private hourlyChart: Chart | null = null;
  private resizeObserver: ResizeObserver | null = null;

  currentView: 'overview' | 'visitors' | 'occupancy' | 'alerts' | 'heatmap' | 'reports' | 'cameras' | 'forecast' = 'overview';
  selectedStore: string = 'all';
  selectedPeriod: string = 'today';
  currentTimeString: string = '';
  currentDateString: string = '';
  currentTimeHM: string = '';

  // Camera Video Wall Fleet State
  cameraWallLayout: '2x2' | 'focus' = '2x2';
  cameraFilter: 'all' | 'CAM-01' | 'CAM-02' | 'CAM-03' | 'CAM-04' = 'all';
  focusedFeedIndex: number = 0;
  wallZoomLevel: number = 1;
  isWallPaused: boolean = false;
  cameraWallTimeframe: 'live' | 'playback' = 'live';
  recentSnapshots: Array<{ code: string; zone: string; time: string; file: string }> = [];

  // Reports & Analytics State
  reportsDateFilter: 'today' | '7d' | '30d' = 'today';
  reportsActiveCamera: string = 'CAM-01';
  reportsSelectedDemographicTab: 'all' | 'gender' | 'age' | 'sentiment' = 'all';

  // Queue Alerts Center State
  alertThresholdMinutes: number = 3.0;
  queuePaxThreshold: number = 6;
  autoEscalatePos3: boolean = true;
  alertAuditLog: Array<{ time: string; title: string; detail: string; kind: 'critical' | 'warning' | 'info' | 'success' }> = [
    { time: '13:10', title: 'POS #3 placed on standby', detail: 'Lunch rush queue dropped below 2m average wait.', kind: 'info' },
    { time: '12:58', title: 'Peak crossline inflow reached', detail: '368 shoppers/2h logged across Main Entrance gate.', kind: 'warning' },
    { time: '12:42', title: 'Staff exclusion calibrated', detail: 'Uniform policy active across CAM-01–CAM-04 feeds.', kind: 'success' }
  ];

  // Footfall Forecast & Staffing State
  forecastHorizon: 'today' | '7d' | 'weekend' = 'today';
  selectedForecastIdx: number = 2;

  // Slide-Over Drawer Config State
  drawerThresholdCap: number = 45;
  searchInputFocused: boolean = false;

  // Real Simulated edge AI event logs from camera CAM-01
  edgeAiEvents = [
    { time: '16:55:31', trackId: 'TRK-2104', cameraId: 'CAM-01', model: 'face-v2', target: 'Face/Shopper', gender: 'Male', genderConf: '98.7%', age: 43, ageBracket: 'Adult (38-48)', emotion: 'Happy', emotionConf: '45.4%', glasses: 'No glasses', mask: 'No mask', status: 'Verified' },
    { time: '16:53:14', trackId: 'TRK-2101', cameraId: 'CAM-01', model: 'pedestrian-v2', target: 'Pedestrian', gender: 'Female', genderConf: '99.1%', age: 28, ageBracket: 'Adult (25-35)', emotion: 'Calm', emotionConf: '78.2%', glasses: 'Clear glasses', mask: 'No mask', status: 'Verified' },
    { time: '16:49:02', trackId: 'TRK-2098', cameraId: 'CAM-01', model: 'face-v2', target: 'Face/Shopper', gender: 'Female', genderConf: '96.4%', age: 22, ageBracket: 'Youth (18-24)', emotion: 'Happy', emotionConf: '88.0%', glasses: 'Sunglasses', mask: 'No mask', status: 'Verified' },
    { time: '16:42:55', trackId: 'TRK-2092', cameraId: 'CAM-01', model: 'pedestrian-v2', target: 'Staff/Uniform', gender: 'Male', genderConf: '99.4%', age: 34, ageBracket: 'Adult (30-40)', emotion: 'Calm', emotionConf: '81.5%', glasses: 'No glasses', mask: 'Full mask', status: 'Staff Excluded' },
    { time: '16:38:10', trackId: 'TRK-2087', cameraId: 'CAM-01', model: 'face-v2', target: 'Face/Shopper', gender: 'Male', genderConf: '97.2%', age: 52, ageBracket: 'Senior (48-60)', emotion: 'Surprised', emotionConf: '52.1%', glasses: 'Normal glasses', mask: 'No mask', status: 'Verified' },
    { time: '16:31:40', trackId: 'TRK-2082', cameraId: 'CAM-01', model: 'face-v2', target: 'Face/Shopper', gender: 'Female', genderConf: '98.8%', age: 19, ageBracket: 'Youth (18-24)', emotion: 'Happy', emotionConf: '74.6%', glasses: 'No glasses', mask: 'No mask', status: 'Verified' },
  ];

  // Real Thermal Gaussian KDE Controls
  heatmapDisplayMode: 'kde' | 'composite' | 'cad' = 'kde';
  heatmapPalette: 'turbo' | 'inferno' | 'amber' = 'turbo';
  heatmapAlpha: number = 88;
  showHeatmapPins: boolean = true;
  searchQuery: string = '';
  currentTimeframe: '1D' | '7D' | '1M' = '1D';
  trafficMetricFilter: 'all' | 'enter' | 'exit' = 'all';

  get trafficDisplayCount(): string {
    if (this.currentTimeframe === '1D') {
      if (this.trafficMetricFilter === 'exit') return '1,142';
      return '1,284';
    } else if (this.currentTimeframe === '7D') {
      if (this.trafficMetricFilter === 'exit') return '7,642';
      return '8,374';
    } else {
      if (this.trafficMetricFilter === 'exit') return '28,740';
      return '31,170';
    }
  }

  get trafficDeltaLabel(): string {
    if (this.currentTimeframe === '1D') {
      return this.trafficMetricFilter === 'exit' ? '+11.8% vs yesterday' : '+14.2% vs yesterday';
    } else if (this.currentTimeframe === '7D') {
      return '+8.4% vs last week';
    } else {
      return '+19.2% vs last month';
    }
  }

  // LeadFlow Features: Sidebar collapse, Dark mode toggle, Slide-over Drawer & Toasts
  isSidebarCollapsed: boolean = false;
  isDarkMode: boolean = false; // Default Option B: TM Swiss Light (toggles to Option C Navy-Frame Dark)
  isDrawerOpen: boolean = false;
  selectedCameraForDrawer: CameraOccupancy | null = null;
  toastMessage: string | null = null;
  private toastTimeout: any;

  kpiTiles: KpiTile[] = [];
  hourlyTraffic: HourlyData[] = [];
  cameraList: CameraOccupancy[] = [];
  storeZones: StoreZone[] = [];
  queueAlerts: QueueAlert[] = [];
  selectedZone: StoreZone | null = null;
  hoveredZone: StoreZone | null = null;

  currentOccupancy: number = 142;
  maxCapacity: number = 300;
  isSurgeSimulated: boolean = false;
  cameraViewMode: 'list' | 'stream' = 'list';
  activeStreamCamera: CameraOccupancy | null = null;

  // Semi-circle speedometer gauge properties (Radius = 75, Circumference = pi * 75)
  readonly gaugeCircumference: number = 235.6;

  // Modern circular progress ring properties (Radius = 32, Circumference = 2 * pi * 32 = ~201.06)
  readonly ringCircumference: number = 201.06;

  get ringOffset(): number {
    const pct = Math.min(100, Math.max(0, this.occupancyPercent));
    return +(this.ringCircumference * (1 - pct / 100)).toFixed(1);
  }

  get remainingSafeSpots(): number {
    return Math.max(0, 240 - this.currentOccupancy);
  }

  // Row 1 Pillar 3 & 4: Checkout Queue Velocity & Shopper Sentiment (Telemetry Grounded)
  isPos3Activated: boolean = false;
  alertStates: Record<string, string | null> = {};

  togglePos3(): void {
    this.isPos3Activated = !this.isPos3Activated;
    if (this.isPos3Activated) {
      this.alertStates['alt-02'] = 'resolved';
      this.logAudit('POS #3 opened', `Checkout load balanced across 3 cashiers (${this.checkoutWaitMinutes}m avg wait).`, 'success');
      this.showToast('POS #3 opened: Queue traffic balancing across 3 active cashiers.');
    } else {
      delete this.alertStates['alt-02'];
      this.logAudit('POS #3 set to standby', `Cashiers returned to 2-lane normal mode (${this.checkoutWaitMinutes}m wait).`, 'info');
      this.showToast('POS #3 returned to standby mode.');
    }
  }

  logAudit(title: string, detail: string, kind: 'critical' | 'warning' | 'info' | 'success'): void {
    const time = this.currentTimeHM || 'Now';
    this.alertAuditLog = [{ time, title, detail, kind }, ...this.alertAuditLog].slice(0, 12);
  }

  isAlertTriaged(id: string): boolean {
    return Boolean(this.alertStates[id]);
  }

  get openAlertCount(): number {
    return this.visionAlerts.filter(a => !this.alertStates[a.id]).length;
  }

  get criticalAlertCount(): number {
    return this.visionAlerts.filter(a => a.severity === 'critical').length;
  }

  get todayEntries(): number {
    return this.isSurgeSimulated ? 1420 : 1284;
  }

  get todayExits(): number {
    return 1142;
  }

  get rawDetectedTracks(): number {
    return Math.round(this.todayEntries / 0.935);
  }

  get staffExcludedCount(): number {
    return this.rawDetectedTracks - this.todayEntries;
  }

  get storeTargetGoal(): number {
    return 2000;
  }

  get dailyGoalPercent(): number {
    return +(Math.min(100, (this.todayEntries / this.storeTargetGoal) * 100)).toFixed(1);
  }

  get shopperDemographics(): { femalePct: number; malePct: number; femaleCount: number; maleCount: number; peakAge: string } {
    const femaleCount = Math.round(this.todayEntries * 0.56);
    const maleCount = this.todayEntries - femaleCount;
    return {
      femalePct: 56,
      malePct: 44,
      femaleCount,
      maleCount,
      peakAge: '25–39 (48%)'
    };
  }

  handleAlertAction(alt: any): void {
    if (!alt) return;
    if (alt.id === 'alt-02') {
      this.togglePos3();
      this.switchCctv(2);
      return;
    }
    if (this.alertStates[alt.id]) {
      delete this.alertStates[alt.id];
      this.logAudit(`Reopened: ${alt.title}`, `${alt.cam} returned to active triage queue.`, 'warning');
      this.showToast(`Reopened alert: ${alt.title}`);
      return;
    }
    if (alt.id === 'alt-01') {
      this.alertStates['alt-01'] = 'dispatched';
      this.switchCctv(1);
      this.logAudit('Safety team dispatched', 'Responders routed to Zone 2 (Promo Electronics · CAM-02).', 'critical');
      this.showToast('Safety team dispatched to Z-02 (Promo Electronics).');
    } else if (alt.id === 'alt-03') {
      this.alertStates['alt-03'] = 'reviewed';
      this.switchCctv(2);
      this.logAudit('Checkout staff review logged', 'CAM-03 cashier incident inspected and cleared.', 'info');
      this.showToast('Switched Live camera to CAM-03 for checkout review.');
    } else if (alt.id === 'alt-04') {
      this.alertStates['alt-04'] = 'acknowledged';
      this.switchCctv(0);
      this.logAudit('Uniform compliance acknowledged', 'Main Entrance (CAM-01) check marked reviewed.', 'info');
      this.showToast('Uniform compliance alert acknowledged on CAM-01.');
    }
  }

  inspectAlertCamera(alt: any): void {
    const camIdx = alt?.id === 'alt-01' ? 1 : (alt?.id === 'alt-04' ? 0 : 2);
    this.activeCctvIndex = camIdx;
    this.setView('cameras');
    this.setCameraWallLayout('focus', camIdx);
  }

  openOverviewCameraInFleet(): void {
    this.setView('cameras');
    this.setCameraWallLayout('focus', this.activeCctvIndex);
  }

  get checkoutWaitMinutes(): string {
    if (this.isSurgeSimulated) {
      return this.isPos3Activated ? '2.2' : '3.8';
    }
    return this.isPos3Activated ? '1.1' : '1.4';
  }

  get checkoutQueueCount(): number {
    return this.isSurgeSimulated ? 14 : (this.isPos3Activated ? 4 : 5);
  }

  get checkoutFlowState(): 'fast' | 'moderate' | 'delay' {
    if (!this.isSurgeSimulated) return 'fast';
    return this.isPos3Activated ? 'moderate' : 'delay';
  }

  get checkoutCounters(): { label: string; value: string; state: 'ok' | 'standby' | 'warn' | 'crit'; clickable?: boolean }[] {
    if (this.isSurgeSimulated) {
      if (this.isPos3Activated) {
        return [
          { label: 'POS #1', value: '5 wait', state: 'warn' },
          { label: 'POS #2', value: '5 wait', state: 'warn' },
          { label: 'POS #3', value: '4 wait', state: 'ok', clickable: true }
        ];
      }
      return [
        { label: 'POS #1', value: '7 wait', state: 'crit' },
        { label: 'POS #2', value: '7 wait', state: 'crit' },
        { label: 'POS #3', value: 'OPEN NOW', state: 'standby', clickable: true }
      ];
    }
    if (this.isPos3Activated) {
      return [
        { label: 'POS #1', value: '1 wait', state: 'ok' },
        { label: 'POS #2', value: '2 wait', state: 'ok' },
        { label: 'POS #3', value: '1 wait', state: 'ok', clickable: true }
      ];
    }
    return [
      { label: 'POS #1', value: '2 wait', state: 'ok' },
      { label: 'POS #2', value: '3 wait', state: 'ok' },
      { label: 'POS #3', value: 'STANDBY', state: 'standby', clickable: true }
    ];
  }

  get sentimentStats(): { positive: number; delta: string; isAlert: boolean; happy: number; calm: number; frustrated: number; topZone: string } {
    if (this.isSurgeSimulated) {
      if (this.isPos3Activated) {
        return { positive: 82.6, delta: '-6.7%', isAlert: false, happy: 56, calm: 31, frustrated: 13, topZone: 'Queue easing' };
      }
      return { positive: 74.2, delta: '-15.1%', isAlert: true, happy: 48, calm: 30, frustrated: 22, topZone: 'Queue friction' };
    }
    return { positive: 89.3, delta: '+4.1%', isAlert: false, happy: 65, calm: 29, frustrated: 6, topZone: 'Promo (92%)' };
  }

  // Row 2 Middle Card: Hourly Crossline Flow (Style 2A-1 · EdgeVision AI PERSONFLOW)
  crosslineTimeframe: '1D' | '7D' = '1D';
  selectedCrosslineIdx: number = 2;

  setCrosslineTimeframe(tf: '1D' | '7D'): void {
    this.crosslineTimeframe = tf;
    this.selectedCrosslineIdx = tf === '1D' ? (this.isSurgeSimulated ? 3 : 2) : 3;
  }

  selectCrosslineSlot(idx: number): void {
    this.selectedCrosslineIdx = idx;
  }

  get crosslineChart(): {
    headerBadgeLabel: string;
    scaleLabels: [string, string, string];
    peakValueLabel: string;
    peakUnitLabel: string;
    peakWindowLabel: string;
    slots: Array<{
      label: string;
      fullWindow: string;
      enter: number;
      exit: number;
      enterLabel: string;
      exitLabel: string;
      enterPct: number;
      exitPct: number;
      isPeak: boolean;
      net: number;
    }>;
    selectedSlot: {
      label: string;
      fullWindow: string;
      enter: number;
      exit: number;
      enterLabel: string;
      exitLabel: string;
      enterPct: number;
      exitPct: number;
      isPeak: boolean;
      net: number;
    };
  } {
    const surge = this.isSurgeSimulated;
    if (this.crosslineTimeframe === '7D') {
      const scaleMax = surge ? 1800 : 1500;
      const rawSlots = [
        { label: 'Mon-Tue', fullWindow: 'Mon – Tue Avg', enter: 920, exit: 860, isPeak: false },
        { label: 'Wed', fullWindow: 'Wednesday', enter: 1080, exit: 990, isPeak: false },
        { label: 'Thu', fullWindow: 'Thursday', enter: 1190, exit: 1105, isPeak: false },
        { label: 'Fri-Sat', fullWindow: 'Fri – Sat Peak Avg', enter: surge ? 1720 : 1480, exit: surge ? 1490 : 1380, isPeak: true },
        { label: 'Sun', fullWindow: 'Sunday', enter: 1310, exit: 1245, isPeak: false }
      ];
      const slots = rawSlots.map(s => ({
        ...s,
        enterLabel: s.enter >= 1000 ? `${(s.enter / 1000).toFixed(1)}k` : `${s.enter}`,
        exitLabel: s.exit >= 1000 ? `${(s.exit / 1000).toFixed(1)}k` : `${s.exit}`,
        enterPct: Math.min(100, Math.round((s.enter / scaleMax) * 100)),
        exitPct: Math.min(100, Math.round((s.exit / scaleMax) * 100)),
        net: s.enter - s.exit
      }));
      const peakSlot = slots.find(s => s.isPeak) || slots[3];
      const idx = this.selectedCrosslineIdx >= 0 && this.selectedCrosslineIdx < slots.length ? this.selectedCrosslineIdx : 3;
      return {
        headerBadgeLabel: '7,642 exits (7D)',
        scaleLabels: surge ? ['1.8k', '900', '0'] : ['1.5k', '750', '0'],
        peakValueLabel: peakSlot.enter.toLocaleString(),
        peakUnitLabel: 'peak/day',
        peakWindowLabel: 'Fri–Sat Peak',
        slots,
        selectedSlot: slots[idx]
      };
    }

    const scaleMax = surge ? 450 : 400;
    const rawSlots = [
      { label: '08-10', fullWindow: '08:00 – 10:00', enter: 146, exit: 104, isPeak: false },
      { label: '10-12', fullWindow: '10:00 – 12:00', enter: 278, exit: 212, isPeak: false },
      { label: '12-14', fullWindow: '12:00 – 14:00', enter: 368, exit: 294, isPeak: !surge },
      { label: '14-16', fullWindow: '14:00 – 16:00', enter: surge ? 430 : 294, exit: 276, isPeak: surge },
      { label: '16-20', fullWindow: '16:00 – 20:00', enter: 198, exit: 256, isPeak: false }
    ];
    const slots = rawSlots.map(s => ({
      ...s,
      enterLabel: `${s.enter}`,
      exitLabel: `${s.exit}`,
      enterPct: Math.min(100, Math.round((s.enter / scaleMax) * 100)),
      exitPct: Math.min(100, Math.round((s.exit / scaleMax) * 100)),
      net: s.enter - s.exit
    }));
    const peakSlot = slots.find(s => s.isPeak) || slots[2];
    const idx = this.selectedCrosslineIdx >= 0 && this.selectedCrosslineIdx < slots.length ? this.selectedCrosslineIdx : 2;
    return {
      headerBadgeLabel: `${this.todayExits.toLocaleString()} exits today`,
      scaleLabels: surge ? ['450', '225', '0'] : ['400', '200', '0'],
      peakValueLabel: `${peakSlot.enter}`,
      peakUnitLabel: surge ? 'surge (2h)' : 'entries (2h)',
      peakWindowLabel: surge ? `Surge ${peakSlot.fullWindow}` : `Peak ${peakSlot.fullWindow}`,
      slots,
      selectedSlot: slots[idx]
    };
  }

  // Floor Heat Map Widget (Directly on Dashboard)
  heatmapTimeframe: '15m' | '1h' | 'today' = '1h';
  hoveredMiniZone: any = null;
  miniHeatmapZones = [
    { id: 'z-entry', name: 'Main Entrance', shortName: 'Entrance', code: 'Z-01', score: 88, count: 48, max: 60, dwellTime: '1m 15s', dwellSeconds: 75, heat: 'high', label: '88% busy', type: 'entrance', alert: false, alertText: '', actionHint: 'Normal Inflow' },
    { id: 'z-elec', name: 'Electronics Dept', shortName: 'Electronics', code: 'Z-02', score: 64, count: 32, max: 50, dwellTime: '5m 40s', dwellSeconds: 340, heat: 'med', label: '64% busy', type: 'electronics', alert: false, alertText: '', actionHint: 'High Engagement' },
    { id: 'z-cashier', name: 'Cashier Lanes', shortName: 'Cashiers', code: 'Z-03', score: 92, count: 28, max: 30, dwellTime: '3m 50s', dwellSeconds: 230, heat: 'hot', label: '92% full', type: 'cashier', alert: true, alertText: 'Bottleneck', actionHint: 'Recommend Open POS #3' },
    { id: 'z-apparel', name: 'Clothing Dept', shortName: 'Clothing', code: 'Z-04', score: 51, count: 26, max: 50, dwellTime: '4m 10s', dwellSeconds: 250, heat: 'med', label: '52% busy', type: 'apparel', alert: false, alertText: '', actionHint: 'Normal Browsing' },
    { id: 'z-fitting', name: 'Fitting Rooms', shortName: 'Fitting', code: 'Z-05', score: 42, count: 12, max: 20, dwellTime: '6m 20s', dwellSeconds: 380, heat: 'mild', label: '40% busy', type: 'fitting', alert: false, alertText: '', actionHint: 'Steady Try-on' },
    { id: 'z-exit', name: 'Exit Doors', shortName: 'North Exit', code: 'Z-06', score: 35, count: 14, max: 40, dwellTime: '0m 45s', dwellSeconds: 45, heat: 'mild', label: '35% busy', type: 'exit', alert: false, alertText: '', actionHint: 'Clear Egress' }
  ];

  // Live Camera CCTV Stream & Fleet Video Wall (Synced Dynamically with Zones, Queue & Triage)
  activeCctvIndex: number = 0;
  isCctvPlaying: boolean = true;
  private _cctvCacheKey: string = '';
  private _cctvCache: any[] = [];

  trackByCamCode(_index: number, cam: any): string {
    return cam.code;
  }

  get cctvFeeds(): any[] {
    const surge = this.isSurgeSimulated;
    const pos3 = this.isPos3Activated;
    const alt1Done = Boolean(this.alertStates['alt-01']);
    const cacheKey = `${surge}|${pos3}|${alt1Done}`;
    if (cacheKey === this._cctvCacheKey && this._cctvCache.length === 4) {
      return this._cctvCache;
    }

    const wait = this.checkoutWaitMinutes;
    const qCount = this.checkoutQueueCount;
    const list = [
      {
        id: 'CAM-01',
        code: 'CAM-01',
        name: 'Main Entrance (Z-01)',
        zone: 'Main Entrance Lobby',
        zoneCode: 'Z-01',
        ip: '10.0.1.101',
        fps: 30,
        bitrate: '4.2 Mbps',
        signal: 'Excellent (142ms)',
        count: surge ? 96 : 62,
        status: 'ONLINE',
        resolution: '1080p HD',
        peopleDetected: surge ? 18 : 12,
        image: 'assets/cctv/cam-01.jpg',
        model: 'face-v2 [v3.1] & pedestrian-v2',
        modelBrief: 'Face & Pedestrian Counting',
        codec: 'H.265 Main@L4.1',
        dwell: '1m 15s avg',
        inflow: `${this.todayEntries.toLocaleString()} pax today`,
        exits: 'Entry gate',
        alertText: surge ? 'High Inflow Peak (430/hr)' : null
      },
      {
        id: 'CAM-02',
        code: 'CAM-02',
        name: 'Promo Electronics (Z-02)',
        zone: 'Promo Electronics Aisle',
        zoneCode: 'Z-02',
        ip: '10.0.1.102',
        fps: 30,
        bitrate: '3.8 Mbps',
        signal: 'Excellent (149ms)',
        count: surge ? 68 : 32,
        status: 'ONLINE',
        resolution: '1080p HD',
        peopleDetected: surge ? 11 : 6,
        image: 'assets/cctv/cam-02.jpg',
        model: 'pose-v2 & dwell-v2',
        modelBrief: 'Engagement & Safety AI',
        codec: 'H.265 Main@L4.1',
        dwell: '5m 40s avg',
        inflow: `${surge ? 68 : 32} shoppers browsing`,
        exits: 'Normal flow',
        alertText: alt1Done ? null : 'Safety Posture Alert (Unverified)'
      },
      {
        id: 'CAM-03',
        code: 'CAM-03',
        name: 'Cashier Counters (Z-03)',
        zone: 'Payment Lines 1-3',
        zoneCode: 'Z-03',
        ip: '10.0.1.103',
        fps: 60,
        bitrate: '5.1 Mbps',
        signal: 'Good (138ms)',
        count: surge ? 42 : 18,
        status: 'ONLINE',
        resolution: '1080p HD',
        peopleDetected: qCount,
        image: 'assets/cctv/cam-03.jpg',
        model: 'face-v2 & Queue AI',
        modelBrief: 'Queue & Sentiment AI',
        codec: 'H.264 High@L4.2',
        dwell: `${wait}m avg wait`,
        inflow: `${qCount} shoppers queued`,
        exits: `${this.todayExits.toLocaleString()} checkouts`,
        alertText: surge && !pos3 ? `Queue Surge: Wait ${wait}m (Open POS #3)` : null
      },
      {
        id: 'CAM-04',
        code: 'CAM-04',
        name: 'North Rear Exit (Z-04)',
        zone: 'Rear Exit Corridor',
        zoneCode: 'Z-04',
        ip: '10.0.1.104',
        fps: 30,
        bitrate: '3.2 Mbps',
        signal: 'Excellent (152ms)',
        count: surge ? 72 : 30,
        status: 'ONLINE',
        resolution: '1080p HD',
        peopleDetected: 4,
        image: 'assets/cctv/cam-04.jpg',
        model: 'pedestrian-v2 & st_egress',
        modelBrief: 'Egress & Corridor Flow',
        codec: 'H.264 Main@L4.1',
        dwell: 'Unblocked Egress',
        inflow: 'Clear corridor',
        exits: `${this.todayExits.toLocaleString()} exits today`,
        alertText: null
      }
    ];
    this._cctvCacheKey = cacheKey;
    this._cctvCache = list;
    return this._cctvCache;
  }

  get currentCctv() {
    return this.cctvFeeds[this.activeCctvIndex] || this.cctvFeeds[0];
  }

  getCctvImage(camCode?: string): string {
    if (!camCode) return 'assets/cctv/cam-01.jpg';
    if (camCode.includes('02') || camCode.toLowerCase().includes('promo') || camCode.toLowerCase().includes('electronics')) return 'assets/cctv/cam-02.jpg';
    if (camCode.includes('03') || camCode.toLowerCase().includes('cashier')) return 'assets/cctv/cam-03.jpg';
    if (camCode.includes('04') || camCode.toLowerCase().includes('exit') || camCode.toLowerCase().includes('doors')) return 'assets/cctv/cam-04.jpg';
    return 'assets/cctv/cam-01.jpg';
  }

  // Vision AI Real-Time Operational Alerts (Synced to Queue, Surge & In-Place Triage)
  activeAlertFilter: 'all' | 'safety' | 'queue' | 'staff' | 'triaged' = 'all';

  get filteredVisionAlerts() {
    if (this.activeAlertFilter === 'all') return this.visionAlerts;
    if (this.activeAlertFilter === 'safety') return this.visionAlerts.filter(a => a.severity === 'critical');
    if (this.activeAlertFilter === 'triaged') return this.visionAlerts.filter(a => Boolean(this.alertStates[a.id]));
    return this.visionAlerts.filter(a => a.category === this.activeAlertFilter);
  }

  get triagedAlertCount(): number {
    return this.visionAlerts.filter(a => Boolean(this.alertStates[a.id])).length;
  }

  setAlertFilter(cat: 'all' | 'safety' | 'queue' | 'staff' | 'triaged'): void {
    this.activeAlertFilter = cat;
  }

  saveAlertPolicy(): void {
    this.logAudit(
      'Threshold policy updated',
      `Queue wait alert > ${this.alertThresholdMinutes}m · Line limit > ${this.queuePaxThreshold} pax.`,
      'info'
    );
    this.showToast(`Alert policy saved: Wait > ${this.alertThresholdMinutes}m, Line > ${this.queuePaxThreshold} pax.`);
  }

  get visionAlerts() {
    const surge = this.isSurgeSimulated;
    const pos3 = this.isPos3Activated;
    const queueCount = this.checkoutQueueCount;
    const waitMin = this.checkoutWaitMinutes;

    return [
      {
        id: 'alt-01',
        category: 'safety',
        badge: 'Safety Alert',
        title: 'Slip & Fall Detected',
        time: '2m ago',
        desc: 'Customer posture alert near Promo display.',
        cam: 'Zone 2 · CAM-02',
        modelAttr: 'Posture AI',
        action: this.alertStates['alt-01'] ? 'Dispatched ✓' : 'Dispatch Staff →',
        severity: 'critical'
      },
      {
        id: 'alt-02',
        category: 'queue',
        badge: pos3 ? 'Balanced' : (surge ? 'Queue Critical' : 'Queue Watch'),
        title: pos3 ? 'Queue Balanced (3 POS)' : (surge ? 'Queue & Frustration Surge' : 'Lunch Rush Eased (13:10)'),
        time: surge ? 'Just now' : '8m ago',
        desc: pos3
          ? `POS #3 active; ${queueCount} queued easing smoothly (${waitMin}m avg wait).`
          : (surge
            ? `Counters 1-3 wait at ${waitMin}m (${queueCount} queued); 22% shoppers frustrated.`
            : `Peak hit 2m 45s; eased to ${waitMin}m avg (${queueCount} queued). POS #3 standby.`),
        cam: 'Zone 3 · CAM-03',
        modelAttr: 'Queue AI',
        action: pos3 ? 'POS #3 Active ✓' : (surge ? 'Open POS #3 →' : 'Pre-open POS #3 →'),
        severity: pos3 ? 'info' : (surge ? 'critical' : 'warning')
      },
      {
        id: 'alt-03',
        category: 'staff',
        badge: 'Staff Alert',
        title: 'Phone Usage on Duty',
        time: '14m ago',
        desc: `Associate checking smartphone while ${queueCount} shoppers queued.`,
        cam: 'Zone 3 · CAM-03',
        modelAttr: 'Staff Behavior',
        action: this.alertStates['alt-03'] ? 'Reviewed ✓' : 'Focus Cam →',
        severity: 'info'
      },
      {
        id: 'alt-04',
        category: 'staff',
        badge: 'Compliance',
        title: 'Staff Uniform Policy',
        time: '22m ago',
        desc: 'Associate flagged by uniform compliance check.',
        cam: 'Zone 1 · CAM-01',
        modelAttr: 'Uniform Policy',
        action: this.alertStates['alt-04'] ? 'Acknowledged ✓' : 'Acknowledge →',
        severity: 'info'
      }
    ];
  }

  // Reconciled Store Zone Distribution (Strictly sums to currentOccupancy: 142 normal / 278 surge)
  get storeCameraZones() {
    const surge = this.isSurgeSimulated;
    const pos3 = this.isPos3Activated;
    const qCount = this.checkoutQueueCount;
    const wait = this.checkoutWaitMinutes;

    const z1Count = surge ? 96 : 62;
    const z1Cap = 80;
    const z2Count = surge ? 68 : 32;
    const z2Cap = 50;
    const z3Count = surge ? 42 : 18;
    const z3Cap = 35;
    const z4Count = surge ? 72 : 30;
    const z4Cap = 50;

    return [
      {
        camIdx: 0,
        code: 'Z-01',
        name: 'Main Entrance',
        camId: 'CAM-01',
        status: surge ? 'Peak Inflow' : 'Smooth',
        statusType: surge ? 'warning' : 'success',
        count: z1Count,
        cap: z1Cap,
        pct: Math.min(100, Math.round((z1Count / z1Cap) * 100)),
        subMeta: `${Math.min(100, Math.round((z1Count / z1Cap) * 100))}% cap · Peak ${surge ? '430' : '368'}/hr`
      },
      {
        camIdx: 1,
        code: 'Z-02',
        name: 'Promo Electronics',
        camId: 'CAM-02',
        status: surge ? 'Busy' : 'Engaged',
        statusType: 'warning',
        count: z2Count,
        cap: z2Cap,
        pct: Math.min(100, Math.round((z2Count / z2Cap) * 100)),
        subMeta: `${Math.min(100, Math.round((z2Count / z2Cap) * 100))}% cap · Dwell 5m 40s`
      },
      {
        camIdx: 2,
        code: 'Z-03',
        name: 'Cashier Counters',
        camId: 'CAM-03',
        status: surge && !pos3 ? 'Critical' : (pos3 && surge ? 'Easing' : 'Fast Flow'),
        statusType: surge && !pos3 ? 'danger' : (pos3 && surge ? 'warning' : 'success'),
        count: z3Count,
        cap: z3Cap,
        pct: Math.min(100, Math.round((z3Count / z3Cap) * 100)),
        subMeta: `${qCount} queued · ${wait}m wait`
      },
      {
        camIdx: 3,
        code: 'Z-04',
        name: 'North Rear Exit',
        camId: 'CAM-04',
        status: surge ? 'Heavy Egress' : 'Clear',
        statusType: surge ? 'warning' : 'neutral',
        count: z4Count,
        cap: z4Cap,
        pct: Math.min(100, Math.round((z4Count / z4Cap) * 100)),
        subMeta: `${Math.min(100, Math.round((z4Count / z4Cap) * 100))}% cap · Unblocked`
      }
    ];
  }

  // Camera & Sensor Battery Status (Legacy fallback)
  hardwareNodes = [
    { code: 'CAM-01', name: 'Main Entrance Camera', type: 'High Definition', level: 96, isCharging: true },
    { code: 'CAM-02', name: 'Promo Electronics Area', type: 'Wide View', level: 84, isCharging: false },
    { code: 'CAM-03', name: 'Cashier Counters', type: 'Line Counter AI', level: 71, isCharging: false },
    { code: 'CAM-04', name: 'North Rear Exit', type: 'Pedestrian AI', level: 92, isCharging: true }
  ];

  // Average Customer Wait / Checkout Timer
  shiftSecondsRemaining: number = 1 * 60 + 24; // 1m 24s
  readonly timerTicks: number[] = Array.from({ length: 60 }, (_, i) => i * 6);

  get shiftTimerFormatted(): string {
    const m = Math.floor(this.shiftSecondsRemaining / 60).toString();
    const s = (this.shiftSecondsRemaining % 60).toString().padStart(2, '0');
    return `${m}m ${s}s`;
  }

  get occupancyPercent(): number {
    return Math.min(100, Math.round((this.currentOccupancy / this.maxCapacity) * 100));
  }

  get gaugeOffset(): number {
    const pct = Math.min(100, Math.max(0, this.occupancyPercent));
    return +(this.gaugeCircumference * (1 - pct / 100)).toFixed(1);
  }

  get occupancyDigits(): string[] {
    return this.occupancyPercent.toString().padStart(2, '0').split('');
  }

  get occupancyStatus(): 'safe' | 'warning' | 'critical' {
    if (this.isSurgeSimulated || this.occupancyPercent >= 80) return 'critical';
    if (this.occupancyPercent >= 70) return 'warning';
    return 'safe';
  }

  get heatmapMin(): number {
    if (!this.storeZones.length) return 0;
    return Math.min(...this.storeZones.map(z => z.trafficScore));
  }

  get heatmapMax(): number {
    if (!this.storeZones.length) return 100;
    return Math.max(...this.storeZones.map(z => z.trafficScore), 1);
  }

  get heatmapAvg(): number {
    if (!this.storeZones.length) return 0;
    const sum = this.storeZones.reduce((acc, z) => acc + z.trafficScore, 0);
    return +(sum / this.storeZones.length).toFixed(1);
  }

  private _cachedRankedZones: { zone: StoreZone; rank: number; pct: number }[] = [];
  get rankedZones(): { zone: StoreZone; rank: number; pct: number }[] {
    if (this._cachedRankedZones.length === this.storeZones.length && this._cachedRankedZones.length > 0) {
      return this._cachedRankedZones;
    }
    const sorted = [...this.storeZones].sort((a, b) => b.trafficScore - a.trafficScore);
    const max = this.heatmapMax;
    this._cachedRankedZones = sorted.map((z, idx) => ({
      zone: z,
      rank: idx + 1,
      pct: Math.round((z.trafficScore / max) * 100)
    }));
    return this._cachedRankedZones;
  }

  constructor(private dataService: RetailDataService, private ngZone: NgZone) {}

  ngOnInit(): void {
    this.loadData();
    this.updateClock();
    setInterval(() => this.updateClock(), 1000);
    this.applyTheme();
  }

  loadData(): void {
    this.kpiTiles = this.dataService.getKpiTiles();
    this.hourlyTraffic = this.dataService.getHourlyTraffic();
    this.cameraList = this.dataService.getCameraOccupancy();
    this.storeZones = this.dataService.getStoreZones();
    this.queueAlerts = this.dataService.getQueueAlerts();
    this.selectedZone = this.storeZones[5];
    this.activeStreamCamera = this.cameraList[0] || null;
  }

  updateClock(): void {
    const now = new Date();
    this.currentDateString = now.toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'short'
    });
    this.currentTimeHM = now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    this.currentTimeString = now.toLocaleTimeString('en-MY', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  setTrafficMetricFilter(filter: 'all' | 'enter' | 'exit'): void {
    this.trafficMetricFilter = filter;
    if (!this.hourlyChart) return;

    const isEnterVisible = filter === 'all' || filter === 'enter';
    const isExitVisible = filter === 'all' || filter === 'exit';

    this.hourlyChart.setDatasetVisibility(0, isEnterVisible);
    this.hourlyChart.setDatasetVisibility(1, isExitVisible);
    this.hourlyChart.update();

    const desc = filter === 'all' ? 'both Enter & Exit' : filter === 'enter' ? 'Enter only' : 'Exit only';
    this.showToast(`Showing ${desc} traffic`);
  }

  setTimeframe(tf: '1D' | '7D' | '1M'): void {
    this.currentTimeframe = tf;
    if (!this.hourlyChart) return;

    if (tf === '1D') {
      this.hourlyChart.data.labels = this.hourlyTraffic.map(x => x.hour);
      this.hourlyChart.data.datasets[0].data = this.hourlyTraffic.map(x => x.enter);
      this.hourlyChart.data.datasets[1].data = this.hourlyTraffic.map(x => x.exit);
    } else if (tf === '7D') {
      this.hourlyChart.data.labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      this.hourlyChart.data.datasets[0].data = [840, 920, 1150, 1080, 1420, 1680, 1284];
      this.hourlyChart.data.datasets[1].data = [780, 860, 1020, 990, 1310, 1540, 1142];
    } else if (tf === '1M') {
      this.hourlyChart.data.labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
      this.hourlyChart.data.datasets[0].data = [6800, 7450, 8100, 8820];
      this.hourlyChart.data.datasets[1].data = [6200, 6900, 7500, 8140];
    }

    const isEnterVisible = this.trafficMetricFilter === 'all' || this.trafficMetricFilter === 'enter';
    const isExitVisible = this.trafficMetricFilter === 'all' || this.trafficMetricFilter === 'exit';
    this.hourlyChart.setDatasetVisibility(0, isEnterVisible);
    this.hourlyChart.setDatasetVisibility(1, isExitVisible);
    this.hourlyChart.update();

    this.showToast(`Timeframe switched to ${tf === '1D' ? 'Today' : tf === '7D' ? '7 Days' : '1 Month'}`);
  }

  ngAfterViewInit(): void {
    this.initChart();
    this.setupResizeObserver();
    this.setupSpotlightEffect();
    setTimeout(() => this.renderThermalHeatmap(), 100);
  }

  private setupSpotlightEffect(): void {
    this.ngZone.runOutsideAngular(() => {
      const container = document.querySelector('.dashboard-scrollable-content');
      if (!container) return;

      container.addEventListener('mousemove', (e: Event) => {
        const mouseEvent = e as MouseEvent;
        const card = (mouseEvent.target as HTMLElement)?.closest('.card-vibe') as HTMLElement | null;
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mouse-x', `${mouseEvent.clientX - rect.left}px`);
        card.style.setProperty('--mouse-y', `${mouseEvent.clientY - rect.top}px`);
      }, { passive: true });
    });
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.hourlyChart) {
      this.hourlyChart.destroy();
    }
  }

  private initChart(): void {
    if (!this.hourlyCanvasRef) return;
    const ctx = this.hourlyCanvasRef.nativeElement.getContext('2d');
    if (!ctx) return;

    const labels = this.hourlyTraffic.map(x => x.hour);
    const enterData = this.hourlyTraffic.map(x => x.enter);
    const exitData = this.hourlyTraffic.map(x => x.exit);

    const gridColor = 'rgba(6, 1, 58, 0.08)';
    const textColor = '#06013A';
    const enterBorder = '#2362DD';
    const exitBorder = '#FF7A00';

    this.hourlyChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Enter',
            data: enterData,
            borderColor: enterBorder,
            backgroundColor: 'transparent',
            tension: 0.38,
            fill: false,
            pointRadius: (ctx: any) => ctx.dataIndex === 13 ? 5 : 0, // Highlight peak hour with point
            pointBackgroundColor: '#FF5E00',
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 2,
            pointHoverRadius: 6,
            pointHoverBackgroundColor: enterBorder,
            pointHoverBorderColor: '#ffffff',
            pointHoverBorderWidth: 2,
            borderWidth: 2.2
          },
          {
            label: 'Exit',
            data: exitData,
            borderColor: exitBorder,
            backgroundColor: 'transparent',
            tension: 0.38,
            borderDash: [5, 4],
            pointRadius: 0,
            pointHoverRadius: 6,
            pointHoverBackgroundColor: exitBorder,
            pointHoverBorderColor: '#ffffff',
            pointHoverBorderWidth: 2,
            borderWidth: 1.8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 350
        },
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            display: false // Matches reference screenshot: minimal, clean line
          },
          tooltip: {
            backgroundColor: 'rgba(24, 24, 27, 0.95)',
            titleColor: '#f4f1ea',
            bodyColor: '#d4d4d8',
            borderColor: 'rgba(255, 255, 255, 0.12)',
            borderWidth: 1,
            padding: 10,
            cornerRadius: 8,
            titleFont: {
              family: "'Plus Jakarta Sans', 'Inter', sans-serif",
              size: 12,
              weight: 'bold'
            },
            bodyFont: {
              family: "'Inter', sans-serif",
              size: 11
            }
          }
        },
        scales: {
          x: {
            grid: {
              display: false
            },
            border: {
              display: false
            },
            ticks: {
              maxTicksLimit: 8,
              color: '#71717a',
              font: {
                family: "'Inter', sans-serif",
                size: 10
              }
            }
          },
          y: {
            display: false,
            beginAtZero: true
          }
        }
      }
    });
  }

  private setupResizeObserver(): void {
    // Chart.js has native responsive: true handling.
    // Explicitly avoided recursive ResizeObserver on canvas container to prevent renderer thread lockup.
  }

  toggleSidebar(): void {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
    // Allow the 250ms CSS width transition to complete smoothly, then resize
    setTimeout(() => {
      if (this.hourlyChart) {
        this.hourlyChart.resize();
      }
    }, 260);
  }

  toggleTheme(): void {
    this.isDarkMode = !this.isDarkMode;
    this.applyTheme();
    this.updateChartTheme();
    this.showToast(this.isDarkMode ? 'Switched to Dark Mode' : 'Switched to Light Mode');
  }

  private updateChartTheme(): void {
    if (!this.hourlyChart) return;
    const isDark = this.isDarkMode;
    const textColor = isDark ? '#71717a' : '#71717a';

    if (this.hourlyChart.options.scales?.['x']?.ticks) {
      this.hourlyChart.options.scales['x'].ticks.color = textColor;
    }
    this.hourlyChart.update();
  }

  private applyTheme(): void {
    if (this.isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }

  setView(view: 'overview' | 'visitors' | 'occupancy' | 'alerts' | 'heatmap' | 'reports' | 'cameras' | 'forecast'): void {
    const resolved = view === 'visitors' ? 'forecast' : (view === 'occupancy' ? 'heatmap' : view);
    this.currentView = resolved;
    if (resolved === 'heatmap') {
      setTimeout(() => this.renderThermalHeatmap(), 80);
    }
  }

  setReportsDateFilter(filter: 'today' | '7d' | '30d'): void {
    this.reportsDateFilter = filter;
    this.showToast(`Reports range updated: ${filter === 'today' ? 'Today (Live)' : filter === '7d' ? 'Past 7 Days' : 'Past 30 Days'}`);
  }

  // Dynamic Reports Metrics (Synced 1:1 with Overview Demographics, Sentiment & Checkout Wait)
  get reportsMetrics() {
    const surge = this.isSurgeSimulated;
    const pos3 = this.isPos3Activated;
    const sent = this.sentimentStats;

    if (this.reportsDateFilter === '7d') {
      const total = 8374;
      const fem = Math.round(total * 0.56);
      const male = total - fem;
      return {
        rangeLabel: 'Past 7 Days (Mon – Sun)',
        visitors: total.toLocaleString(),
        delta: '+8.4%',
        femalePct: 56,
        malePct: 44,
        femaleCount: fem.toLocaleString(),
        maleCount: male.toLocaleString(),
        positivePct: '88.1%',
        happyPct: '62.4%',
        calmPct: '25.7%',
        surprisedPct: '5.6%',
        sorrowPct: '3.9%',
        angryPct: '2.4%',
        cashierStatus: 'Avg Wait: 1m 55s',
        cashierBadge: 'Steady 7D · 4% Frustrated',
        ageGroups: [
          { name: 'Youth (13 – 24 yrs)', count: '2,345', pct: 28 },
          { name: 'Working Adults (25 – 39 yrs) — Primary', count: '4,020', pct: 48 },
          { name: 'Mature & Seniors (40+ yrs)', count: '1,507', pct: 18 },
          { name: 'Children (< 12 yrs)', count: '502', pct: 6 }
        ],
        insightText: 'Peak shopping group is Women aged 25–39 (48.0%) with strongest Fri–Sat traffic between 12:00 PM – 4:00 PM.'
      };
    }

    if (this.reportsDateFilter === '30d') {
      const total = 31170;
      const fem = Math.round(total * 0.56);
      const male = total - fem;
      return {
        rangeLabel: 'Past 30 Days (Monthly Rollup)',
        visitors: total.toLocaleString(),
        delta: '+19.2%',
        femalePct: 56,
        malePct: 44,
        femaleCount: fem.toLocaleString(),
        maleCount: male.toLocaleString(),
        positivePct: '90.4%',
        happyPct: '65.1%',
        calmPct: '25.3%',
        surprisedPct: '4.9%',
        sorrowPct: '2.9%',
        angryPct: '1.8%',
        cashierStatus: 'Avg Wait: 1m 45s',
        cashierBadge: '90% Fast Flow · 3% Frustrated',
        ageGroups: [
          { name: 'Youth (13 – 24 yrs)', count: '8,416', pct: 27 },
          { name: 'Working Adults (25 – 39 yrs) — Primary', count: '15,273', pct: 49 },
          { name: 'Mature & Seniors (40+ yrs)', count: '5,611', pct: 18 },
          { name: 'Children (< 12 yrs)', count: '1,870', pct: 6 }
        ],
        insightText: 'Monthly retention led by Working Adults (25–39 yrs) at 49.0% share, with lowest friction when 3 POS lanes run during peak windows.'
      };
    }

    // Today — Reconciled 1:1 with Overview & Surge/POS3 State
    const total = this.todayEntries;
    const fem = this.shopperDemographics.femaleCount;
    const male = this.shopperDemographics.maleCount;
    const youth = Math.round(total * 0.28);
    const adult = Math.round(total * 0.48);
    const senior = Math.round(total * 0.18);
    const child = total - youth - adult - senior;

    return {
      rangeLabel: surge ? 'Today (Peak Surge Simulation)' : 'Today (Live Synced)',
      visitors: total.toLocaleString(),
      delta: surge ? '+26.3%' : '+14.2%',
      femalePct: 56,
      malePct: 44,
      femaleCount: fem.toLocaleString(),
      maleCount: male.toLocaleString(),
      positivePct: `${sent.positive}%`,
      happyPct: `${sent.happy}%`,
      calmPct: `${sent.calm}%`,
      surprisedPct: surge ? '3.5%' : '4.5%',
      sorrowPct: surge && !pos3 ? '12.1%' : '3.8%',
      angryPct: surge && !pos3 ? '9.9%' : '2.2%',
      cashierStatus: `${surge && !pos3 ? 'Bottleneck' : (pos3 ? '3/3 POS Open' : 'Fast Flow')} · Wait: ${this.checkoutWaitMinutes}m`,
      cashierBadge: `${sent.happy}% Happy · ${sent.frustrated}% Frustrated`,
      ageGroups: [
        { name: 'Youth (13 – 24 yrs)', count: youth.toLocaleString(), pct: 28 },
        { name: 'Working Adults (25 – 39 yrs) — Primary', count: adult.toLocaleString(), pct: 48 },
        { name: 'Mature & Seniors (40+ yrs)', count: senior.toLocaleString(), pct: 18 },
        { name: 'Children (< 12 yrs)', count: child.toLocaleString(), pct: 6 }
      ],
      insightText: surge && !pos3
        ? 'Peak checkout congestion detected: 14 shoppers queued at 3.8m avg wait. Opening POS #3 immediately cuts frustration below 14%.'
        : 'Peak shopping group is Women & Adults aged 25–39 (48.0%) between 12:00 PM – 2:30 PM. Highest engagement recorded at Promo Electronics.'
    };
  }

  exportReportsCsv(): void {
    const r = this.reportsMetrics;
    const rows = [
      ['Metric', 'Value', 'Period'],
      ['Total Visitors', r.visitors, r.rangeLabel],
      ['Period Delta', r.delta, r.rangeLabel],
      ['Female Share', `${r.femalePct}% (${r.femaleCount})`, r.rangeLabel],
      ['Male Share', `${r.malePct}% (${r.maleCount})`, r.rangeLabel],
      ['Positive Sentiment', r.positivePct, r.rangeLabel],
      ['Checkout Wait Status', r.cashierStatus, r.rangeLabel]
    ];
    const csv = rows.map(row => row.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retailvision-insights-${this.reportsDateFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast(`Downloaded retailvision-insights-${this.reportsDateFilter}.csv`);
  }

  // Forecast & Staffing Planner Model (Synced with Crossline, Surge & Daily Goal)
  setForecastHorizon(h: 'today' | '7d' | 'weekend'): void {
    this.forecastHorizon = h;
    this.selectedForecastIdx = h === 'today' ? (this.isSurgeSimulated ? 3 : 2) : 3;
  }

  selectForecastSlot(idx: number): void {
    this.selectedForecastIdx = idx;
  }

  get forecastModel() {
    const surge = this.isSurgeSimulated;
    const pos3 = this.isPos3Activated;

    if (this.forecastHorizon === '7d') {
      const slots = [
        { label: 'Mon', observed: 920, predicted: 960, staff: 2, status: 'Balanced' },
        { label: 'Tue', observed: 980, predicted: 1010, staff: 2, status: 'Balanced' },
        { label: 'Wed', observed: 1120, predicted: 1150, staff: 2, status: 'Steady' },
        { label: 'Thu (Today)', observed: this.todayEntries, predicted: 1340, staff: surge ? 3 : 2, status: surge ? 'Surge Risk' : 'On Pace' },
        { label: 'Fri (Pred)', observed: 0, predicted: 1580, staff: 3, status: 'Open POS #3' },
        { label: 'Sat (Pred)', observed: 0, predicted: 1840, staff: 4, status: 'Peak Weekend' },
        { label: 'Sun (Pred)', observed: 0, predicted: 1620, staff: 3, status: 'High Flow' }
      ];
      const maxVal = 1950;
      const mapped = slots.map(s => ({
        ...s,
        obsPct: Math.round((s.observed / maxVal) * 100),
        predPct: Math.round((s.predicted / maxVal) * 100)
      }));
      return {
        horizonLabel: '7-Day Trajectory · Thu–SunML Forecast',
        nextPeakWindow: 'Saturday 12:00 – 16:00',
        projectedEodTotal: '1,840 Sat peak',
        recommendedCashiers: '3–4 active Fri–Sun',
        slots: mapped,
        selected: mapped[this.selectedForecastIdx] || mapped[3]
      };
    }

    if (this.forecastHorizon === 'weekend') {
      const slots = [
        { label: '08-10', observed: 185, predicted: 210, staff: 2, status: 'Early Open' },
        { label: '10-12', observed: 340, predicted: 380, staff: 3, status: 'Building' },
        { label: '12-14', observed: 465, predicted: 510, staff: 4, status: 'Lunch Peak' },
        { label: '14-16', observed: 410, predicted: 475, staff: 4, status: 'Sustained Peak' },
        { label: '16-18', observed: 320, predicted: 360, staff: 3, status: 'Pre-Dinner' },
        { label: '18-22', observed: 225, predicted: 260, staff: 2, status: 'Wind Down' }
      ];
      const maxVal = 540;
      const mapped = slots.map(s => ({
        ...s,
        obsPct: Math.round((s.observed / maxVal) * 100),
        predPct: Math.round((s.predicted / maxVal) * 100)
      }));
      return {
        horizonLabel: 'Weekend Peak Simulation Profile',
        nextPeakWindow: '12:00 – 16:00 (510/slot)',
        projectedEodTotal: '2,195 projected',
        recommendedCashiers: '4 active during 12–16',
        slots: mapped,
        selected: mapped[this.selectedForecastIdx] || mapped[2]
      };
    }

    const slots = [
      { label: '08-10', observed: 146, predicted: 152, staff: 2, status: 'On Track' },
      { label: '10-12', observed: 278, predicted: 265, staff: 2, status: 'Balanced' },
      { label: '12-14', observed: 368, predicted: 355, staff: pos3 ? 3 : 2, status: 'Peak Recorded' },
      { label: '14-16', observed: surge ? 430 : 294, predicted: surge ? 445 : 320, staff: surge ? 3 : 2, status: surge ? 'Peak Surge' : 'Next Peak Window' },
      { label: '16-18', observed: 198, predicted: 285, staff: 2, status: 'Afternoon Wave' },
      { label: '18-22', observed: 0, predicted: 235, staff: 2, status: 'Evening Close' }
    ];
    const maxVal = surge ? 480 : 400;
    const mapped = slots.map(s => ({
      ...s,
      obsPct: Math.round((s.observed / maxVal) * 100),
      predPct: Math.round((s.predicted / maxVal) * 100)
    }));
    return {
      horizonLabel: 'Today · Crossline Observed vs Demand Forecast Model',
      nextPeakWindow: surge ? '14:00 – 16:00 (Surge Active)' : '14:00 – 16:00 (320 pred)',
      projectedEodTotal: surge ? '1,910 EOD (+14%)' : '1,712 EOD (85.6% goal)',
      recommendedCashiers: surge || !pos3 ? (surge ? '3 Open Now' : '2 Active (+1 Standby)') : '3 Active (Balanced)',
      slots: mapped,
      selected: mapped[this.selectedForecastIdx] || mapped[2]
    };
  }

  get forecastShiftRoster() {
    const surge = this.isSurgeSimulated;
    const pos3 = this.isPos3Activated;
    return [
      { window: '08:00 – 12:00', expected: '417 pax', lanes: '2 POS Open', estWait: '1.1m', status: 'Completed', kind: 'ok' },
      { window: '12:00 – 14:00', expected: '368 pax', lanes: pos3 ? '3 POS Open' : '2 POS + Standby', estWait: '1.4m', status: 'Current Peak', kind: 'ok' },
      {
        window: '14:00 – 18:00',
        expected: surge ? '730 pax (Surge)' : '605 pax',
        lanes: pos3 ? '3 POS Open' : (surge ? 'Open POS #3 Now' : '2 POS Recommended'),
        estWait: surge && !pos3 ? '3.8m' : (pos3 ? '1.3m' : '1.7m'),
        status: surge && !pos3 ? 'Action Required' : 'Prepared',
        kind: surge && !pos3 ? 'crit' : 'ok'
      },
      { window: '18:00 – 22:00', expected: '235 pax', lanes: '2 POS Open', estWait: '0.9m', status: 'Scheduled', kind: 'info' }
    ];
  }

  // Global Workspace Search Quick-Jump
  focusWorkspaceSearch(): void {
    this.isSidebarCollapsed = false;
    setTimeout(() => {
      const el = document.querySelector('.sidebar-search-input') as HTMLInputElement | null;
      el?.focus();
    }, 60);
  }

  get searchResults(): Array<{ category: string; label: string; sub: string; action: () => void }> {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return [];
    const items: Array<{ category: string; label: string; sub: string; action: () => void }> = [];

    const navPages: Array<{ view: 'overview' | 'cameras' | 'heatmap' | 'alerts' | 'forecast' | 'reports'; title: string; sub: string }> = [
      { view: 'overview', title: 'Overview Console', sub: 'Main retail KPIs, live feed & alerts' },
      { view: 'cameras', title: 'Cameras Video Wall', sub: '4 live feeds & Focus Inspector' },
      { view: 'heatmap', title: 'Store Traffic Heatmap', sub: '10 calibrated zones & Gaussian KDE' },
      { view: 'alerts', title: 'Queue Alerts & Triage', sub: `${this.openAlertCount} open incidents · POS policy` },
      { view: 'forecast', title: 'Footfall Forecast & Staffing', sub: 'Predicted hourly wave & cashier roster' },
      { view: 'reports', title: 'Reports & Demographics', sub: 'Gender, age & sentiment insights' }
    ];

    navPages.forEach(p => {
      if (p.title.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)) {
        items.push({ category: 'View', label: p.title, sub: p.sub, action: () => this.setView(p.view) });
      }
    });

    this.cctvFeeds.forEach((cam, idx) => {
      if (cam.name.toLowerCase().includes(q) || cam.code.toLowerCase().includes(q) || cam.zone.toLowerCase().includes(q)) {
        items.push({
          category: 'Camera',
          label: `${cam.code} · ${cam.name}`,
          sub: `${cam.count} inside · ${cam.dwell}`,
          action: () => {
            this.activeCctvIndex = idx;
            this.setView('cameras');
            this.setCameraWallLayout('focus', idx);
          }
        });
      }
    });

    this.storeZones.forEach(z => {
      if (z.name.toLowerCase().includes(q) || (z.code || '').toLowerCase().includes(q)) {
        items.push({
          category: 'Zone',
          label: `${z.code} · ${z.name}`,
          sub: `${z.trafficScore} detected · ${z.dwellMinutes}m avg dwell`,
          action: () => {
            this.setView('heatmap');
            this.selectZone(z);
          }
        });
      }
    });

    this.visionAlerts.forEach(alt => {
      if (alt.title.toLowerCase().includes(q) || alt.desc.toLowerCase().includes(q) || alt.cam.toLowerCase().includes(q)) {
        items.push({
          category: 'Alert',
          label: alt.title,
          sub: `${alt.cam} · ${alt.action}`,
          action: () => {
            this.setView('alerts');
          }
        });
      }
    });

    return items.slice(0, 7);
  }

  selectSearchResult(item: { action: () => void }): void {
    item.action();
    this.searchQuery = '';
  }

  setHeatmapDisplayMode(mode: 'kde' | 'composite' | 'cad'): void {
    this.heatmapDisplayMode = mode;
    setTimeout(() => this.renderThermalHeatmap(), 40);
    const modeLabel = mode === 'kde' ? 'Thermal Density (Gaussian KDE)' : mode === 'composite' ? 'Composite (Thermal + CAD)' : 'Zone CAD Architectural';
    this.showToast(`Heatmap View: ${modeLabel}`);
  }

  setHeatmapPalette(pal: 'turbo' | 'inferno' | 'amber'): void {
    this.heatmapPalette = pal;
    setTimeout(() => this.renderThermalHeatmap(), 40);
    this.showToast(`Color Palette: ${pal.toUpperCase()}`);
  }

  setHeatmapAlpha(alpha: number): void {
    this.heatmapAlpha = alpha;
    this.renderThermalHeatmap();
  }

  toggleHeatmapPins(): void {
    this.showHeatmapPins = !this.showHeatmapPins;
  }

  renderThermalHeatmap(): void {
    if (!this.thermalCanvasRef?.nativeElement) return;
    const canvas = this.thermalCanvasRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width || 1000;
    const height = canvas.height || 580;

    ctx.clearRect(0, 0, width, height);

    if (this.heatmapDisplayMode === 'cad') {
      return; // Canvas remains clear in pure CAD mode
    }

    // Footfall Gaussian Density Points calibrated to 1000x580 floorplan
    const heatPoints = [
      // Z-07: Cashier & POS Counters (Critical Queue Bottleneck)
      { x: 720, y: 195, r: 65, val: 0.95 },
      { x: 755, y: 190, r: 72, val: 1.0 },  // White-hot core
      { x: 790, y: 200, r: 60, val: 0.9 },
      { x: 755, y: 235, r: 55, val: 0.85 }, // Trailing queue

      // Z-02: 5G Devices & Smartphone Showcase Pods
      { x: 280, y: 355, r: 55, val: 0.8 },
      { x: 345, y: 360, r: 65, val: 0.9 },
      { x: 410, y: 355, r: 55, val: 0.85 },
      { x: 345, y: 325, r: 45, val: 0.7 },

      // Z-06: Customer Service Consultation Pods
      { x: 500, y: 205, r: 55, val: 0.8 },
      { x: 550, y: 210, r: 60, val: 0.88 },
      { x: 590, y: 205, r: 50, val: 0.75 },

      // Z-05: Self-Service Bill Payment Kiosks
      { x: 300, y: 210, r: 50, val: 0.75 },
      { x: 340, y: 215, r: 50, val: 0.7 },

      // Z-03: Smart Home & Mesh IoT Zone
      { x: 600, y: 360, r: 50, val: 0.65 },
      { x: 660, y: 355, r: 55, val: 0.7 },
      { x: 720, y: 360, r: 50, val: 0.6 },

      // Z-01: Main Entrance Speed Gates & Self Check-in (Inflow plume)
      { x: 500, y: 545, r: 50, val: 0.8 },
      { x: 500, y: 500, r: 55, val: 0.82 },
      { x: 500, y: 455, r: 55, val: 0.78 },
      { x: 480, y: 415, r: 45, val: 0.65 },
      { x: 520, y: 415, r: 45, val: 0.65 },

      // Central Walkway & Plaza Corridors
      { x: 500, y: 290, r: 45, val: 0.6 },
      { x: 450, y: 285, r: 40, val: 0.55 },
      { x: 550, y: 285, r: 40, val: 0.55 },

      // Z-08: Tech Support & Device Diagnostics
      { x: 915, y: 220, r: 45, val: 0.5 },

      // Z-10: North Exit Doors Corridor
      { x: 915, y: 440, r: 45, val: 0.48 },
      { x: 955, y: 440, r: 40, val: 0.45 },

      // Z-04 & Z-09: Consultation Lounge & Amenities (Quiet zones)
      { x: 120, y: 390, r: 45, val: 0.38 },
      { x: 120, y: 160, r: 40, val: 0.35 }
    ];

    // Step 1: Draw Grayscale Gaussian Alpha Accumulator on offscreen canvas
    const offCanvas = document.createElement('canvas');
    offCanvas.width = width;
    offCanvas.height = height;
    const offCtx = offCanvas.getContext('2d');
    if (!offCtx) return;

    heatPoints.forEach(pt => {
      const radGrad = offCtx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.r);
      radGrad.addColorStop(0, `rgba(0,0,0,${pt.val})`);
      radGrad.addColorStop(0.45, `rgba(0,0,0,${pt.val * 0.6})`);
      radGrad.addColorStop(0.8, `rgba(0,0,0,${pt.val * 0.2})`);
      radGrad.addColorStop(1, 'rgba(0,0,0,0)');

      offCtx.fillStyle = radGrad;
      offCtx.beginPath();
      offCtx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      offCtx.fill();
    });

    // Step 2: Palette Generation based on this.heatmapPalette
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 1;
    pCanvas.height = 256;
    const pCtx = pCanvas.getContext('2d');
    if (!pCtx) return;

    const grad = pCtx.createLinearGradient(0, 0, 0, 256);
    if (this.heatmapPalette === 'turbo') {
      grad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.12, 'rgba(0, 180, 255, 0.25)'); // Cyan/Blue
      grad.addColorStop(0.28, 'rgba(0, 220, 255, 0.65)'); // Sky
      grad.addColorStop(0.45, 'rgba(0, 255, 140, 0.85)'); // Emerald Neon
      grad.addColorStop(0.62, 'rgba(255, 230, 0, 0.95)'); // Electric Yellow
      grad.addColorStop(0.80, 'rgba(255, 75, 0, 0.98)');  // TM Vivid Orange
      grad.addColorStop(0.94, 'rgba(255, 20, 50, 1.0)');  // Intense Red
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 1.0)'); // White-Hot Core
    } else if (this.heatmapPalette === 'inferno') {
      grad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.15, 'rgba(20, 10, 40, 0.3)');
      grad.addColorStop(0.35, 'rgba(85, 15, 109, 0.7)');
      grad.addColorStop(0.55, 'rgba(187, 55, 84, 0.88)');
      grad.addColorStop(0.75, 'rgba(249, 142, 9, 0.96)');
      grad.addColorStop(0.92, 'rgba(254, 211, 60, 1.0)');
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 1.0)');
    } else { // 'amber' (RetailVision AI signature theme)
      grad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.15, 'rgba(245, 130, 31, 0.25)');
      grad.addColorStop(0.38, 'rgba(245, 130, 31, 0.6)');
      grad.addColorStop(0.60, 'rgba(234, 88, 12, 0.85)');
      grad.addColorStop(0.82, 'rgba(194, 65, 12, 0.95)');
      grad.addColorStop(0.94, 'rgba(255, 220, 160, 1.0)');
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 1.0)');
    }

    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 1, 256);
    const palette = pCtx.getImageData(0, 0, 1, 256).data;

    // Step 3: Colorize Pixels
    const imgData = offCtx.getImageData(0, 0, width, height);
    const pixels = imgData.data;

    const finalImgData = ctx.createImageData(width, height);
    const finalPixels = finalImgData.data;
    const alphaMultiplier = (this.heatmapAlpha / 100) * 1.35;

    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3];
      if (alpha > 4) {
        const pIndex = alpha * 4;
        finalPixels[i] = palette[pIndex];         // R
        finalPixels[i + 1] = palette[pIndex + 1]; // G
        finalPixels[i + 2] = palette[pIndex + 2]; // B
        finalPixels[i + 3] = Math.min(255, Math.round(palette[pIndex + 3] * (alpha / 255) * alphaMultiplier)); // A
      }
    }

    ctx.putImageData(finalImgData, 0, 0);

    // Step 4: Draw subtle isoline density contour dashes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);

    // Cashier queue contour
    ctx.beginPath();
    ctx.ellipse(755, 205, 75, 55, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 5G showcase contour
    ctx.beginPath();
    ctx.ellipse(345, 360, 95, 50, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Customer Service contour
    ctx.beginPath();
    ctx.ellipse(550, 205, 65, 45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  getZoneFill(score: number): string {
    if (this.heatmapDisplayMode === 'kde') {
      return this.isDarkMode ? 'rgba(10, 15, 26, 0.2)' : 'rgba(255, 255, 255, 0.25)';
    } else if (this.heatmapDisplayMode === 'composite') {
      return this.isDarkMode ? 'rgba(18, 22, 34, 0.65)' : 'rgba(255, 255, 255, 0.75)';
    } else {
      return this.isDarkMode ? 'rgba(18, 22, 34, 0.92)' : 'rgba(255, 255, 255, 0.96)';
    }
  }

  setHoveredZone(zone: StoreZone | null): void {
    this.hoveredZone = zone;
  }

  selectZone(zone: StoreZone): void {
    this.selectedZone = zone;
    this.showToast(`Selected Zone: ${zone.code || ''} ${zone.name} (${zone.trafficScore} people detected)`);
  }

  openDrawerForZone(zone: StoreZone): void {
    if (!zone.cameraCover) return;
    const normCode = zone.cameraCover.toLowerCase();
    const cam = this.cameraList.find(c => c.code.toLowerCase() === normCode || c.code === zone.cameraCover) || this.cameraList[0];
    this.openCameraDrawer(cam);
  }

  openDrawerFocusWall(): void {
    const code = this.selectedCameraForDrawer?.code || 'CAM-01';
    const idx = Math.max(0, this.cctvFeeds.findIndex(c => c.code === code));
    this.closeDrawer();
    this.activeCctvIndex = idx;
    this.setView('cameras');
    this.setCameraWallLayout('focus', idx);
  }

  getZoneBorderColor(score: number, isSelected: boolean): string {
    if (isSelected) return '#f5821f';
    if (score >= 80) return 'rgba(245, 130, 31, 0.9)';
    if (score >= 60) return 'rgba(245, 158, 11, 0.7)';
    if (score >= 40) return 'rgba(16, 185, 129, 0.55)';
    return this.isDarkMode ? 'rgba(148, 163, 184, 0.25)' : 'rgba(203, 213, 225, 0.7)';
  }

  getZoneThermalFill(score: number): string {
    if (score >= 80) return 'url(#heatGlowHot)';
    if (score >= 60) return 'url(#heatGlowMed)';
    if (score >= 40) return 'url(#heatGlowLow)';
    return 'transparent';
  }

  getRankBarFill(score: number): string {
    if (score >= 80) return 'linear-gradient(90deg, #f5821f, #ef4444)';
    if (score >= 60) return 'linear-gradient(90deg, #eab308, #f5821f)';
    return 'linear-gradient(90deg, #10b981, #06b6d4)';
  }

  getZoneTextColor(score: number): string {
    const min = this.heatmapMin;
    const max = this.heatmapMax;
    const t = Math.min(1, Math.max(0, (score - min) / Math.max(max - min, 1)));

    if (this.isDarkMode) {
      return t > 0.4 ? '#ffffff' : '#fed7aa';
    }
    return t > 0.45 ? '#ffffff' : '#7c2d12';
  }

  // Slide-Over Drawer Inspection (LeadFlow CRM Style)
  openCameraDrawer(cam: CameraOccupancy): void {
    this.selectedCameraForDrawer = cam;
    this.isDrawerOpen = true;
  }

  closeDrawer(): void {
    this.isDrawerOpen = false;
    this.selectedCameraForDrawer = null;
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.toastMessage = null;
    }, 3000);
  }

  setCameraViewMode(mode: 'list' | 'stream'): void {
    this.cameraViewMode = mode;
  }

  setActiveStreamCamera(cam: CameraOccupancy): void {
    this.activeStreamCamera = cam;
  }

  simulateSurge(): void {
    this.isSurgeSimulated = !this.isSurgeSimulated;
    this.alertStates = {};
    const occKpi = this.kpiTiles.find(k => k.id === 'occupancy');
    const alertKpi = this.kpiTiles.find(k => k.id === 'alerts');

    if (this.isSurgeSimulated) {
      this.currentOccupancy = 278; // 93% high congestion!
      if (occKpi) {
        occKpi.value = '278';
        occKpi.deltaText = '93% of max cap';
        occKpi.deltaType = 'alert';
        occKpi.subLabel = 'Exceeded 80% safe limit';
      }

      const surgeAlert: QueueAlert = {
        id: 'ALT-SURGE-999',
        cameraName: 'CAM-03 (Payment Counters)',
        zone: 'Checkout Lane 1-3 Express',
        queueCount: 14,
        threshold: 5,
        timeAgo: 'Just now',
        severity: 'high'
      };
      this.queueAlerts = [surgeAlert, ...this.queueAlerts];
      if (alertKpi) alertKpi.value = this.queueAlerts.length.toString();

      // Surge in Heatmap zones
      const cashierZone = this.miniHeatmapZones.find(z => z.id === 'z-cashier');
      if (cashierZone) {
        cashierZone.score = 98;
        cashierZone.count = 42;
        cashierZone.dwellTime = '6m 15s';
        cashierZone.heat = 'hot';
        cashierZone.label = '98% full';
        cashierZone.alert = true;
        cashierZone.alertText = 'CRITICAL BOTTLENECK';
        cashierZone.actionHint = 'Open POS #3 Immediately';
      }
      const entryZone = this.miniHeatmapZones.find(z => z.id === 'z-entry');
      if (entryZone) {
        entryZone.score = 94;
        entryZone.count = 58;
        entryZone.dwellTime = '1m 45s';
        entryZone.heat = 'high';
        entryZone.label = '94% busy';
        entryZone.alert = true;
        entryZone.alertText = 'High Inflow';
        entryZone.actionHint = 'Monitor Inflow Rate';
      }

      this.logAudit('Surge simulation activated', 'Occupancy reached 278 pax (93%) · Checkout 14 queued at 3.8m.', 'critical');
      this.showToast('⚠️ Checkout lines busy: 14 people waiting. Recommend opening Cashier 3.');
    } else {
      this.currentOccupancy = 142; // baseline
      this.isPos3Activated = false;
      if (occKpi) {
        occKpi.value = '142';
        occKpi.deltaText = '47% full';
        occKpi.deltaType = 'neutral';
        occKpi.subLabel = 'Safe limit: 240 (80%)';
      }

      this.queueAlerts = this.queueAlerts.filter(a => a.id !== 'ALT-SURGE-999');
      if (alertKpi) alertKpi.value = this.queueAlerts.length.toString();

      // Reset heatmap timeframe to refresh normal data
      this.setHeatmapTimeframe(this.heatmapTimeframe);

      this.logAudit('Surge simulation cleared', 'Store occupancy restored to baseline 142 shoppers.', 'success');
      this.showToast('✅ Store traffic is back to normal.');
    }
  }

  dismissAlert(id: string): void {
    this.queueAlerts = this.queueAlerts.filter(a => a.id !== id);
    const alertKpi = this.kpiTiles.find(k => k.id === 'alerts');
    if (alertKpi) {
      alertKpi.value = this.queueAlerts.length.toString();
    }
    this.showToast('Alert resolved.');
  }

  onZoneHover(zone: any): void {
    this.hoveredMiniZone = zone;
  }

  onZoneLeave(): void {
    this.hoveredMiniZone = null;
  }

  setHeatmapTimeframe(tf: '15m' | '1h' | 'today'): void {
    this.heatmapTimeframe = tf;
    const label = tf === '15m' ? '15 minutes' : tf === '1h' ? '1 hour' : 'Today';
    
    if (tf === '15m') {
      this.miniHeatmapZones = [
        { id: 'z-entry', name: 'Main Entrance', shortName: 'Entrance', code: 'Z-01', score: 88, count: 48, max: 60, dwellTime: '1m 15s', dwellSeconds: 75, heat: 'high', label: '88% busy', type: 'entrance', alert: false, alertText: '', actionHint: 'Normal Inflow' },
        { id: 'z-elec', name: 'Electronics Dept', shortName: 'Electronics', code: 'Z-02', score: 64, count: 32, max: 50, dwellTime: '5m 40s', dwellSeconds: 340, heat: 'med', label: '64% busy', type: 'electronics', alert: false, alertText: '', actionHint: 'High Engagement' },
        { id: 'z-cashier', name: 'Cashier Lanes', shortName: 'Cashiers', code: 'Z-03', score: 92, count: 28, max: 30, dwellTime: '3m 50s', dwellSeconds: 230, heat: 'hot', label: '92% full', type: 'cashier', alert: true, alertText: 'Bottleneck', actionHint: 'Recommend Open POS #3' },
        { id: 'z-apparel', name: 'Clothing Dept', shortName: 'Clothing', code: 'Z-04', score: 51, count: 26, max: 50, dwellTime: '4m 10s', dwellSeconds: 250, heat: 'med', label: '52% busy', type: 'apparel', alert: false, alertText: '', actionHint: 'Normal Browsing' },
        { id: 'z-fitting', name: 'Fitting Rooms', shortName: 'Fitting', code: 'Z-05', score: 42, count: 12, max: 20, dwellTime: '6m 20s', dwellSeconds: 380, heat: 'mild', label: '40% busy', type: 'fitting', alert: false, alertText: '', actionHint: 'Steady Try-on' },
        { id: 'z-exit', name: 'Exit Doors', shortName: 'North Exit', code: 'Z-06', score: 35, count: 14, max: 40, dwellTime: '0m 45s', dwellSeconds: 45, heat: 'mild', label: '35% busy', type: 'exit', alert: false, alertText: '', actionHint: 'Clear Egress' }
      ];
    } else if (tf === '1h') {
      this.miniHeatmapZones = [
        { id: 'z-entry', name: 'Main Entrance', shortName: 'Entrance', code: 'Z-01', score: 76, count: 142, max: 200, dwellTime: '1m 20s', dwellSeconds: 80, heat: 'high', label: '76% busy', type: 'entrance', alert: false, alertText: '', actionHint: 'Steady Influx' },
        { id: 'z-elec', name: 'Electronics Dept', shortName: 'Electronics', code: 'Z-02', score: 58, count: 96, max: 150, dwellTime: '5m 15s', dwellSeconds: 315, heat: 'med', label: '58% busy', type: 'electronics', alert: false, alertText: '', actionHint: 'High Engagement' },
        { id: 'z-cashier', name: 'Cashier Lanes', shortName: 'Cashiers', code: 'Z-03', score: 85, count: 88, max: 100, dwellTime: '3m 15s', dwellSeconds: 195, heat: 'high', label: '85% full', type: 'cashier', alert: true, alertText: 'High Demand', actionHint: '2 of 3 POS Open' },
        { id: 'z-apparel', name: 'Clothing Dept', shortName: 'Clothing', code: 'Z-04', score: 62, count: 104, max: 160, dwellTime: '4m 30s', dwellSeconds: 270, heat: 'med', label: '62% busy', type: 'apparel', alert: false, alertText: '', actionHint: 'Popular Section' },
        { id: 'z-fitting', name: 'Fitting Rooms', shortName: 'Fitting', code: 'Z-05', score: 48, count: 38, max: 80, dwellTime: '6m 05s', dwellSeconds: 365, heat: 'mild', label: '48% busy', type: 'fitting', alert: false, alertText: '', actionHint: 'Normal Turnover' },
        { id: 'z-exit', name: 'Exit Doors', shortName: 'North Exit', code: 'Z-06', score: 40, count: 126, max: 250, dwellTime: '0m 40s', dwellSeconds: 40, heat: 'mild', label: '40% busy', type: 'exit', alert: false, alertText: '', actionHint: 'Smooth Egress' }
      ];
    } else {
      this.miniHeatmapZones = [
        { id: 'z-entry', name: 'Main Entrance', shortName: 'Entrance', code: 'Z-01', score: 95, count: 1284, max: 1500, dwellTime: '1m 30s', dwellSeconds: 90, heat: 'high', label: '95% busy', type: 'entrance', alert: false, alertText: '', actionHint: 'Peak Daily Rate' },
        { id: 'z-elec', name: 'Electronics Dept', shortName: 'Electronics', code: 'Z-02', score: 72, count: 640, max: 900, dwellTime: '5m 50s', dwellSeconds: 350, heat: 'med', label: '72% busy', type: 'electronics', alert: false, alertText: '', actionHint: 'Top Category Area' },
        { id: 'z-cashier', name: 'Cashier Lanes', shortName: 'Cashiers', code: 'Z-03', score: 89, count: 1142, max: 1300, dwellTime: '3m 35s', dwellSeconds: 215, heat: 'high', label: '89% full', type: 'cashier', alert: false, alertText: '', actionHint: '1,142 Transactions' },
        { id: 'z-apparel', name: 'Clothing Dept', shortName: 'Clothing', code: 'Z-04', score: 68, count: 580, max: 850, dwellTime: '4m 45s', dwellSeconds: 285, heat: 'med', label: '68% busy', type: 'apparel', alert: false, alertText: '', actionHint: 'High Dwell Rate' },
        { id: 'z-fitting', name: 'Fitting Rooms', shortName: 'Fitting', code: 'Z-05', score: 55, count: 210, max: 400, dwellTime: '6m 15s', dwellSeconds: 375, heat: 'med', label: '55% busy', type: 'fitting', alert: false, alertText: '', actionHint: 'Consistent Use' },
        { id: 'z-exit', name: 'Exit Doors', shortName: 'North Exit', code: 'Z-06', score: 78, count: 1142, max: 1500, dwellTime: '0m 50s', dwellSeconds: 50, heat: 'med', label: '78% busy', type: 'exit', alert: false, alertText: '', actionHint: '1,142 Total Exits' }
      ];
    }
    this.showToast(`Showing heat map for last ${label}`);
  }

  switchCctv(index: number): void {
    if (index >= 0 && index < this.cctvFeeds.length) {
      this.activeCctvIndex = index;
      this.showToast(`Camera feed switched: ${this.cctvFeeds[index].code} (${this.cctvFeeds[index].name})`);
    }
  }

  nextCctv(): void {
    this.activeCctvIndex = (this.activeCctvIndex + 1) % this.cctvFeeds.length;
    this.showToast(`Switched to: ${this.currentCctv.name}`);
  }

  prevCctv(): void {
    this.activeCctvIndex = (this.activeCctvIndex - 1 + this.cctvFeeds.length) % this.cctvFeeds.length;
    this.showToast(`Switched to: ${this.currentCctv.name}`);
  }

  toggleCctvPlay(): void {
    this.isCctvPlaying = !this.isCctvPlaying;
    this.showToast(this.isCctvPlaying ? 'Stream playback resumed' : 'Stream playback paused');
  }

  get filteredCameras(): CameraOccupancy[] {
    if (!this.searchQuery.trim()) return this.cameraList;
    const q = this.searchQuery.toLowerCase();
    return this.cameraList.filter(c => 
      c.name.toLowerCase().includes(q) || 
      c.code.toLowerCase().includes(q) || 
      c.zone.toLowerCase().includes(q)
    );
  }

  // Camera Video Wall Operations & EdgeVision AI Inspectors
  get focusedWallFeed() {
    return this.cctvFeeds[this.focusedFeedIndex] || this.cctvFeeds[0];
  }

  get filteredWallFeeds() {
    if (this.cameraFilter === 'all') return this.cctvFeeds;
    return this.cctvFeeds.filter(c => c.code === this.cameraFilter);
  }

  setCameraWallLayout(layout: '2x2' | 'focus', index?: number): void {
    this.cameraWallLayout = layout;
    if (index !== undefined) {
      this.focusedFeedIndex = index;
    }
    const label = layout === '2x2' ? '2x2 Quad Grid (All Feeds)' : 'Single Camera Focus Inspector';
    this.showToast(`Camera Wall Layout: ${label}`);
  }

  setFocusedFeed(index: number): void {
    this.focusedFeedIndex = index;
    this.showToast(`Active Inspector: ${this.cctvFeeds[index].code} - ${this.cctvFeeds[index].name}`);
  }

  setCameraFilter(cam: 'all' | 'CAM-01' | 'CAM-02' | 'CAM-03' | 'CAM-04'): void {
    this.cameraFilter = cam;
    const label = cam === 'all' ? 'All 4 Cameras' : `Camera ${cam.toUpperCase()}`;
    this.showToast(`Camera Feed Filter: ${label}`);
  }

  toggleWallPause(): void {
    this.isWallPaused = !this.isWallPaused;
    this.showToast(this.isWallPaused ? 'Stream feeds paused (Hold frame)' : 'Stream feeds resumed (Real-time)');
  }

  setWallZoom(level: number): void {
    this.wallZoomLevel = level;
    this.showToast(`Digital Zoom: ${level}x`);
  }

  captureCameraSnapshot(cam: any): void {
    const file = `${cam.code}_snapshot_${Date.now()}.png`;
    this.recentSnapshots = [
      { code: cam.code, zone: cam.zoneCode || cam.zone, time: this.currentTimeHM || 'Now', file },
      ...this.recentSnapshots
    ].slice(0, 4);
    this.logAudit(`Snapshot captured (${cam.code})`, `High-res diagnostic frame saved for ${cam.zone}.`, 'info');
    this.showToast(`Captured high-res frame: ${file}`);
  }

  inspectCameraTelemetryDrawer(camCode: string): void {
    const normCode = camCode.toLowerCase();
    const cam = this.cameraList.find(c => c.code.toLowerCase() === normCode || c.code === camCode) || this.cameraList[0];
    this.openCameraDrawer(cam);
  }
}
