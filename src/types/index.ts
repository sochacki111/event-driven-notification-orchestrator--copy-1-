// Event types
export type EventType = 
  | 'item_shipped' 
  | 'invoice_generated' 
  | 'new_feature_announcement' 
  | 'security_alert'
  | 'payment_completed'
  | 'account_updated'
  | 'order_cancelled'
  | 'subscription_renewed';

export interface Event {
  eventId: string;
  userId: string;
  eventType: EventType;
  timestamp: string;
  payload: Record<string, any>;
}

// User preference types
export interface UserPreference {
  userId: string;
  eventType: EventType;
  enabled: boolean;
  channels: NotificationChannel[];
}

export type NotificationChannel = 'email' | 'sms' | 'push';

// DND window types - Floating Time Approach
export interface DndWindow {
  userId: string;
  windowId?: string;
  daysOfWeek: number[]; // 0 = Sunday, 1 = Monday, etc. (floating - follows user wherever they are)
  startTime: string; // HH:MM format (floating time - always local to user)
  endTime: string; // HH:MM format (floating time - always local to user)
  createdAt?: string;
  updatedAt?: string;
}

// API response types
export interface EventDecision {
  decision: 'PROCESS_NOTIFICATION' | 'DO_NOT_NOTIFY';
  eventId: string;
  userId: string;
  channels?: NotificationChannel[];
  reason?: 'DND_ACTIVE' | 'USER_UNSUBSCRIBED' | 'NO_CHANNELS_CONFIGURED';
}

export interface DndStatus {
  userId: string;
  isDndActive: boolean;
  activeWindows: DndWindow[];
}

// Service interfaces
export interface UserPreferencesService {
  setPreference(preference: UserPreference): Promise<UserPreference>;
  getPreference(userId: string, eventType: string): Promise<UserPreference | null>;
  getUserPreferences(userId: string): Promise<UserPreference[]>;
  updatePreference(preference: UserPreference): Promise<UserPreference>;
  deletePreference(userId: string, eventType: string): Promise<void>;
}

export interface DndWindowsService {
  createWindow(window: DndWindow): Promise<DndWindow>;
  getWindows(userId: string): Promise<DndWindow[]>;
  updateWindow(window: DndWindow): Promise<DndWindow>;
  deleteWindow(userId: string, windowId: string): Promise<void>;
  isDndActive(userId: string): Promise<DndWindow[]>;
}

export interface NotificationOrchestrator {
  processEvent(event: Event): Promise<EventDecision>;
}

// Fastify plugin types
export interface FastifyDynamoDB {
  dynamodb: any;
  dynamodbClient: any;
}

// Health check types
export interface HealthResponse {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  service: string;
  version?: string;
}

export interface ReadyResponse {
  status: 'ready' | 'not ready';
  timestamp: string;
  database: 'connected' | 'disconnected';
  error?: string;
}
