import { Event, EventDecision } from '../types';
import { UserPreferencesService } from './userPreferencesService';
import { DndWindowsService } from './dndWindowsService';

export class NotificationOrchestrator {
  constructor(
    private userPreferencesService: UserPreferencesService,
    private dndWindowsService: DndWindowsService
  ) {}

  async processEvent(event: Event): Promise<EventDecision> {
    try {
      
      const preference = await this.userPreferencesService.getPreference(event.userId, event.eventType);
      
      if (!preference || !preference.enabled) {
        return {
          decision: 'DO_NOT_NOTIFY',
          eventId: event.eventId,
          userId: event.userId,
          reason: 'USER_UNSUBSCRIBED'
        };
      }

      
      const dndWindows = await this.dndWindowsService.isDndActive(event.userId);
      if (dndWindows.length > 0) {
        return {
          decision: 'DO_NOT_NOTIFY',
          eventId: event.eventId,
          userId: event.userId,
          reason: 'DND_ACTIVE'
        };
      }

      
      if (!preference.channels || preference.channels.length === 0) {
        return {
          decision: 'DO_NOT_NOTIFY',
          eventId: event.eventId,
          userId: event.userId,
          reason: 'NO_CHANNELS_CONFIGURED'
        };
      }

      
      return {
        decision: 'PROCESS_NOTIFICATION',
        eventId: event.eventId,
        userId: event.userId,
        channels: preference.channels
      };
    } catch (error) {
      throw new Error(`Failed to process event: ${error instanceof Error ? error.message : String(error)}`);
    }
  }




}
