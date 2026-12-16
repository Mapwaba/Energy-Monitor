/**
 * Location (GPS) service abstraction.
 * Enforces authorised working-hours policy.
 * No background tracking or live location collection is implemented in Phase B.
 */

export interface WorkingHoursPolicy {
  startHourUtc: number;
  endHourUtc: number;
  allowWeekends: boolean;
}

export const DEFAULT_WORKING_HOURS_POLICY: WorkingHoursPolicy = {
  startHourUtc: 7,
  endHourUtc: 19,
  allowWeekends: false,
};

export function isWithinAuthorisedWorkingHours(
  date: Date,
  policy: WorkingHoursPolicy = DEFAULT_WORKING_HOURS_POLICY
): boolean {
  const day = date.getUTCDay();
  if (!policy.allowWeekends && (day === 0 || day === 6)) {
    return false;
  }
  const hour = date.getUTCHours();
  return hour >= policy.startHourUtc && hour < policy.endHourUtc;
}

export interface GpsCoordinate {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  capturedAtIso: string;
}

export interface LocationService {
  isCollectionAuthorised(now?: Date): boolean;
  captureSinglePoint(now?: Date): Promise<GpsCoordinate | null>;
}
